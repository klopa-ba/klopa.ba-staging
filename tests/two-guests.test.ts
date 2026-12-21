import { Kysely, PostgresDialect } from "kysely";
import { Client, Pool } from "pg";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { guestBooking, staffBooking } from "@/core/bookings";
import { dayPlus, localTime, moment } from "@/core/hours";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Many people at the same moment. The small database of the other tests has only one connection, so this needs a real and empty
   PostgreSQL. GitHub has one for every check (.github/workflows/check.yml). Without TEST_DATABASE_URL these tests are skipped. */
const url = process.env.TEST_DATABASE_URL, branch = "00000000-0000-4000-8000-000000000101", day = dayPlus(localTime(new Date()).day, 5);
vi.mock("server-only", () => ({}));
let cookie: string | undefined;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined), set: (_: string, value: string) => { cookie = value; } }) }));

describe.skipIf(!url)("at the same moment, on a real PostgreSQL", () => {
  let client: Client, pool: Pool, waiter: string;
  const at = (hour: number) => moment(day, hour * 60);
  beforeAll(async () => {
    client = new Client({ connectionString: url });
    await client.connect();
    const db = { exec: (text: string) => client.query(text), query: async <T>(text: string, values?: unknown[]) => ({ rows: (await client.query(text, values)).rows as T[] }) };
    await migrate(db);
    await seed(db);
    await seedAccounts(db);
    await client.query(`delete from bookings; delete from closed_days; delete from opening_hours;
      insert into opening_hours (branch_id, weekday, opens, closes) select '${branch}', d, '10:00', '23:00' from generate_series(0, 6) d`);
    waiter = (await client.query("select id from users where username = 'roma.konobar'")).rows[0].id;
    pool = new Pool({ connectionString: url, max: Number(process.env.TEST_CONNECTIONS ?? 10) });
    (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PostgresDialect({ pool }) });
  }, 60_000);
  afterAll(async () => { await pool?.end(); await client?.end(); });

  const guest = async (n: number, hour: number, change = {}) =>
    (await import("@/server/guest-bookings")).reserve(guestBooking.parse({ slug: "pizzeria-roma", at: at(hour), guests: 2, name: "Test Gost", phone: `061 ${hour}${100 + n}0`, tables: [], ...change }));
  const reserved = async (hour: number) => (await client.query("select t.table_id from bookings b join booking_tables t on t.booking_id = b.id where b.at = $1", [new Date(at(hour))])).rows.map((r) => r.table_id as string);
  const all = <T>(n: number, work: (i: number) => Promise<T>) => Promise.allSettled(Array.from({ length: n }, (_, i) => work(i)));
  const good = (list: PromiseSettledResult<unknown>[]) => list.filter((x) => x.status === "fulfilled").length;
  const why = (list: PromiseSettledResult<unknown>[]) => [...new Set(list.flatMap((x) => (x.status === "rejected" ? [String((x.reason as Error).message)] : [])))];

  test("twelve guests want the same table: one gets it", async () => {
    const result = await all(12, (i) => guest(i, 12, { tables: ["t1"] }));
    expect([good(result), why(result), await reserved(12)]).toEqual([1, ["book.fitTables"], ["t1"]]);
  });
  test("a guest and the staff want the same table: one gets it", async () => {
    const { addByStaff } = await import("@/server/bookings");
    const result = await all<unknown>(8, (i) => (i % 2 ? guest(i, 15, { tables: ["t2"] }) : addByStaff(waiter, staffBooking.parse({ branch, at: at(15), guests: 2, name: "Test Poziv", phone: `062 15${100 + i}`, tables: ["t2"] }))));
    expect([good(result), await reserved(15)]).toEqual([1, ["t2"]]);
  });
  test("guests who do not choose all get different tables, until none is left", async () => {
    await client.query("update shop_tables set reservable = (id in ('t3', 't4', 't5')) where branch_id = $1", [branch]);
    const result = await all(9, (i) => guest(i, 18));
    expect([good(result), why(result), (await reserved(18)).sort()]).toEqual([3, ["book.taken"], ["t3", "t4", "t5"]]);
  });
  test("many tables order at the same moment: every order gets its own number", async () => {
    const { orderFromTable, startVisit } = await import("@/server/guest-orders"), { guestOrder } = await import("@/core/order-input"), dish = "00000000-0000-4000-8000-000000003001", size = "00000000-0000-4000-8000-000000004001", small = "00000000-0000-4000-8000-000000005001";
    await client.query("delete from orders; delete from opening_hours");
    await client.query("insert into opening_hours (branch_id, weekday, opens, closes) select $1, d, '00:00', '23:59' from generate_series(0, 6) d", [branch]);
    const { price } = (await client.query("select price from dishes where id = $1", [dish])).rows[0], once = crypto.randomUUID();
    const send = (id: string) => orderFromTable(guestOrder.parse({ slug: "pizzeria-roma", once: id, total: String(price), lines: JSON.stringify([{ dish, qty: 1, choices: { [size]: [small] } }]) }));
    const code = async (table: string) => (await client.query("select code from shop_tables where branch_id = $1 and id = $2", [branch, table])).rows[0].code as string;
    // One guest taps ten times: one order.
    await startVisit(await code("t1"));
    expect(good(await all(10, () => send(once)))).toBe(10);
    expect((await client.query("select number from orders")).rows).toEqual([{ number: 1001 }]);
    // Ten staff members send at once.
    const { orderByStaff } = await import("@/server/orders"), { staffOrder } = await import("@/core/order-input");
    const result = await all(10, () => orderByStaff(waiter, staffOrder.parse({ branch, once: crypto.randomUUID(), table: "t2", total: String(price), lines: JSON.stringify([{ dish, qty: 1, choices: { [size]: [small] } }]) })));
    expect(why(result)).toEqual([]);
    expect(result.map((r) => (r.status === "fulfilled" ? r.value : null)).sort()).toEqual(Array.from({ length: 10 }, (_, i) => 1002 + i));
  });
});

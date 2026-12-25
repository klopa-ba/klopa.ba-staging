import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { dayPlus, localTime, moment } from "@/core/hours";
import { addUp, byFirm, lostOf } from "@/core/network";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* One report for all shops, and what it says about each one. With the real server code. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const { MOST_DISHES, readNetwork } = await import("@/server/network"), { readReport } = await import("@/server/reports"), { NotAllowed } = await import("@/server/accounts");

const shop = (n: number) => `00000000-0000-4000-8000-00000000010${n}`, ROMA = shop(1), PANONIKA = shop(2), HAN = shop(3), FIRM = "00000000-0000-4000-8000-000000000001", MARGHERITA = "00000000-0000-4000-8000-000000003001", TODAY = localTime(new Date()).day;
let db: PGlite, empty: Blob, me: Record<string, string>, number = 5000;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db); await seed(db); await seedAccounts(db);
  await db.exec("delete from orders");
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: moment(TODAY, 12 * 60 + 10) });
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
}, 30_000);
afterAll(() => { vi.useRealTimers(); });

type Made = { channel?: string; status?: string; qty?: number; fee?: number; cut?: number; paid?: boolean; dish?: string | null; name?: string; at?: number };
/** One order so many days ago, at 5 KM for a piece. */
async function add(branch: string, ago: number, { channel = "pickup", status = "completed", qty = 2, fee = 0, cut = 0, paid = false, dish = null, name = "Jelo", at = 11 * 60 }: Made = {}) {
  const id = randomUUID(), when = new Date(moment(dayPlus(TODAY, -ago), at)), closed = ["completed", "rejected", "unfulfilled", "cancelled", "noshow"].includes(status), ride = channel === "delivery", table = channel === "tables";
  await db.query(`insert into orders (id, branch_id, number, kind, channel, source, table_name, name, phone, phone_key, status, reason, total, prep, created_at, taken_at, closed_at, paid_at, address, lat, lng, zone, zone_minutes, fee, code, code_cut)
    values ($1, $2, $3, 'order', $4, 'guest', $5, $6, $7, $8, $9, $10, $11, 20, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)`, [id, branch, ++number, channel, table ? "4" : "", table ? "" : "Gost", table ? "" : "061 1", table ? "" : "0611", status, status === "rejected" ? "busy" : status === "unfulfilled" ? "missing" : null, qty * 500 + fee - cut, when,
    status === "completed" ? when : null, closed ? when : null, paid ? when : null, ride ? "Ulica 1" : "", ride ? 44.5 : null, ride ? 18.6 : null, ride ? 1 : null, ride ? 10 : 0, fee, cut ? "TEST" : "", cut]);
  await db.query("insert into order_items (order_id, branch_id, position, dish_id, name_bs, name_en, qty, unit) values ($1, $2, 0, $3, $4, 'Dish', $5, 500)", [id, branch, dish, name, qty]);
}
const fill = async () => {
  await add(ROMA, 1, { dish: MARGHERITA, qty: 3, paid: true }); await add(ROMA, 2, { channel: "delivery", fee: 300, cut: 200, paid: true }); await add(ROMA, 3, { channel: "tables" });
  await add(PANONIKA, 2, { qty: 4 }); await add(HAN, 1, { qty: 10 });
  await add(ROMA, 1, { status: "rejected", qty: 20 }); await add(ROMA, 1, { status: "unfulfilled", qty: 20 }); await add(HAN, 1, { status: "cancelled", qty: 20 }); await add(HAN, 2, { status: "noshow", channel: "delivery", qty: 20 });
  await add(ROMA, 0, { qty: 50 }); await add(HAN, 9, { qty: 1 }); // today, and the period before
};
const read = (days: 1 | 7 | 14 | 30 = 7, only = {}, who = "klopa.admin") => readNetwork(me[who], days, only);

describe("the report of all shops", () => {
  test("adds sales, and keeps unsuccessful orders apart", async () => {
    await fill();
    const { total } = await read();
    expect(total).toMatchObject({ done: { n: 5, value: 1500 + 1100 + 1000 + 2000 + 5000 }, was: { n: 1, value: 500 }, pieces: 21, fees: 300, cuts: 200, paid: 2600 });
    expect(total.by).toEqual({ tables: { n: 1, value: 1000 }, pickup: { n: 3, value: 8500 }, delivery: { n: 1, value: 1100 } });
    expect(total.lost).toEqual({ rejected: { n: 1, value: 10_000 }, unfulfilled: { n: 1, value: 10_000 }, cancelled: { n: 1, value: 10_000 }, noshow: { n: 1, value: 10_000 } });
  });
  test("the rows give the total, by shop and by company, and the dishes give the value of the food", async () => {
    await fill();
    for (const days of [1, 7, 30] as const) {
      const r = await read(days), firms = byFirm(r.shops);
      expect(addUp(r.shops)).toEqual(r.total);
      expect(addUp(firms)).toEqual(r.total);
      expect(r.dishes.reduce((n, d) => n + d.qty, 0)).toBe(r.total.pieces);
      expect(r.dishes.reduce((n, d) => n + d.value, 0)).toBe(r.total.done.value - r.total.fees + r.total.cuts);
    }
    expect(byFirm((await read()).shops).find((f) => f.id === FIRM)).toMatchObject({ shops: 2, done: { n: 4, value: 5600 } });
  });
  test("says the same as the report of each shop", async () => {
    await fill();
    for (const days of [1, 7, 14, 30] as const) for (const s of (await read(days)).shops) {
      const own = await readReport(me["klopa.admin"], s.id, days, "");
      expect([s.done.n, s.done.value, s.was.n, s.was.value, lostOf(s), s.fees]).toEqual([own.now.n, own.now.revenue, own.before.n, own.before.revenue, own.now.lost, own.money.fees]);
      expect(s.pieces).toBe(own.dishes.reduce((n, d) => n + d.qty, 0));
    }
  });
  test("can be narrowed to one company or shop, and lists the quiet ones", async () => {
    await fill();
    const firm = await read(7, { firm: FIRM }), one = await read(7, { shop: "kafe-panonika" });
    expect(firm.shops.map((s) => s.id).sort()).toEqual([ROMA, PANONIKA]);
    expect([one.total.done.value, one.dishes.length, one.choice.shop]).toEqual([2000, 1, "kafe-panonika"]);
    expect((await read(7, { firm: "x", shop: "'; --" })).total).toEqual((await read()).total);
    expect((await read()).quiet).toHaveLength(2);
    // Another company was chosen after a shop: the company counts, and only its shops are offered.
    const other = await read(7, { firm: FIRM, shop: "soni-han" });
    expect([other.choice.firm, other.choice.shop, other.choice.shops.length, other.total.done.value]).toEqual([FIRM, "", 2, 5600]);
    expect((await read(7, { firm: FIRM, shop: "kafe-panonika" })).total.done.value).toBe(2000);
  });
  test("a day belongs to Sarajevo, and an empty period has no rows", async () => {
    await add(ROMA, 1, { at: 0 }); await add(ROMA, 1, { at: 24 * 60 - 1 }); await add(ROMA, 0, { at: 0 });
    expect((await read(1)).total.done.n).toBe(2);
    await db.exec("delete from orders");
    expect(await read()).toMatchObject({ shops: [], dishes: [], total: { done: { n: 0, value: 0 } } });
  });
  test("the same name in two shops is two dishes, and a long list is cut but counted", async () => {
    await add(ROMA, 1, { name: "Kafa" }); await add(HAN, 1, { name: "Kafa" });
    expect((await read()).dishes.filter((d) => d.name_bs === "Kafa")).toHaveLength(2);
    for (let i = 0; i < MOST_DISHES; i++) await add(ROMA, 1, { name: `Jelo ${i}`, qty: 1 });
    const r = await read();
    expect([r.dishes.length, r.kinds, r.total.pieces]).toEqual([MOST_DISHES, MOST_DISHES + 2, MOST_DISHES + 4]);
  });
  test("only Klopa reads it", async () => {
    for (const who of ["roma.vlasnik", "roma.menadzer", "roma.konobar"]) await expect(read(7, {}, who)).rejects.toThrow(NotAllowed);
  });
});

test("many shops stay quick and add up", async () => {
  await db.exec(`insert into branches (id, business_id, city_id, slug, name, address, phone, status) select gen_random_uuid(), business_id, city_id, 'mnogo-' || n, 'Mnogo ' || n, 'Ulica', '035', 'active' from branches, generate_series(1, 100) n where id = '${ROMA}';
    insert into orders (id, branch_id, number, kind, channel, source, table_name, name, phone, phone_key, status, total, prep, created_at, taken_at, closed_at)
      select gen_random_uuid(), b.id, 9000 + g, 'order', 'pickup', 'guest', '', 'Gost', '061 1', '0611', 'completed', 100 * g, 20, now() - make_interval(days => g), now(), now() from branches b, generate_series(1, 20) g where b.slug like 'mnogo-%'`);
  const r = await read(30);
  expect(r.shops).toHaveLength(100);
  expect(addUp(r.shops)).toEqual(r.total);
  expect(r.total.done.n).toBe(2000);
}, 20_000);

import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { dayPlus, localTime, moment } from "@/core/hours";
import { sameDish } from "@/core/reports";
import { readChoice, tapShop } from "@/core/together";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Shops of one business together: the dashboard on "Moji objekti", and the groups in Admin. With the real server code. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const { readTogether } = await import("@/server/together"), { readCompanies } = await import("@/server/companies"), { readReport } = await import("@/server/reports"), { readToday } = await import("@/server/orders"), { NotAllowed } = await import("@/server/accounts");

const ROMA = "00000000-0000-4000-8000-000000000101", PANONIKA = "00000000-0000-4000-8000-000000000102", HAN = "00000000-0000-4000-8000-000000000103", FIRM = "00000000-0000-4000-8000-000000000001", TODAY = localTime(new Date()).day;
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

const owner = () => me["roma.vlasnik"], admin = () => me["klopa.admin"];
/** Turns the service "reports" on or off, also inside a package. */
const reports = async (branch: string, on: boolean) => {
  await db.query("delete from subscription_lines where branch_id = $1", [branch]);
  if (on) await db.query("insert into subscription_lines (branch_id, service, price, from_day) values ($1, 'reports', 1200, $2)", [branch, dayPlus(TODAY, -40)]);
};
const add = (branch: string, ago: number, total: number, channel = "pickup", status = "completed", paid = false) => {
  const at = new Date(moment(dayPlus(TODAY, -ago), 11 * 60)), done = status === "completed", ride = channel === "delivery";
  return db.query(`insert into orders (id, branch_id, number, kind, channel, source, table_name, name, phone, phone_key, status, total, prep, created_at, taken_at, closed_at, paid_at, address, lat, lng, zone, zone_minutes)
    values ($1, $2, $3, 'order', $4, 'guest', $5, $6, $7, $8, $9, $10, 20, $11, $11, $12, $13, $14, $15, $16, $17, $18)`, [randomUUID(), branch, ++number, channel, channel === "tables" ? "4" : "", channel === "tables" ? "" : "Gost", channel === "tables" ? "" : "061 1", channel === "tables" ? "" : "0611", status, total, at, done ? at : null, paid ? at : null,
    ride ? "Ulica 1" : "", ride ? 44.5 : null, ride ? 18.6 : null, ride ? 1 : null, ride ? 10 : 0]);
};
const fill = async () => {
  await reports(ROMA, true); await reports(PANONIKA, true);
  await add(ROMA, 0, 1000, "pickup", "completed", true); await add(ROMA, 0, 700, "tables"); await add(ROMA, 0, 900, "delivery", "preparing");
  await add(PANONIKA, 0, 2000, "delivery"); await add(ROMA, 2, 3000, "delivery", "completed", true); await add(PANONIKA, 3, 4000, "tables"); await add(PANONIKA, 9, 500);
  await add(HAN, 0, 99_900); await add(HAN, 2, 99_900);
};

describe("the dashboard of an owner", () => {
  test("adds all shops, today and the chosen days", async () => {
    await fill();
    const d = (await readTogether(owner(), {}))!;
    expect(d.mine.map((s) => s.slug).sort()).toEqual(["kafe-panonika", "pizzeria-roma"]);
    expect(d).toMatchObject({ all: true, days: 7, firms: 1 });
    expect(d.total).toMatchObject({ live: 1, today: { n: 3, value: 3700 }, todayRides: 1, paidToday: 1000, now: { n: 2, value: 7000 }, was: { n: 1, value: 500 }, rides: 1, paid: 3000 });
    expect(d.total.channels).toEqual([{ channel: "tables", n: 1, value: 4000 }, { channel: "delivery", n: 1, value: 3000 }]);
    expect(d.shops.reduce((n, s) => n + s.now.value, 0)).toBe(d.total.now.value);
  });
  test("shows the same numbers as the pages of each shop", async () => {
    await fill();
    for (const s of (await readTogether(owner(), { days: "30" }))!.shops) {
      expect(s.today).toMatchObject({ value: (await readToday(owner(), s.id)).value, n: (await readToday(owner(), s.id)).done });
      expect(s.now).toEqual({ n: (await readReport(owner(), s.id, 30, "")).now.n, value: (await readReport(owner(), s.id, 30, "")).now.revenue });
    }
  });
  test("adds only the chosen ones", async () => {
    await fill();
    const slug = (await readTogether(owner(), {}))!.shops.find((s) => s.id === PANONIKA)!.slug, d = (await readTogether(owner(), { shops: slug, days: "14" }))!;
    expect(d.shops.map((s) => s.id)).toEqual([PANONIKA]);
    expect(d).toMatchObject({ all: false, days: 14, total: { today: { n: 1, value: 2000 }, now: { n: 2, value: 4500 } } });
  });
  test("four shops: the second and the fourth together, with the same report as each of them", async () => {
    await fill();
    const TWO = randomUUID(), FOUR = randomUUID();
    for (const [id, slug] of [[TWO, "roma-2"], [FOUR, "roma-4"]]) {
      await db.query("insert into branches (id, business_id, city_id, slug, name, address, phone, status) select $1, business_id, city_id, $2, $2, address, phone, status from branches where id = $3", [id, slug, ROMA]);
      await reports(id, true);
      await db.query("insert into shop_counts (branch_id, day, what, n) values ($1, $2, 'menu', 10), ($1, $2, 'qr', 4)", [id, dayPlus(TODAY, -1)]);
    }
    await add(TWO, 1, 1100); await add(TWO, 8, 600); await add(FOUR, 1, 2200, "tables"); await add(FOUR, 2, 900, "pickup", "rejected"); await add(FOUR, 0, 300);
    const d = (await readTogether(owner(), { shops: "roma-2,roma-4" }))!, each = await Promise.all([TWO, FOUR].map((id) => readReport(owner(), id, 7, "")));
    expect(d.mine).toHaveLength(4);
    expect(d.shops.map((s) => [s.slug, s.now.value, s.visits])).toEqual([["roma-2", 1100, 10], ["roma-4", 2200, 10]]);
    const both = (of: (r: (typeof each)[number]) => number) => of(each[0]) + of(each[1]);
    expect(d.report!.now).toMatchObject({ n: both((r) => r.now.n), revenue: both((r) => r.now.revenue), lost: 1, byGuests: both((r) => r.now.byGuests), average: 1650 });
    expect(d.report!.now.revenue).toBe(d.total.now.value);
    expect(d.report!.slots.map((x) => x.value)).toEqual(each[0].slots.map((x, i) => x.value + each[1].slots[i].value));
    expect(d.report!.visits).toEqual({ menu: 20, qr: 8 });
    await reports(FOUR, false); await db.query("delete from shop_billing where branch_id = $1", [FOUR]);
    const less = (await readTogether(owner(), { shops: "roma-2,roma-4" }))!;
    expect([less.report!.now.revenue, less.report!.visits.menu, less.total.today.value]).toEqual([1100, 10, 300]); // earlier days only with the service
    expect((await readTogether(owner(), { shops: "roma-4" }))!.report).toBeNull();
  });
  test("never reads a shop of somebody else, whatever the address says", async () => {
    await fill();
    const { rows: [han] } = await db.query<{ slug: string }>("select slug from branches where id = $1", [HAN]);
    for (const shops of [han.slug, HAN, `pizzeria-roma,${han.slug}`, "'); drop table orders; --"]) {
      const d = (await readTogether(owner(), { shops }))!;
      expect(d.shops.map((s) => s.id)).not.toContain(HAN);
      expect(d.mine.map((s) => s.slug)).not.toContain(han.slug);
      expect(d.total.today.value).toBeLessThan(5000);
    }
  });
  test("past days count only for shops that have reports", async () => {
    await fill(); await reports(PANONIKA, false); await db.query("delete from shop_billing where branch_id = $1", [PANONIKA]);
    const d = (await readTogether(owner(), {}))!;
    expect(d.shops.find((s) => s.id === PANONIKA)).toMatchObject({ reports: false, today: { value: 2000 }, now: { n: 0, value: 0 } });
    expect(d.total).toMatchObject({ today: { value: 3700 }, now: { n: 1, value: 3000 } });
  });
  test("a manager gets the shops they manage; a worker, Klopa and an owner of one shop get none", async () => {
    await fill();
    expect((await readTogether(me["roma.menadzer"], {}))!.shops.map((s) => s.id).sort()).toEqual([ROMA, PANONIKA]);
    for (const who of ["roma.konobar", "klopa.admin", "sonihan.vlasnik"]) expect(await readTogether(me[who], {})).toBeNull();
  });
});

test("seven shops: all, or only two of them", () => {
  const all = ["a", "b", "c", "d", "e", "f", "g"], mine = all.map((slug) => ({ slug })), two = tapShop(tapShop([], "b", all), "f", all);
  expect(two).toEqual(["b", "f"]);
  expect(readChoice(mine, { shops: two.join(","), days: "30" })).toEqual({ chosen: [{ slug: "b" }, { slug: "f" }], all: false, days: 30 });
  expect([tapShop(["b"], "b", all), tapShop(["a", "b", "c", "d", "e", "f"], "g", all)]).toEqual([[], []]); // none and all are the same: everything
  expect(readChoice(mine, { shops: ["a"], days: "5" })).toMatchObject({ all: true, days: 7 });
});

test("dishes with the same name in several shops count as one", () => {
  const dish = (id: string, name_bs: string, qty: number) => ({ dish: id, name_bs, name_en: name_bs, qty, value: qty * 100, was: 1 });
  expect(sameDish([dish("a", "Margarita", 2), dish("b", "Čaj", 1), dish("c", " margarita", 3)])).toEqual([{ ...dish("a", "Margarita", 5), was: 2 }, dish("b", "Čaj", 1)]);
});

describe("companies in Admin", () => {
  test("group by the link in the database, not by the name", async () => {
    const { rows: [{ name }] } = await db.query<{ name: string }>("select name from businesses where id = $1", [FIRM]), other = randomUUID();
    await db.query("insert into businesses (id, name) values ($1, $2)", [other, ` ${name.toUpperCase()}`]);
    const all = await readCompanies(admin()), firm = all.find((c) => c.id === FIRM)!;
    expect(firm.shops.map((s) => s.id).sort()).toEqual([ROMA, PANONIKA]);
    expect(firm).toMatchObject({ twin: true, owners: [{ username: "roma.vlasnik" }], others: [] });
    expect(all.find((c) => c.id === other)).toMatchObject({ twin: true, shops: [], owners: [] });
    expect(all.find((c) => c.shops.some((s) => s.id === HAN))!.twin).toBe(false);
  });
  test("two companies of one owner stay apart and point to each other", async () => {
    const other = randomUUID();
    await db.query("insert into businesses (id, name) values ($1, 'Druga firma')", [other]);
    await db.query("insert into memberships (user_id, business_id, role) values ($1, $2, 'owner')", [owner(), other]);
    const all = await readCompanies(admin());
    expect(all.find((c) => c.id === FIRM)!.others).toEqual([{ id: other, name: "Druga firma" }]);
    expect(all.find((c) => c.id === other)).toMatchObject({ shops: [], others: [{ id: FIRM }] });
  });
  test("are found by owner, shop and company data, and only Admin reads them", async () => {
    await db.query("insert into shop_crm (branch_id, company, jib) values ($1, 'Račun Test', '4200000000001') on conflict (branch_id) do update set company = excluded.company, jib = excluded.jib", [PANONIKA]);
    const { words } = (await readCompanies(admin())).find((c) => c.id === FIRM)!;
    for (const word of ["selma", "roma.vlasnik", "pizzeria roma", "racun test", "4200000000001"]) expect(words).toContain(word);
    for (const who of [owner(), me["roma.menadzer"]]) await expect(readCompanies(who)).rejects.toThrow(NotAllowed);
  });
});

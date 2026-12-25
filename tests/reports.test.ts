import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { dayPlus, localTime, MIN, moment } from "@/core/hours";
import * as rules from "@/core/reports";
import { reportRows } from "@/ui/Reports";
import { migrate, seed, seedReports } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Reports with the real server code. The day begins at 12:10. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => {}, delete: () => {} }) }));
const { readReport, readOpens } = await import("@/server/reports"), { countVisit } = await import("@/server/reviews"), { readUse, readFunctions } = await import("@/server/billing"), { shopFrames } = await import("@/server/shop-frame"), { NotAllowed } = await import("@/server/accounts"), { unreadNews } = await import("@/server/shop-news");

const ROMA = "00000000-0000-4000-8000-000000000101", PANONIKA = "00000000-0000-4000-8000-000000000102", NANE = "00000000-0000-4000-8000-000000000104", id = (n: number) => `00000000-0000-4000-8000-00000000${n}`, MARGHERITA = id(3001), CAPRICCIOSA = id(3002);
const ANA = "00000000-0000-4000-8000-0000000a0001", TODAY = localTime(new Date()).day, start = moment(TODAY, 12 * 60 + 10);
let db: PGlite, empty: Blob, me: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`delete from orders; insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'ana@example.com', true); insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001');
    insert into subscription_lines (branch_id, service, price, from_day) values ('${ROMA}', 'reports', 1200, '${dayPlus(TODAY, -1)}')`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: start });
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username.replace("roma.", ""), r.id]));
}, 30_000);

const rows = async <T>(text: string, values: unknown[] = []) => (await db.query<T>(text, values)).rows;
type Made = { ago: number; time?: number; channel?: "tables" | "pickup" | "delivery"; status?: string; qty?: number; dish?: string; source?: string; customer?: string | null; reason?: string | null; cut?: number; reward?: number; fee?: number; accept?: number; cook?: number; end?: number; timer?: boolean; branch?: string; scheduled?: boolean };
let number = 5000;
/** One order so many days ago, at 5 KM for a piece. */
async function add(o: Made) {
  const { ago, time = 13 * 60, channel = "pickup", status = "completed", qty = 2, dish = MARGHERITA, source = "guest", customer = null, reason = null, cut = 0, reward = 0, fee = 0, accept = 2, cook = 15, end = 5, timer = false, branch = ROMA, scheduled = false } = o;
  const at = moment(dayPlus(TODAY, -ago), time), taken = at + accept * MIN, ready = taken + cook * MIN, closed = ready + end * MIN, done = status === "completed", ride = channel === "delivery", when = (x: number) => new Date(x), key = crypto.randomUUID();
  await db.query(`insert into orders (id, branch_id, number, kind, channel, source, table_name, name, phone, phone_key, customer_id, status, reason, total, prep, created_at, taken_at, due_at, closed_at, by_timer, scheduled_at, address, lat, lng, zone, zone_minutes, fee, code, code_cut, reward_cut)
    values ($1, $2, $3, 'order', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 20, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28)`,
  [key, branch, ++number, channel, source, channel === "tables" ? "4" : "", channel === "tables" ? "" : "Gost", channel === "tables" ? "" : "061 1", channel === "tables" ? "" : "0611", customer, status, reason, qty * 500 + fee - cut - reward, when(at), done ? when(taken) : null, when(taken + 20 * MIN), when(done ? closed : at + MIN), timer, scheduled ? when(at + 60 * MIN) : null,
    ride ? "Ulica 1" : "", ride ? 44.5 : null, ride ? 18.6 : null, ride ? 1 : null, ride ? 10 : 0, fee, cut ? "TEST" : "", cut, reward]);
  await db.query("insert into order_items (order_id, branch_id, position, dish_id, name_bs, name_en, qty, unit) values ($1, $2, 0, $3, 'Jelo', 'Dish', $4, 500)", [key, branch, dish, qty]);
  if (done && cook) await db.query("insert into order_log (order_id, branch_id, at, what, status) values ($1, $2, $3, 'status', 'ready')", [key, branch, when(ready)]);
}
const read = (days: rules.ReportDays = 7, channel: "" | "tables" | "pickup" | "delivery" = "", who = "vlasnik") => readReport(me[who], ROMA, days, channel);

describe("rules", () => {
  test("periods end yesterday, and yesterday is compared with the same weekday", () => {
    expect(rules.periodOf("2026-12-22", 7)).toEqual({ days: 7, from: "2026-12-15", to: "2026-12-22", shift: 7, beforeFrom: "2026-12-08", beforeTo: "2026-12-15" });
    expect(rules.periodOf("2026-12-22", 1)).toEqual({ days: 1, from: "2026-12-21", to: "2026-12-22", shift: 7, beforeFrom: "2026-12-14", beforeTo: "2026-12-15" });
  });
  test("small sums", () => {
    expect([0, 3, 11, 21, 26, 60, 100].map(rules.niceMax)).toEqual([1, 5, 20, 25, 50, 100, 100]);
    expect([rules.change(150, 100), rules.change(5, 0), rules.mean([]), rules.mean([1, 2])]).toEqual([50, null, null, 1.5]);
  });
  test("a period without orders", () => {
    const r = rules.report([], [], rules.periodOf("2026-12-22", 1));
    expect([r.now.n, r.slots, r.findings, r.speed.prep, r.heat.hours]).toEqual([0, [], [], null, []]);
  });
});

describe("one shop", () => {
  test("only completed orders are sales, today is not included, and the period before is compared", async () => {
    await add({ ago: 0 }); await add({ ago: 1 }); await add({ ago: 7, qty: 4 }); await add({ ago: 8 }); await add({ ago: 14 }); await add({ ago: 15 });
    await add({ ago: 2, status: "rejected", reason: "busy" }); await add({ ago: 2, status: "cancelled" }); await add({ ago: 2, status: "noshow", qty: 1 });
    await add({ ago: 2, status: "unfulfilled", reason: "missing", qty: 1 }); // accepted, but no sale
    const r = await read();
    expect(r.now).toEqual({ n: 2, revenue: 3000, average: 1500, all: 6, lost: 4, lostValue: 3000, byGuests: 6 });
    expect(r.before).toEqual({ n: 2, revenue: 2000, average: 1000 });
    expect(r.slots.map((s) => [s.value, s.was])).toEqual([[2000, 1000], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [1000, 1000]]);
    expect(r.lost.map((x) => [x.status, x.reason, x.value]).sort()).toEqual([["cancelled", null, 1000], ["noshow", null, 500], ["rejected", "busy", 1000], ["unfulfilled", "missing", 500]]);
    expect(r.dishes).toMatchObject([{ dish: MARGHERITA, qty: 6, value: 3000, was: 4 }]);
  });
  test("midnight in Sarajevo decides the day", async () => {
    await add({ ago: 1, time: 0 }); await add({ ago: 1, time: 23 * 60 + 59 }); await add({ ago: 2, time: 23 * 60 + 59 }); await add({ ago: 0, time: 0 });
    const r = await read(1);
    expect([r.now.n, r.slots.length, r.slots[0], r.slots[23]]).toMatchObject([2, 24, { hour: 0, n: 1 }, { hour: 23, n: 1 }]);
  });
  test("one service, discounts, delivery fees and codes", async () => {
    await add({ ago: 1, channel: "tables" }); await add({ ago: 1, channel: "delivery", fee: 300, cut: 100 }); await add({ ago: 2, reward: 200 });
    const all = await read(), ride = await read(7, "delivery");
    expect(all.money).toEqual({ food: 3000, fees: 300, codes: 100, rewards: 200 });
    expect(all.promo).toEqual({ n: 1, cost: 100, value: 1200 });
    expect(all.channels.map((c) => [c.channel, c.n, c.value])).toEqual([["tables", 1, 1000], ["pickup", 1, 800], ["delivery", 1, 1200]]);
    expect([ride.now.revenue, ride.zones, ride.tables, all.tables]).toEqual([1200, [{ zone: 1, n: 1, minutes: 22, onTime: 1 }], [], [{ table: "4", n: 1, value: 1000 }]]);
  });
  test("speed: no planned orders, no staff for accepting, no end by the timer", async () => {
    await add({ ago: 1, accept: 4, cook: 10 }); await add({ ago: 1, time: 19 * 60, accept: 2, cook: 20 }); await add({ ago: 1, source: "staff", accept: 0, cook: 15 }); await add({ ago: 1, scheduled: true, accept: 50, cook: 90 });
    expect((await read()).speed).toEqual({ measured: true, accept: 3, prep: 15, most: 20, lunch: 12.5, dinner: 20 });
    await rows("delete from order_log"); await add({ ago: 1, cook: 0, end: 40, timer: true });
    const { speed } = await read();
    expect([speed.measured, Math.round(speed.prep!)]).toEqual([false, 20]);
  });
  test("a late delivery", async () => {
    await add({ ago: 1, channel: "delivery", cook: 20, end: 15 }); await add({ ago: 1, channel: "delivery", cook: 20, end: 16 });
    expect((await read()).zones).toMatchObject([{ n: 2, onTime: 1 }]);
  });
  test("guests who return, slow dishes and categories", async () => {
    await add({ ago: 1, customer: ANA }); await add({ ago: 2, customer: ANA }); await add({ ago: 3, dish: CAPRICCIOSA });
    const r = await read();
    expect(r.guests).toEqual({ n: 1, once: 0, twice: 1, often: 0 });
    expect([r.slow.length, r.slow[0].qty, r.slow.some((d) => d.id === MARGHERITA)]).toEqual([5, 0, false]);
    expect(r.categories).toMatchObject([{ name_bs: expect.stringMatching(/pi/i), value: 3000 }]);
  });
  test("a deleted dish stays in the list, but in no category", async () => {
    await add({ ago: 1 }); await rows("update order_items set dish_id = null");
    const r = await read();
    expect([r.dishes, r.categories]).toMatchObject([[{ dish: null, name_bs: "Jelo", qty: 2 }], []]);
  });
  test("what the numbers mean", async () => {
    await add({ ago: 1, time: 19 * 60 }); await add({ ago: 1, time: 20 * 60 + 30 }); await add({ ago: 1, time: 12 * 60, channel: "tables", qty: 6 }); await add({ ago: 8, qty: 2 });
    const kinds = (await read()).findings;
    expect(kinds.map((f) => f.kind)).toEqual(["peak", "days", "channel", "dish"]);
    expect(kinds[0]).toMatchObject({ from: 19, to: 21, share: 2 / 3 }); expect(kinds[2]).toMatchObject({ channel: "tables", diff: 3000 }); expect(kinds[3]).toMatchObject({ more: 8 });
  });
  test("the file for Excel", async () => {
    await add({ ago: 1, cut: 100 });
    const file = reportRows("bs", await read());
    expect([file.length, file[0], file[7]]).toEqual([8, ["Datum", "Narudžbe", "Za stolom (KM)", "Preuzimanje (KM)", "Dostava (KM)", "Popusti (KM)", "Ukupno (KM)"], [dayPlus(TODAY, -1), 1, "0,00", "9,00", "0,00", "1,00", "9,00"]]);
  });
});

describe("rights and visits", () => {
  test("only the owner, the manager and Klopa read reports, and only of their shop", async () => {
    await add({ ago: 1 }); await add({ ago: 1, branch: PANONIKA });
    for (const who of ["vlasnik", "menadzer", "klopa.admin"]) expect((await read(7, "", who)).now.n).toBe(1);
    for (const who of ["konobar", "kuhinja", "nane.vlasnik"]) await expect(read(7, "", who)).rejects.toBeInstanceOf(NotAllowed);
  });
  test("the page works while the service is paid and switched on", async () => {
    const frame = async (who: string, role: "owner" | "waiter") => (await shopFrames(me[who], [{ id: ROMA, slug: "pizzeria-roma", name: "Roma", status: "active", services: ["menu"], role }]))[0].reports;
    expect([await frame("vlasnik", "owner"), await frame("konobar", "waiter"), (await readFunctions(me.vlasnik, ROMA)).reports, (await readFunctions(me["nane.vlasnik"], NANE)).reports]).toEqual([true, false, true, false]);
    await rows("insert into shop_billing (branch_id, functions_off) values ($1, '{reports}') on conflict (branch_id) do update set functions_off = '{reports}'", [ROMA]);
    expect(await frame("vlasnik", "owner")).toBe(false);
  });
  test("openings of the menu are counted, those from a table twice: as a visit and as a code", async () => {
    await countVisit({ slug: "pizzeria-roma", what: "menu" }); await countVisit({ slug: "pizzeria-roma", what: "qr" }); await countVisit({ slug: "nema", what: "menu" });
    expect(await rows("select what, n from shop_counts where branch_id = $1 order by what", [ROMA])).toEqual([{ what: "menu", n: 2 }, { what: "qr", n: 1 }]);
    expect([await readOpens(me.vlasnik, ROMA), await readOpens(me.konobar, ROMA), (await readUse(me["klopa.admin"], ROMA, TODAY.slice(0, 7))).find((u) => u.service === "menu")!.n]).toEqual([2, 0, 2]);
    vi.setSystemTime(start + 24 * 60 * MIN);
    await add({ ago: 0 });
    expect((await read()).visits).toEqual({ menu: 2, qr: 1 });
    await rows("update branches set status = 'suspended' where id = $1", [ROMA]);
    await countVisit({ slug: "pizzeria-roma", what: "menu" });
    expect(await rows("select sum(n)::integer as n from shop_counts where branch_id = $1", [ROMA])).toEqual([{ n: 3 }]);
  });
});

test("the invented orders of two months fit the rules of the database and come only once", async () => {
  vi.useRealTimers();
  await seedReports(db);
  const count = () => rows<{ branch_id: string; n: number; top: number; first: string }>("select branch_id, count(*)::integer as n, max(number) as top, min(created_at)::text as first from orders group by 1 order by 1"), first = await count();
  expect(first).toHaveLength(3);
  for (const s of first) { expect(s.n).toBeGreaterThan(200); expect(s.top).toBeLessThanOrEqual(1000); }
  expect(await seedReports(db)).toBe(false);
  expect(await count()).toEqual(first);
  expect(await rows("select 1 from orders o where o.total <> o.fee - o.code_cut + (select sum(i.qty * i.unit) from order_items i where i.order_id = o.id)")).toEqual([]);
  expect(await rows("select 1 from orders where closed_at < created_at or closed_at > now()")).toEqual([]);
  expect((await unreadNews(me.vlasnik, [ROMA])).get(ROMA)).toBeUndefined();
  const r = await read(30);
  expect([r.channels.length, r.lost.length > 1, r.zones.length, r.speed.measured, r.visits.menu > r.now.byGuests, r.before.n > 100, r.promo.n > 0]).toEqual([3, true, 3, true, true, true, true]);
});

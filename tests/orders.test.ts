import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { dayPlus, localTime, moment } from "@/core/hours";
import * as input from "@/core/order-input";
import { TABLE_COOKIE, type Line } from "@/core/orders";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Orders from tables with the real server code. The day begins at 12:10, and the shop is open from 10 to 23. */
const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined), set: (name: string, value: string) => jar.set(name, value), delete: (name: string) => jar.delete(name) }) }));
const shop = await import("@/server/orders"), guest = await import("@/server/guest-orders"), tables = await import("@/server/tables"), news = await import("@/server/shop-news");
const { NotAllowed, Refused } = await import("@/server/accounts"), { pauseService } = await import("@/server/bookings");

const branch = "00000000-0000-4000-8000-000000000101", OTHER = "00000000-0000-4000-8000-000000000102", slug = "pizzeria-roma", id = (n: number) => `00000000-0000-4000-8000-00000000${n}`;
const TODAY = localTime(new Date()).day, start = moment(TODAY, 12 * 60 + 10), MARGHERITA = id(3001), SIZE = id(4001), EXTRAS = id(4002);
let db: PGlite, empty: Blob, me: Record<string, string>, price: number, codes: Record<string, string>;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`delete from orders; delete from bookings; delete from closed_days; delete from opening_hours where branch_id = '${branch}'; update order_rules set workflow = 'full' where branch_id = '${branch}';
    insert into opening_hours (branch_id, weekday, opens, closes) select '${branch}', d, '10:00', '23:00' from generate_series(0, 6) d`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  jar.clear();
  vi.useFakeTimers({ toFake: ["Date"], now: start });
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users")).rows.map((r) => [r.username.replace("roma.", ""), r.id]));
  price = (await db.query<{ price: number }>("select price from dishes where id = $1", [MARGHERITA])).rows[0].price;
  codes = Object.fromEntries((await db.query<{ id: string; code: string }>("select id, code from shop_tables where branch_id = $1", [branch])).rows.map((r) => [r.id, r.code]));
}, 30_000);

const refused = (key: TextKey) => new Refused(key);
const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000);
const line = (change: Partial<Line> = {}): Line => ({ dish: MARGHERITA, qty: 1, choices: { [SIZE]: [id(5001)] }, without: [], note: "", ...change });
const order = (change: Record<string, unknown> = {}, lines = [line()]) => guest.orderFromTable(input.guestOrder.parse({ slug, once: crypto.randomUUID(), lines: JSON.stringify(lines), total: String(price), ...change }));
const call = (kind = "waiter") => guest.callFromTable(input.guestCall.parse({ slug, kind }));
const board = async (who = "konobar") => (await shop.readBoard(me[who], branch))!;
const last = async () => (await board()).orders.at(-1)!;
const ref = (o: { id: string }) => ({ branch, id: o.id });
const accept = async (minutes = 20, who = "konobar") => shop.acceptOrder(me[who], { ...ref(await last()), minutes });
const step = async (status: "accepted" | "preparing" | "ready", who = "konobar") => shop.stepOrder(me[who], { ...ref(await last()), status });
const byStaff = (change: Record<string, unknown> = {}, who = "konobar") => shop.orderByStaff(me[who], input.staffOrder.parse({ branch, once: crypto.randomUUID(), lines: JSON.stringify([line()]), table: "t1", total: String(price), ...change }));

describe("a guest at a table", () => {
  test("the code opens the visit, a wrong code does not", async () => {
    expect(await guest.tableState()).toBeNull();
    expect(await guest.startVisit("x".repeat(32))).toBeNull();
    expect(jar.size).toBe(0);
    expect(await guest.startVisit(codes.t1)).toBe(slug);
    expect(await guest.tableState(slug)).toMatchObject({ slug, stopped: null, answer: null });
    expect(await guest.tableState("kafe-panonika")).toBeNull();
  });
  test("without a scan nothing can be ordered", async () => {
    await expect(order()).rejects.toEqual(refused("table.over"));
    await expect(call()).rejects.toEqual(refused("table.over"));
  });
  test("an order arrives with its choices, names, prices and the number of the shop", async () => {
    await guest.startVisit(codes.t1);
    expect(await order({ note: "Alergija na orahe", total: String((price + 1000 - 1000) * 2 + 2 * (350 + 150)) }, [line({ qty: 2, choices: { [SIZE]: [id(5002)], [EXTRAS]: [id(5004)] }, without: [id(5009)], note: "vruće" })])).toEqual({ wait: 0 });
    expect(await last()).toMatchObject({ number: 1001, status: "new", source: "guest", note: "Alergija na orahe", total: 2 * (price + 500), items: [{ qty: 2, unit: price + 500, note: "vruće", without: [{ name_bs: "bosiljak" }], options: [{ name_bs: "Srednja (32 cm)", extra: false }, { name_bs: "Dodatni sir", extra: true }] }] });
    expect((await guest.tableState())?.answer).toBe("sent");
  });
  test("a changed price or a dish that is gone is refused, and nothing is saved", async () => {
    await guest.startVisit(codes.t1);
    await expect(order({ total: String(price - 1) })).rejects.toEqual(refused("cart.newTotal"));
    await db.exec(`update dishes set available = false where id = '${MARGHERITA}'`);
    await expect(order()).rejects.toEqual(refused("cart.gone"));
    expect((await board()).orders).toEqual([]);
  });
  test("a dish of another shop cannot be ordered", async () => {
    await guest.startVisit(codes.t1);
    await expect(order({}, [line({ dish: id(3026), choices: { [id(4003)]: [id(5032)] } })])).rejects.toEqual(refused("cart.gone"));
  });
  test("the same order sent twice is one order, and a second one has to wait a little", async () => {
    await guest.startVisit(codes.t1);
    const once = crypto.randomUUID();
    await order({ once });
    expect(await order({ once })).toEqual({ wait: 0 });
    expect(await order()).toEqual({ wait: 30 });
    expect((await board()).orders).toHaveLength(1);
    later(1);
    await order();
    expect((await board()).orders.map((o) => o.number)).toEqual([1001, 1002]);
  });
  test("a call is sent once while it is open", async () => {
    await guest.startVisit(codes.t1);
    await call(); await call(); later(1); await call("bill");
    expect((await board()).orders.map((o) => [o.kind, o.number])).toEqual([["waiter", null], ["bill", null]]);
  });
  test("a call is finished when somebody takes it, and the guest reads for a while that a waiter is coming", async () => {
    await guest.startVisit(codes.t1);
    await call();
    expect((await guest.tableState())?.answer).toBe("sent");
    later(1);
    await shop.acceptOrder(me.konobar, ref(await last()) as never);
    expect(await last()).toMatchObject({ kind: "waiter", status: "completed", byTimer: false, closedAt: Date.now(), takenAt: Date.now() });
    expect((await guest.tableState())?.answer).toBe("coming");
    later(4);
    expect((await guest.tableState())?.answer).toBe("coming");
    later(2);
    expect((await guest.tableState())?.answer).toBeNull();
  });
  test("not when closed, paused or stopped", async () => {
    await guest.startVisit(codes.t1);
    await shop.setAccepting(me.menadzer, { branch, on: false });
    await expect(order()).rejects.toEqual(refused("table.paused"));
    expect((await guest.tableState())?.stopped).toBe("table.paused");
    await shop.setAccepting(me.menadzer, { branch, on: true });
    await pauseService(me.vlasnik, { branch, service: "tables", on: false });
    await expect(call()).rejects.toEqual(refused("table.paused"));
    await pauseService(me.vlasnik, { branch, service: "tables", on: true });
    vi.setSystemTime(moment(TODAY, 23 * 60 + 30));
    jar.clear();
    await guest.startVisit(codes.t1);
    await expect(order()).rejects.toEqual(refused("table.closed"));
  });
  test("the visit ends after its time, with a new code and when the service is switched off", async () => {
    await guest.startVisit(codes.t1);
    later(181);
    await expect(order()).rejects.toEqual(refused("table.over"));
    await guest.startVisit(codes.t1);
    await tables.newCode(me.vlasnik, { branch, id: "t1" });
    await expect(order()).rejects.toEqual(refused("table.over"));
    await guest.startVisit(codes.t2);
    await db.exec(`delete from branch_services where branch_id = '${branch}' and service = 'tables'`);
    await expect(order()).rejects.toEqual(refused("table.over"));
  });
  test("a changed cookie does not help", async () => {
    await guest.startVisit(codes.t1);
    jar.set(TABLE_COOKIE, jar.get(TABLE_COOKIE)!.replace(codes.t1, "a".repeat(32)));
    await expect(order()).rejects.toEqual(refused("table.over"));
  });
  test("the guest sees the answer, but not why it matters inside the shop", async () => {
    await guest.startVisit(codes.t1);
    await order();
    await accept(20);
    expect(await guest.tableState()).toMatchObject({ answer: "accepted", ready: Date.now() + 20 * 60_000 });
    later(1);
    await order();
    await shop.rejectOrder(me.konobar, { ...ref(await board().then((b) => b.orders.find((o) => o.status === "new")!)), reason: "busy", reason_text: "", missing: [], off: false });
    expect((await guest.tableState())?.answer).toBe("rejected");
  });
  test("a refused order is shown also when the guest called a waiter meanwhile, until they ask again", async () => {
    await guest.startVisit(codes.t1);
    await order();
    later(1);
    await call();
    const ordered = (await board()).orders.find((o) => o.kind === "order")!;
    later(1);
    await shop.rejectOrder(me.konobar, { ...ref(ordered), reason: "busy", reason_text: "", missing: [], off: false });
    expect((await guest.tableState())?.answer).toBe("rejected");
    later(2);
    await order();
    expect((await guest.tableState())?.answer).toBe("sent");
  });
});

describe("the staff", () => {
  beforeEach(async () => { await guest.startVisit(codes.t1); });
  test("all steps, each only once", async () => {
    await order();
    const o = await last();
    await accept();
    await expect(shop.acceptOrder(me.vlasnik, { ...ref(o), minutes: 5 })).rejects.toEqual(refused("board.changed"));
    await step("accepted", "kuhinja");
    await expect(shop.stepOrder(me.kuhinja, { ...ref(o), status: "accepted" })).rejects.toEqual(refused("board.changed"));
    await step("preparing", "kuhinja");
    later(120); // food that is ready waits for a person
    expect((await last()).status).toBe("ready");
    await step("ready");
    const { status, byTimer, log } = await last();
    expect([status, byTimer, log.map((l) => l.status)]).toEqual(["completed", false, ["new", "accepted", "preparing", "ready", "completed"]]);
    expect(new Set(log.slice(1).map((l) => l.who)).size).toBe(2);
  });
  test("with three steps", async () => {
    await shop.saveScreens(me.vlasnik, { branch, screens: [] });
    await shop.setWorkflow(me.vlasnik, { branch, workflow: "simple" });
    await order();
    await accept();
    expect((await last()).status).toBe("preparing");
    await step("preparing");
    expect((await last()).status).toBe("completed");
  });
  test("the kitchen screen needs all steps", async () => {
    await shop.saveScreens(me.vlasnik, { branch, screens: ["kitchen"] });
    await expect(shop.setWorkflow(me.vlasnik, { branch, workflow: "simple" })).rejects.toEqual(refused("flow.kitchen"));
  });
  test("the clock completes an accepted order, more time moves it, and it can be corrected", async () => {
    await order();
    await accept(10);
    await shop.moreTime(me.konobar, ref(await last()));
    later(14);
    expect((await last()).status).toBe("accepted");
    later(1);
    const o = await last();
    expect(o).toMatchObject({ status: "completed", byTimer: true, prep: 15 });
    await shop.fixOrder(me.konobar, { ...ref(o), result: "progress", reason_text: "Kuhinja kasni" });
    expect(await last()).toMatchObject({ status: "preparing", byTimer: false, closedAt: null });
    later(6);
    await shop.fixOrder(me.konobar, { ...ref(await last()), result: "issue", reason_text: "Gost je otišao" });
    expect(await last()).toMatchObject({ status: "unfulfilled", reason: "other", reasonText: "Gost je otišao" });
    expect((await shop.readToday(me.vlasnik, branch)).value).toBe(0);
    await shop.fixOrder(me.konobar, { ...ref(await last()), result: "progress", reason_text: "Ipak je tu" }); // chosen by mistake
    expect(await last()).toMatchObject({ status: "preparing", reason: null, reasonText: "", closedAt: null });
  });
  test("an accepted order cannot be declined, it fails with a reason and the guest sees it", async () => {
    await order();
    await accept();
    const o = await last(), fail = (change: object) => shop.failOrder(me.konobar, input.orderFail.parse({ ...ref(o), missing: [], ...change }));
    for (const status of ["accepted", "preparing", "ready"] as const) {
      expect((await last()).status).toBe(status);
      await expect(shop.rejectOrder(me.vlasnik, { ...ref(o), reason: "busy", reason_text: "", missing: [], off: false })).rejects.toEqual(refused("board.changed"));
      if (status !== "ready") await step(status);
    }
    await expect(fail({ reason: "payment" })).rejects.toEqual(refused("error.reason")); // a table pays at the shop's own till
    await expect(fail({ reason: "delivery" })).rejects.toEqual(refused("error.reason"));
    expect(input.orderFail.safeParse({ ...ref(o), missing: [], reason: "other", reason_text: " " }).success).toBe(false);
    await expect(fail({ reason: "missing", missing: [id(3002)] })).rejects.toEqual(refused("error.missing"));
    await fail({ reason: "missing", missing: [MARGHERITA], off: "1" });
    expect(await last()).toMatchObject({ status: "unfulfilled", reason: "missing", reasonText: "Margarita" });
    expect((await board()).off).toContain(MARGHERITA);
    expect((await guest.tableState())?.answer).toBe("unfulfilled");
    await expect(fail({ reason: "other", reason_text: "Još jednom" })).rejects.toEqual(refused("board.changed"));
  });
  test("a new order is declined and does not fail", async () => {
    await order();
    await expect(shop.failOrder(me.konobar, input.orderFail.parse({ ...ref(await last()), missing: [], reason: "other", reason_text: "Kvar" }))).rejects.toEqual(refused("board.changed"));
  });
  test("tables marked as not completed before this change are no sales any more", async () => {
    await order();
    await accept(10);
    later(11);
    const o = await last(), file = readFileSync("supabase/migrations/20270114090000_outcomes_and_zones.sql", "utf8");
    await db.query("update orders set issue = 'Gost je otišao' where id = $1", [o.id]);
    await db.exec(file.match(/^update orders .*;$/m)![0]);
    expect(await last()).toMatchObject({ status: "unfulfilled", reason: "other", reasonText: "Gost je otišao", issue: "" });
  });
  test("an order that nobody answers stays, a call ends by itself", async () => {
    await order(); await call();
    later(31);
    expect((await board()).orders.map((o) => [o.kind, o.status, o.byTimer])).toEqual([["order", "new", false], ["waiter", "completed", true]]);
  });
  test("declining because a dish ran out takes it from the menu", async () => {
    await order();
    const o = await last(), no = { ...ref(o), reason_text: "", off: true };
    await expect(shop.rejectOrder(me.konobar, { ...no, reason: "missing", missing: [id(3002)] })).rejects.toEqual(refused("error.missing"));
    await shop.rejectOrder(me.kuhinja, { ...no, reason: "missing", missing: [MARGHERITA] });
    expect(await last()).toMatchObject({ status: "rejected", reason: "missing", reasonText: "Margarita" });
    expect((await board()).off).toContain(MARGHERITA);
  });
  test("a table with an open order keeps its code and stays; its new number is shown at once", async () => {
    await order();
    await expect(tables.newCode(me.vlasnik, { branch, id: "t1" })).rejects.toEqual(refused("table.inUse"));
    await expect(tables.deleteTable(me.vlasnik, { branch, id: "t1" })).rejects.toEqual(refused("table.inUse"));
    await tables.changeTable(me.vlasnik, { branch, id: "t1", number: "A1", seats: 2, area: "Sala" });
    expect(await last()).toMatchObject({ table: "A1" });
    await expect(tables.changeTable(me.vlasnik, { branch, id: "t2", number: "A1", seats: 2, area: "Sala" })).rejects.toEqual(refused("error.tableTaken"));
  });
  test("new tables get their own codes", async () => {
    await tables.addTables(me.menadzer, { branch, first: 201, count: 3, seats: 4, area: "Terasa" });
    const list = await tables.readTables(me.menadzer, branch), added = list.filter((t) => t.area === "Terasa");
    expect(added.map((t) => t.name)).toEqual(["201", "202", "203"]);
    expect(new Set(list.map((t) => t.code)).size).toBe(list.length);
    await tables.deleteTable(me.menadzer, { branch, id: added[0].id });
    expect(await guest.startVisit(added[0].code)).toBeNull();
  });
  test("an order for a guest without a phone goes straight to work, also when it is sent twice", async () => {
    const once = crypto.randomUUID();
    expect([await byStaff({ once, name: "Amra" }), await byStaff({ once })]).toEqual([1001, 1001]);
    expect(await last()).toMatchObject({ status: "accepted", source: "staff", name: "Amra", table: expect.any(String) });
    await expect(byStaff({ table: "nothing" })).rejects.toEqual(refused("error.choose"));
    await shop.setAccepting(me.vlasnik, { branch, on: false });
    await expect(byStaff()).rejects.toEqual(refused("order.paused"));
  });
  test("history finds by number, name, table and dish, also without marks", async () => {
    await byStaff({ name: "Šejla Čaušević" });
    later(1); // at the same moment their order would be random
    await byStaff();
    const find = async (q: string, more = {}) => (await shop.searchOrders(me.konobar, branch, input.orderSearch.parse({ q, ...more }), q.toLowerCase()))!.orders.map((o) => o.number);
    expect([await find("K-1002"), await find("sejla causevic"), await find("margarita"), await find("nothing"), await find("", { status: "completed" })]).toEqual([[1002], [1001], [1002, 1001], [], []]);
  });
  test("recent orders: one day only, and the total counts only completed orders", async () => {
    await byStaff();
    const first = await last();
    later(1); await byStaff();
    await db.query("update orders set created_at = created_at - interval '1 day', status = 'completed', closed_at = now() where id = $1", [first.id]);
    const today = localTime(new Date()).day, byDay = async (day: string) => { const f = (await shop.searchOrders(me.konobar, branch, input.orderSearch.parse({ from: day, to: day }), ""))!; return [f.orders.map((o) => o.id), f.value]; };
    expect(await byDay(dayPlus(today, -1))).toEqual([[first.id], first.total]);
    expect(await byDay(today)).toEqual([[(await board()).orders[0].id], 0]);
  });
  test("notes stay inside, and the bell rings until it is opened", async () => {
    await order();
    await shop.addOrderNote(me.konobar, { ...ref(await last()), text: "Stalni gost" });
    expect((await last()).log.at(-1)).toMatchObject({ what: "note", text: "Stalni gost" });
    // The time of the bell comes from the database, so this order is made there.
    await db.exec("update orders set created_at = now() - interval '1 day'");
    expect((await news.unreadNews(me.konobar, [branch])).get(branch)?.n).toBe(1);
    vi.useRealTimers();
    await news.markShopSeen(me.konobar, branch);
    expect((await news.unreadNews(me.konobar, [branch])).size).toBe(0);
    expect((await news.unreadNews(me.kuhinja, [branch])).size).toBe(1);
  });
  test("open pages notice every change", async () => {
    const version = async () => (await shop.readPulse(me.konobar, branch)).version, seen = [await version()];
    later(1); await order(); seen.push(await version());
    expect((await shop.readPulse(me.konobar, branch)).orders).toMatchObject([{ kind: "order" }]);
    later(1); await accept(); seen.push(await version());
    later(1); await shop.moreTime(me.konobar, ref(await last())); seen.push(await version());
    expect(new Set(seen).size).toBe(4);
    expect(await version()).toBe(seen.at(-1));
  });
});

describe("who may do what", () => {
  beforeEach(async () => { await guest.startVisit(codes.t1); await order(); });
  test("people of another shop see and change nothing", async () => {
    const o = await last();
    for (const who of ["panonika.tablet", "sonihan.vlasnik", "sonihan.vozac"]) {
      expect(await shop.readBoard(me[who], branch)).toBeNull();
      expect((await shop.readPulse(me[who], branch)).orders).toEqual([]);
      expect(await shop.searchOrders(me[who], branch, input.orderSearch.parse({}), "")).toBeNull();
      expect((await shop.searchOrders(me[who], null, input.orderSearch.parse({}), ""))!.orders.filter((x) => x.branch === branch)).toEqual([]);
      await expect(shop.acceptOrder(me[who], { ...ref(o), minutes: 10 })).rejects.toBeInstanceOf(NotAllowed);
      await expect(byStaff({}, who)).rejects.toBeInstanceOf(NotAllowed);
    }
    await expect(shop.acceptOrder(me["panonika.tablet"], { branch: OTHER, id: o.id, minutes: 10 })).rejects.toEqual(refused("board.changed"));
  });
  test("only the owner and manager change rules, tables and whether orders are taken", async () => {
    for (const who of ["konobar", "kuhinja"]) {
      await expect(shop.setAccepting(me[who], { branch, on: false })).rejects.toThrow();
      await expect(shop.setWorkflow(me[who], { branch, workflow: "full" })).rejects.toThrow();
      await expect(tables.addTables(me[who], { branch, first: 301, count: 1, seats: 2, area: "Sala" })).rejects.toThrow();
      await expect(tables.newCode(me[who], { branch, id: "t2" })).rejects.toThrow();
    }
    expect((await board()).accepting).toBe(true);
  });
  test("Klopa sees the orders of all shops", async () => expect((await shop.searchOrders(me["klopa.admin"], null, input.orderSearch.parse({ shop: slug }), ""))!.n).toBe(1));
});

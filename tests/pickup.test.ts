import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import * as mine from "@/core/customer";
import { dayPlus, localTime, moment } from "@/core/hours";
import * as input from "@/core/order-input";
import type { Line } from "@/core/orders";
import { pickupTimes, stepIndex, trackKey } from "@/core/pickup";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Customers with an account, pickup and cash, with the real server code. The day begins at 12:10, and the shop is open from 10 to 23. */
const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ") }),
  cookies: async () => ({ getAll: () => [...jar].map(([name, value]) => ({ name, value })), get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined), set: (name: string, value: string) => (value ? jar.set(name, value) : jar.delete(name)), delete: (name: string) => jar.delete(name) }),
}));
const shop = await import("@/server/orders"), cash = await import("@/server/cash"), account = await import("@/server/customer"), orders = await import("@/server/customer-orders"), { readMyNews } = await import("@/server/customer-news");
const { getCustomer } = await import("@/server/access"), { NotAllowed, Refused } = await import("@/server/accounts"), { asMember, asVisitor } = await import("@/db"), { pauseService } = await import("@/server/bookings"), { readCustomers } = await import("@/server/customers"), { readShopNews } = await import("@/server/shop-news"), guest = await import("@/server/guest-orders");

const branch = "00000000-0000-4000-8000-000000000101", slug = "pizzeria-roma", id = (n: number) => `00000000-0000-4000-8000-00000000${n}`;
const TODAY = localTime(new Date()).day, start = moment(TODAY, 12 * 60 + 10), MARGHERITA = id(3001), SIZE = id(4001);
const ANA = "00000000-0000-4000-8000-0000000a0001", IVO = "00000000-0000-4000-8000-0000000a0002";
let db: PGlite, empty: Blob, me: Record<string, string>, price: number;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`delete from orders; delete from bookings; delete from closed_days; delete from opening_hours where branch_id = '${branch}'; update order_rules set workflow = 'full' where branch_id = '${branch}';
    insert into opening_hours (branch_id, weekday, opens, closes) select '${branch}', d, '10:00', '23:00' from generate_series(0, 6) d;
    insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'ana@example.com', true), ('${IVO}', 'Ivo Test', 'ivo@example.com', true);
    insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001'), ('${IVO}', '061 555 002', '061555002')`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  jar.clear();
  vi.useFakeTimers({ toFake: ["Date"], now: start });
  db = await PGlite.create({ loadDataDir: empty });
  const store = globalThis as Record<string, unknown>;
  store.klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  delete store.klopaAuth; // it remembers the database of the test before
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username.replace("roma.", ""), r.id]));
  price = (await db.query<{ price: number }>("select price from dishes where id = $1", [MARGHERITA])).rows[0].price;
}, 30_000);

const refused = (key: TextKey) => new Refused(key), H = 60, at = (minutes: number, day = 0) => moment(dayPlus(TODAY, day), minutes), later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000);
const ana = { id: ANA, name: "Ana Test", phone: "061 555 001", phoneKey: "061555001" }, ivo = { id: IVO, name: "Ivo Test", phone: "061 555 002", phoneKey: "061555002" };
const line = (change: Partial<Line> = {}): Line => ({ dish: MARGHERITA, qty: 1, choices: { [SIZE]: [id(5001)] }, without: [], note: "", ...change });
const order = (change: Record<string, unknown> = {}, who = ana, lines = [line()]) => orders.orderOnline(who, input.onlineOrder.parse({ slug, once: crypto.randomUUID(), lines: JSON.stringify(lines), total: String(price), ...change }));
const board = async (who = "konobar") => (await shop.readBoard(me[who], branch))!, shown = async (o: string) => (await board()).orders.find((x) => x.id === o)!;
const accept = (o: string, minutes = 20) => shop.acceptOrder(me.konobar, { branch, id: o, minutes }), step = (o: string, status: "accepted" | "preparing" | "ready") => shop.stepOrder(me.konobar, { branch, id: o, status });
const simple = (timed = false) => db.exec(`update order_rules set workflow = 'simple', screens = '{}', timed = ${timed} where branch_id = '${branch}'`);
const finished = async (who = ana) => { await simple(); const o = await order({}, who); await accept(o); await step(o, "preparing"); return o; };
const pay = (o: string, who = "konobar") => shop.collectCash(me[who], { branch, id: o });
const unpay = (o: string, change = {}) => shop.uncollectCash(me.konobar, input.unpaid.parse({ branch, id: o, why: "mistake", ...change }));
const readCash = (day = "", who = "vlasnik") => cash.readCash(me[who], branch, day);
const closeDay = (counted = "20", day = TODAY, who = "vlasnik") => cash.closeCashDay(me[who], input.cashClose.parse({ branch, day, counted }));

describe("signing in with a code", () => {
  const EMAIL = "novi@example.com";
  test("a new customer: code, name and phone, sign out", async () => {
    expect(await getCustomer()).toBeNull();
    const code = (await account.askForCode(EMAIL))!;
    expect(code).toMatch(/^\d{6}$/);
    expect((await db.query<{ value: string }>("select value from verifications")).rows.some((r) => r.value.includes(code))).toBe(false); // only a fingerprint is saved
    await expect(account.signInWithCode({ email: EMAIL, code: code === "000000" ? "111111" : "000000" })).rejects.toEqual(refused("login.badCode"));
    const person = await account.signInWithCode({ email: EMAIL, code });
    expect(person.ready).toBe(false);
    expect(await getCustomer()).toMatchObject({ id: person.id, email: EMAIL, ready: false });
    await expect(account.saveFirstDetails(person.id, mine.firstDetails.parse({ name: "Novi Test", phone: "+387 61 555 001" }))).rejects.toEqual(refused("error.phoneTaken")); // the number of Ana, written in another way
    await account.saveFirstDetails(person.id, mine.firstDetails.parse({ name: "Novi Test", phone: "061 555 009", offers: "on" }));
    expect(await getCustomer()).toMatchObject({ ready: true, name: "Novi Test", phone: "061 555 009", offers: true });
    await expect(account.signInWithCode({ email: EMAIL, code })).rejects.toEqual(refused("login.badCode")); // a code works once
  });
  test("a code gets old and stops after too many wrong tries", async () => {
    const code = (await account.askForCode("ana@example.com"))!, wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) await expect(account.signInWithCode({ email: "ana@example.com", code: wrong })).rejects.toBeInstanceOf(Refused);
    await expect(account.signInWithCode({ email: "ana@example.com", code })).rejects.toBeInstanceOf(Refused);
    const next = (await account.askForCode("ivo@example.com"))!;
    later(11);
    await expect(account.signInWithCode({ email: "ivo@example.com", code: next })).rejects.toEqual(refused("login.badCode"));
  });
  test("accounts of shops and Admin cannot be opened with a code", async () => {
    await db.query("update users set email = 'admin@example.com' where id = $1", [me["klopa.admin"]]);
    await db.query("update users set email = 'vlasnik@example.com' where id = $1", [me.vlasnik]);
    await db.query("update users set disabled = true where id = $1", [IVO]);
    for (const email of ["admin@example.com", "vlasnik@example.com", "ivo@example.com"]) {
      await expect(account.askForCode(email)).rejects.toEqual(refused("login.staff"));
      await expect(account.signInWithCode({ email, code: "123456" })).rejects.toEqual(refused("login.staff"));
    }
    expect(mine.askCode.safeParse({ email: "roma.vlasnik@accounts.invalid" }).success).toBe(false);
  });
  test("nobody can ask for codes without end", async () => {
    for (let i = 0; i < 8; i++) await account.askForCode(EMAIL);
    await expect(account.askForCode(EMAIL)).rejects.toEqual(refused("error.tooMany"));
  });
  test("profile: another phone, picture and favourites", async () => {
    await account.saveMyDetails(ANA, mine.details.parse({ name: "Ana Nova", phone: "062 100 200" }));
    await expect(account.saveMyDetails(ANA, mine.details.parse({ name: "Ana Nova", phone: "061 555 002" }))).rejects.toEqual(refused("error.phoneTaken"));
    for (const photo of ["data:image/svg+xml;base64,PHN2Zz4=", "javascript:alert(1)", "data:image/jpeg;base64,PHN2Zz4=", 'data:image/jpeg;base64,/9j/"onerror=']) expect(mine.myPhoto.safeParse({ photo }).success).toBe(false);
    await account.setHeart(ANA, { slug, on: true });
    await account.setHeart(ANA, { slug, on: true });
    expect([...(await account.myFavourites(ANA))]).toEqual([branch]);
    expect((await account.myFavourites(IVO)).size).toBe(0);
    await account.setHeart(ANA, { slug, on: false });
    expect((await account.myFavourites(ANA)).size).toBe(0);
  });
});

describe("sending a pickup order", () => {
  test("arrives with name, phone, note and change", async () => {
    const o = await order({ note: "Zovite", change: "50" });
    expect(await shown(o)).toMatchObject({ channel: "pickup", status: "new", name: "Ana Test", phone: "061 555 001", table: "", note: "Zovite", changeFrom: 5000, scheduledAt: null, total: price, number: 1001 });
    expect(await orders.myOrder(ANA, o)).toMatchObject({ status: "new", changeFrom: 5000, shop: { slug } });
    expect((await readShopNews(me.konobar, branch))[0]).toMatchObject({ kind: "pickup", name: "Ana Test" });
  });
  test("the same tap twice makes one order", async () => {
    const once = crypto.randomUUID();
    expect(await order({ once })).toBe(await order({ once }));
    expect((await board()).orders).toHaveLength(1);
  });
  test("what is refused", async () => {
    await expect(order({ total: String(price - 1) })).rejects.toEqual(refused("cart.newTotal"));
    await expect(order({ change: String(Math.floor(price / 100) - 1) })).rejects.toEqual(refused("error.change"));
    await expect(order({ slug: "kod-nane" })).rejects.toEqual(refused("checkout.off"));
    await pauseService(me.vlasnik, { branch, service: "pickup", on: false });
    await expect(order()).rejects.toEqual(refused("table.paused"));
    await pauseService(me.vlasnik, { branch, service: "pickup", on: true });
    await shop.setAccepting(me.vlasnik, { branch, on: false });
    await expect(order()).rejects.toEqual(refused("table.paused"));
    await shop.setAccepting(me.vlasnik, { branch, on: true });
    for (let i = 0; i < 3; i++) await order();
    await expect(order()).rejects.toEqual(refused("checkout.waiting"));
  });
  test.each([["everywhere", null], ["in this shop", branch]])("a phone number that is blocked %s", async (_, where) => {
    await db.query("insert into phone_blocks (branch_id, phone_key, user_id) values ($1, '061555001', $2)", [where, me.vlasnik]);
    await expect(order()).rejects.toEqual(refused("checkout.blocked"));
    await order({}, ivo);
  });
  test("a chosen time has to be offered, and a closed shop takes only those", async () => {
    await order({ at: String(at(18 * H)) });
    for (const wrong of [at(18 * H + 10), at(12 * H + 30), at(9 * H, 1), at(23 * H), at(12 * H, 3)]) await expect(order({ at: String(wrong) })).rejects.toEqual(refused("error.slot"));
    vi.setSystemTime(at(8 * H));
    await expect(order()).rejects.toEqual(refused("table.closed"));
    const o = await order({ at: String(at(10 * H + 30)) });
    expect(await shown(o)).toMatchObject({ scheduledAt: at(10 * H + 30) });
  });
  test("a daily dish only on its days", async () => {
    const { weekday } = localTime(new Date());
    await db.query("update dishes set weekdays = $1, category_id = null, old_price = null where id = $2", [[weekday], MARGHERITA]);
    await order({ at: String(at(18 * H)) });
    await expect(order({ at: String(at(12 * H, 1)) })).rejects.toEqual(refused("error.slot"));
  });
  test("times: half hours, closed days left out, after midnight only until midnight", () => {
    const hours = Array.from({ length: 7 }, (_, weekday) => ({ weekday, opens: "18:00", closes: "02:00" }));
    const list = pickupTimes(hours, [dayPlus(TODAY, 1)], 20, at(22 * H));
    expect(list).toEqual([at(23 * H), at(23 * H + 30), ...Array.from({ length: 11 }, (_, n) => at(18 * H + 30 + n * 30, 2))]);
  });
});

describe("the customer follows the order", () => {
  test("all steps, notifications and only the own orders", async () => {
    const o = await order();
    await accept(o);
    await step(o, "accepted");
    await step(o, "preparing");
    const now = (await orders.myOrder(ANA, o))!;
    expect(now).toMatchObject({ status: "ready", workflow: "full" });
    expect([trackKey(now), stepIndex(now)]).toEqual(["ready", 3]);
    await step(o, "ready");
    expect(Object.keys((await orders.myOrder(ANA, o))!.steps)).toEqual(["new", "accepted", "preparing", "ready", "completed"]);
    const news = await readMyNews({ ...ana, email: "", ready: true, half: undefined, offers: false, news: false, photo: null, seenAt: new Date(0) });
    expect(news.map((n) => n.title).sort()).toEqual(["feed.done.pickup", "track.now.accepted", "track.now.ready"]);
    expect(await orders.myOrder(IVO, o)).toBeNull();
    expect(await orders.myOrders(IVO)).toEqual([]);
    await expect(orders.sameAgain(IVO, o)).rejects.toBeInstanceOf(Refused);
  });
  test("cancelling works until the shop answers", async () => {
    const o = await order(), other = await order();
    await expect(orders.cancelMyOrder(IVO, { id: o })).rejects.toBeInstanceOf(Refused);
    await orders.cancelMyOrder(ANA, { id: o });
    expect(await orders.myOrder(ANA, o)).toMatchObject({ status: "cancelled" });
    expect((await readShopNews(me.konobar, branch)).filter((n) => n.kind === "cancelled")).toHaveLength(1);
    await expect(accept(o)).rejects.toBeInstanceOf(Refused);
    await accept(other);
    await expect(orders.cancelMyOrder(ANA, { id: other })).rejects.toEqual(refused("track.tooLate"));
  });
  test("the same again leaves out what is missing", async () => {
    const other = (await db.query<{ id: string; price: number }>(`select id, price from dishes d where branch_id = $1 and available and weekdays is null and id <> $2 and not draft and groups = '{}' limit 1`, [branch, MARGHERITA])).rows[0];
    const o = await order({ total: String(price + other.price * 2) }, ana, [line({ note: "vruće" }), line({ dish: other.id, qty: 2, choices: {} })]);
    await shop.rejectOrder(me.konobar, input.orderReject.parse({ branch, id: o, reason: "missing", missing: [MARGHERITA] }));
    expect((await orders.myOrder(ANA, o))!.missing).toEqual([MARGHERITA]);
    expect(await orders.sameAgain(ANA, o)).toMatchObject({ slug, dropped: true, lines: [{ dish: other.id, qty: 2 }] });
  });
  test("an order at a table also belongs to a customer who is signed in", async () => {
    await guest.startVisit((await db.query<{ code: string }>("select code from shop_tables where branch_id = $1 limit 1", [branch])).rows[0].code);
    await guest.orderFromTable(input.guestOrder.parse({ slug, once: crypto.randomUUID(), lines: JSON.stringify([line()]), total: String(price) }), ana);
    expect(await orders.myOrders(ANA)).toMatchObject([{ channel: "tables", status: "new" }]);
  });
});

describe("the shop finishes pickup orders", () => {
  test("a chosen time is the time when the food has to be ready", async () => {
    const o = await order({ at: String(at(18 * H)) });
    await accept(o, 20);
    expect((await shown(o)).dueAt).toBe(at(18 * H));
  });
  test("finishing by time only when the shop switched it on", async () => {
    await simple();
    const o = await order();
    await accept(o, 20);
    later(60);
    expect((await shown(o)).status).toBe("preparing");
    await shop.saveTimed(me.vlasnik, { branch, on: true });
    expect(await shown(o)).toMatchObject({ status: "completed", byTimer: true, paidAt: null });
    await expect(shop.saveTimed(me.konobar, { branch, on: false })).rejects.toBeTruthy();
  });
  test("nobody came: only when the food was ready, or with short steps", async () => {
    const o = await order(), miss = () => shop.failOrder(me.konobar, input.orderFail.parse({ branch, id: o, reason: "absent", missing: [] }));
    await expect(miss()).rejects.toBeInstanceOf(Refused);
    await accept(o);
    await expect(miss()).rejects.toBeInstanceOf(Refused);
    await simple();
    await miss();
    expect(await orders.myOrder(ANA, o)).toMatchObject({ status: "noshow", issueType: "absent" });
    expect(await readMyNews({ ...ana, seenAt: new Date(0) } as never)).toContainEqual(expect.objectContaining({ title: "track.now.noshow", issue: "absent" }));
  });
  test("the shop accepted but could not do it: the customer sees why, and it is no sale and no missed order", async () => {
    const o = await order();
    await accept(o);
    await expect(shop.rejectOrder(me.konobar, input.orderReject.parse({ branch, id: o, reason: "busy", missing: [] }))).rejects.toEqual(refused("board.changed"));
    await shop.failOrder(me.konobar, input.orderFail.parse({ branch, id: o, reason: "other", reason_text: "Kvar na peći", missing: [] }));
    expect(await orders.myOrder(ANA, o)).toMatchObject({ status: "unfulfilled", reason: "other", reasonText: "Kvar na peći", issueType: null });
    expect(await readMyNews({ ...ana, seenAt: new Date(0) } as never)).toContainEqual(expect.objectContaining({ title: "track.now.unfulfilled", reasonText: "Kvar na peći", tone: "red" }));
    await expect(pay(o)).rejects.toBeInstanceOf(Refused);
    expect((await shop.readToday(me.vlasnik, branch))!.value).toBe(0);
    expect((await readCustomers(me["klopa.admin"])).list.find((c) => c.key === "061555001")).toMatchObject({ orders: 1, noshow: 0, spent: 0 });
  });
  test("an order that was not paid is closed with that outcome", async () => {
    await simple();
    const o = await order();
    await accept(o);
    await shop.failOrder(me.konobar, input.orderFail.parse({ branch, id: o, reason: "payment", missing: [] }));
    expect(await orders.myOrder(ANA, o)).toMatchObject({ status: "noshow", issueType: "payment" });
    expect((await readMyNews({ ...ana, seenAt: new Date(0) } as never)).map((n) => n.title)).toContain("track.now.unpaid");
  });
  test("three missed orders make a customer risky, and Admin sees what was spent", async () => {
    await simple();
    for (let i = 0; i < 3; i++) { const o = await order({}, ivo); await accept(o); await shop.failOrder(me.konobar, input.orderFail.parse({ branch, id: o, reason: "absent", missing: [] })); }
    await finished();
    const { list } = await readCustomers(me["klopa.admin"]);
    expect(list.find((c) => c.key === "061555002")).toMatchObject({ account: true, orders: 3, noshow: 3, risky: true, spent: 0 });
    expect(list.find((c) => c.key === "061555001")).toMatchObject({ account: true, orders: 1, spent: price, risky: false });
  });
  test("correcting a finished order", async () => {
    const fix = (o: string, result: string) => shop.fixOutcome(me.konobar, input.outcomeFix.parse({ branch, id: o, result, issue_type: "noAnswer", reason_text: "Ne javlja se" }));
    const a = await finished();
    await fix(a, "preparing");
    expect(await shown(a)).toMatchObject({ status: "preparing", issue: "" });
    await step(a, "preparing");
    await fix(a, "noshow");
    expect(await shown(a)).toMatchObject({ status: "noshow", issueType: "noAnswer", issue: "Ne javlja se" });
    const b = await finished(ivo);
    await pay(b);
    await expect(fix(b, "preparing")).rejects.toEqual(refused("cash.paidFirst"));
    await fix(b, "noshow");
    expect(await shown(b)).toMatchObject({ status: "completed", issueType: "noAnswer" }); // the money is there, so it stays completed
    expect((await shop.readToday(me.vlasnik, branch))!.value).toBe(price);
  });
  test("the staff enters a phone call", async () => {
    const call = (change: Record<string, unknown> = {}) => input.staffOrder.safeParse({ branch, type: "pickup", once: crypto.randomUUID(), lines: JSON.stringify([line()]), total: String(price), name: "Ana", phone: "061 555 001", ...change });
    expect([call({ name: "" }).success, call({ phone: "" }).success, call({ phone: "12" }).success]).toEqual([false, false, false]);
    await shop.orderByStaff(me.konobar, call().data!);
    const o = (await board()).orders[0];
    expect(o).toMatchObject({ channel: "pickup", source: "staff", phone: "061 555 001" });
    expect(o.status).not.toBe("new");
    expect(await orders.myOrders(ANA)).toEqual([]); // a phone number alone does not show the order in a profile
  });
  test("history: by phone, by kind, and other orders of the same person", async () => {
    await finished();
    await shop.orderByStaff(me.konobar, input.staffOrder.parse({ branch, type: "pickup", once: crypto.randomUUID(), lines: JSON.stringify([line()]), total: String(price), name: "Ana", phone: "+387 61 555 001" }));
    await finished(ivo);
    const find = (change: Record<string, string>) => shop.searchOrders(me.vlasnik, branch, input.orderSearch.parse(change), (change.q ?? "").toLowerCase());
    expect(await find({ q: "061 555 001" })).toMatchObject({ n: 2, orders: [{ same: 1, before: [{ total: price }] }, { same: 1 }] });
    expect((await find({ type: "tables" }))!.n).toBe(0);
    expect((await find({ type: "pickup", status: "completed" }))!.n).toBe(2);
  });
});

describe("cash", () => {
  test("money counts from the moment when the staff confirms it", async () => {
    const o = await finished();
    expect((await readCash()).chosen.total).toBe(0);
    expect((await readCash()).unpaid).toBe(price);
    await pay(o);
    await expect(pay(o)).rejects.toBeInstanceOf(Refused);
    expect(await readCash()).toMatchObject({ unpaid: 0, chosen: { n: 1, total: price } });
    await unpay(o);
    expect((await shown(o)).log.at(-1)).toMatchObject({ what: "unpaid", text: "mistake" });
    expect((await readCash()).chosen.n).toBe(0);
  });
  test("an unpaid order of yesterday stays on the board", async () => {
    const o = await finished();
    vi.setSystemTime(at(12 * H, 1));
    expect((await shown(o)).status).toBe("completed");
    await pay(o);
    expect((await readCash()).list.map((d) => d.n).slice(0, 2)).toEqual([1, 0]);
  });
  test("a closed day keeps its payments until it is opened again", async () => {
    const o = await finished();
    await pay(o);
    await closeDay("20,50");
    expect((await readCash()).chosen.closed).toMatchObject({ counted: 2050 });
    await expect(closeDay()).rejects.toEqual(refused("cash.already"));
    await expect(unpay(o)).rejects.toEqual(refused("mix.uncollectClosed"));
    await cash.openCashDay(me.vlasnik, { branch, day: TODAY });
    await unpay(o);
    await expect(closeDay("5", dayPlus(TODAY, 1))).rejects.toBeInstanceOf(NotAllowed);
    expect(input.unpaid.safeParse({ branch, id: o, why: "other", reason_text: "" }).success).toBe(false);
  });
  test("waiters collect, but only owners and managers close the day", async () => {
    const o = await finished();
    await pay(o, "konobar");
    await expect(closeDay("5", TODAY, "konobar")).rejects.toBeTruthy();
    await closeDay("5", TODAY, "menadzer");
    await expect(cash.openCashDay(me.konobar, { branch, day: TODAY })).rejects.toBeInstanceOf(NotAllowed);
    await expect(closeDay("5", dayPlus(TODAY, -1), "nane.vlasnik")).rejects.toBeTruthy();
    expect((await readCash("", "nane.vlasnik")).chosen).toMatchObject({ n: 0, closed: null });
  });
});

describe("who sees customers in the database", () => {
  type Q = "customers" | "favourites" | "orders" | "cash_days";
  const count = (who: string | null, table: Q) => (who ? asMember(who, (tx) => tx.selectFrom(table).select((e) => e.fn.countAll<string>().as("n")).executeTakeFirstOrThrow()) : asVisitor((tx) => tx.selectFrom(table).select((e) => e.fn.countAll<string>().as("n")).executeTakeFirstOrThrow())).then((r) => Number(r.n), () => "no");
  test("visitor, customer, waiter, owner of another shop and Admin", async () => {
    const o = await finished();
    await pay(o);
    await account.setHeart(ANA, { slug, on: true });
    await closeDay();
    const all = async (who: string | null) => [await count(who, "customers"), await count(who, "favourites"), await count(who, "orders"), await count(who, "cash_days")];
    expect(await all(null)).toEqual(["no", "no", "no", "no"]);
    expect(await all(ANA)).toEqual([0, "no", 0, 0]); // the server works for a customer, the customer has no rights
    expect(await all(me.konobar)).toEqual([0, "no", 1, 1]);
    expect(await all(me["nane.vlasnik"])).toEqual([0, "no", 0, 0]);
    expect(await all(me["klopa.admin"])).toEqual([2, "no", 1, 1]);
  });
  test("staff cannot change who ordered, the price or the money of another shop", async () => {
    const o = await finished(), change = (who: string, set: Record<string, unknown>) => asMember(who, (tx) => tx.updateTable("orders").set(set as never).where("id", "=", o).executeTakeFirst());
    for (const set of [{ customer_id: null }, { total: 1 }, { phone: "061 000 000" }, { change_from: 1 }]) await expect(change(me.vlasnik, set)).rejects.toBeTruthy();
    expect((await change(me["nane.vlasnik"], { paid_at: new Date() })).numUpdatedRows).toBe(BigInt(0));
    expect((await change(ANA, { status: "cancelled" })).numUpdatedRows).toBe(BigInt(0));
  });
});

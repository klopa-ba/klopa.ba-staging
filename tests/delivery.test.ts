import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect, sql } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import * as rules from "@/core/delivery";
import * as form from "@/core/delivery-input";
import { readFind } from "@/core/find";
import { localTime, moment } from "@/core/hours";
import * as input from "@/core/order-input";
import type { Line } from "@/core/orders";
import { stepIndex, trackKey } from "@/core/pickup";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Zones, addresses, orders that are delivered, and drivers, with the real server code. The day begins at 12:10, and the shops are open from 10 to 23. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => undefined, delete: () => undefined }) }));
const shop = await import("@/server/orders"), delivery = await import("@/server/delivery"), orders = await import("@/server/customer-orders"), cash = await import("@/server/cash"), { readMyNews } = await import("@/server/customer-news"), { readCustomers } = await import("@/server/customers");
const { NotAllowed, Refused } = await import("@/server/accounts"), { asMember, asVisitor } = await import("@/db"), { pauseService } = await import("@/server/bookings"), { searchShops } = await import("@/server/shops"), { shopFrames } = await import("@/server/shop-frame"), { getPublicShop } = await import("@/server/menu");

const ROMA = "00000000-0000-4000-8000-000000000101", HAN = "00000000-0000-4000-8000-000000000103", id = (n: number) => `00000000-0000-4000-8000-00000000${n}`, MARGHERITA = id(3001), SIZE = id(4001);
const TODAY = localTime(new Date()).day, start = moment(TODAY, 12 * 60 + 10), ANA = "00000000-0000-4000-8000-0000000a0001", IVO = "00000000-0000-4000-8000-0000000a0002";
const NEAR: rules.Point = [44.54, 18.675], MIDDLE: rules.Point = [44.5388, 18.6965], FAR: rules.Point = [44.45, 18.6]; // zone 1, zone 2, and nowhere
let db: PGlite, empty: Blob, me: Record<string, string>, price: number;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`delete from orders; delete from bookings; delete from closed_days; delete from opening_hours; update order_rules set workflow = 'full', screens = '{driver}' where branch_id = '${ROMA}';
    insert into opening_hours (branch_id, weekday, opens, closes) select b, d, '10:00', '23:00' from generate_series(0, 6) d, unnest(array['${ROMA}', '${HAN}']::uuid[]) b;
    insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'ana@example.com', true), ('${IVO}', 'Ivo Test', 'ivo@example.com', true);
    insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001'), ('${IVO}', '061 555 002', '061555002')`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: start });
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username.replace("roma.", ""), r.id]));
  price = (await db.query<{ price: number }>("select price from dishes where id = $1", [MARGHERITA])).rows[0].price;
}, 30_000);

const refused = (key: TextKey) => new Refused(key), ana = { id: ANA, name: "Ana Test", phone: "061 555 001", phoneKey: "061555001" };
const home = (who = ANA, change: Record<string, string> = {}, at = NEAR) => delivery.saveAddress(who, form.address.parse({ kind: "home", city: "tuzla", address: "Slatina 12", note: "Zvono Test", pin: JSON.stringify(at), ...change }));
const lines = (qty = 2): Line[] => [{ dish: MARGHERITA, qty, choices: { [SIZE]: [id(5001)] }, without: [], note: "" }];
const send = async (change: Record<string, unknown> = {}, qty = 2) => orders.orderOnline(ana, input.onlineOrder.parse({ slug: "pizzeria-roma", type: "delivery", once: crypto.randomUUID(), lines: JSON.stringify(lines(qty)), total: String(price * qty), fee: "200", address: (await delivery.myAddresses(ANA))[0]?.id ?? crypto.randomUUID(), ...change }));
const one = async (o: string) => (await shop.readBoard(me.konobar, ROMA))!.orders.find((x) => x.id === o)!;
const step = (o: string, status: "accepted" | "preparing" | "ready" | "delivering", who = me.konobar) => shop.stepOrder(who, { branch: ROMA, id: o, status });
/** A driver of Roma. The test data has only the one of Soni Han. */
const driver = async () => { await db.exec(`insert into users (id, name, email, email_verified, username) values ('${id(9901)}', 'Vozač Rome', 'v@accounts.invalid', true, 'roma.vozac'); insert into memberships (user_id, business_id, branch_id, role) select '${id(9901)}', business_id, id, 'driver' from branches where id = '${ROMA}'`); return id(9901); };
const ready = async () => { await home(); const o = await send(); await shop.acceptOrder(me.konobar, { branch: ROMA, id: o, minutes: 20 }); await step(o, "accepted"); await step(o, "preparing"); return o; };

describe("rules of the map", () => {
  const square: rules.Point[] = [[0, 0], [0, 1], [1, 1], [1, 0]];
  test("inside, outside and on the border", () => expect([[0.5, 0.5], [1.5, 0.5], [0, 0.5], [1, 1]].map((p) => rules.contains(square, p as rules.Point))).toEqual([true, false, true, true]));
  test("a border needs three points and may not cross itself", () => expect([square, square.slice(0, 2), [[0, 0], [1, 1], [1, 0], [0, 1]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [0, 0], [1, 1]]].map((r) => rules.isBorder(r as rules.Point[]))).toEqual([true, false, false, false, false]));
  test("the lower number wins, and nothing beyond the greatest distance", () => {
    const zone = (n: 1 | 2) => ({ ...rules.usualZone(n), free: n === 1 ? 2000 : null }), area: rules.Area = { shop: [44.5, 18.5], rings: { 1: [[44.49, 18.49], [44.51, 18.49], [44.51, 18.51], [44.49, 18.51]], 2: [[44.3, 18.3], [44.7, 18.3], [44.7, 18.7], [44.3, 18.7]] }, zones: [zone(1), zone(2), rules.usualZone(3)], radius: 10 };
    expect([[44.5, 18.5], [44.53, 18.5], [44.65, 18.5]].map((p) => rules.zoneAt(area, p as rules.Point)?.n ?? null)).toEqual([1, 2, null]);
    expect(rules.zoneAt({ ...area, shop: null }, [44.5, 18.5])).toBeNull();
    expect([rules.feeOf(zone(1), 1999), rules.feeOf(zone(1), 2000), rules.feeOf(zone(2), 90_000)]).toEqual([200, 0, 300]);
    expect(rules.openZones(area).map((z) => z.n)).toEqual([1, 2]);
    expect([rules.rideFrom(area, 20, null), rules.rideFrom(area, 20, [44.53, 18.5]), rules.rideFrom(area, 20, [44.65, 18.5])]).toMatchObject([{ zone: null, out: false, fee: 200, minutes: 30 }, { zone: 2, fee: 300, minutes: 35 }, { zone: null, out: true }]);
  });
  test("what a form may contain", () => {
    expect([form.pin.safeParse("[44.5,18.6]"), form.pin.safeParse("[10,18]"), form.pin.safeParse("x"), form.pin.safeParse("[44.5,18.6,1]")].map((x) => x.success)).toEqual([true, false, false, false]);
    const prices = (change = {}) => form.zonePrices.safeParse({ branch: ROMA, ...Object.fromEntries([1, 2, 3].flatMap((n) => [[`fee${n}`, "2,50"], [`min${n}`, "10"], [`mins${n}`, "10"], [`free${n}`, ""]])), ...change });
    expect(prices().data?.zones[0]).toEqual({ n: 1, fee: 250, min: 1000, minutes: 10, free: null });
    expect([{ fee1: "-1" }, { mins2: "121" }, { free3: "0" }, { min1: "" }].map((x) => prices(x).success)).toEqual([false, false, false, false]);
  });
});

describe("zones of a shop", () => {
  const ring = [[44.53, 18.66], [44.55, 18.66], [44.55, 18.69]], map = (version: number, change = {}) => form.zoneMap.parse({ branch: ROMA, version: String(version), shop: "[44.5388,18.6741]", rings: JSON.stringify({ 1: ring }), ...change });
  test("publishing replaces the map, and an older window cannot overwrite it", async () => {
    const before = await delivery.getArea(me.vlasnik, ROMA);
    await delivery.publishMap(me.vlasnik, map(before.version));
    expect(await delivery.getArea(me.vlasnik, ROMA)).toMatchObject({ rings: { 1: ring }, version: before.version + 1 });
    await expect(delivery.publishMap(me.vlasnik, map(before.version))).rejects.toEqual(refused("geo.changed"));
    await expect(delivery.publishMap(me.vlasnik, map(0))).rejects.toEqual(refused("geo.changed"));
    await expect(delivery.publishMap(me.vlasnik, map(before.version + 1, { rings: JSON.stringify({ 1: [[44, 18], [44.1, 18], [44.1, 18.1]] }) }))).rejects.toEqual(refused("zone.tooFarAway"));
    expect((await getPublicShop("pizzeria-roma", "bs"))!.area.rings).toEqual({ 1: ring });
  });
  test("prices, and who may change them", async () => {
    const prices = { branch: ROMA, zones: [1, 2, 3].map((n) => ({ n: n as 1, fee: 100, min: 500, minutes: 5, free: null })) };
    await delivery.saveZonePrices(me.menadzer, prices);
    expect((await delivery.getArea(me.vlasnik, ROMA)).zones[2]).toEqual({ n: 3, fee: 100, min: 500, minutes: 5, free: null, on: true });
    for (const who of [me.konobar, me.kuhinja, me["sonihan.vlasnik"], me["sonihan.vozac"]]) {
      await expect(delivery.saveZonePrices(who, prices)).rejects.toThrow();
      await expect(delivery.publishMap(who, map(1))).rejects.toThrow();
    }
  });
  const turn = (n: number, on: boolean, who = me.menadzer) => delivery.switchZone(who, form.zoneSwitch.parse({ branch: ROMA, n: String(n), on: String(on) }));
  test("a zone works only when it is switched on and drawn, and the prices of all zones stay", async () => {
    const zones = async () => (await delivery.getArea(me.vlasnik, ROMA)).zones, before = await zones(), seen = async () => (await getPublicShop("pizzeria-roma", "bs"))!.area;
    await home(); // zone 1
    await turn(1, false);
    expect(await zones()).toEqual(before.map((z) => ({ ...z, on: z.n !== 1 })));
    expect([rules.openZones(await seen()).map((z) => z.n).includes(1), "1" in rules.openRings(await seen())]).toEqual([false, false]);
    expect(rules.zoneAt(await seen(), NEAR)).toBeNull(); // the larger zone 2 around it does not take over
    await expect(send()).rejects.toEqual(refused("error.zone"));
    await turn(1, true);
    expect(await zones()).toEqual(before);
    expect(await send()).toBeTruthy();
    vi.setSystemTime(start + 1000); // the address that was saved last is in use
    await home(ANA, {}, MIDDLE); // zone 2
    await turn(2, false);
    await expect(send({ fee: "300" })).rejects.toEqual(refused("error.zone"));
  });
  test("without a map, or without a border, switching on is not enough", async () => {
    await home();
    await delivery.publishMap(me.vlasnik, map((await delivery.getArea(me.vlasnik, ROMA)).version)); // only zone 1 is drawn
    for (const n of [1, 2, 3]) await turn(n, true);
    expect(rules.openZones((await getPublicShop("pizzeria-roma", "bs"))!.area).map((z) => z.n)).toEqual([1]);
    await turn(1, false);
    await expect(send()).rejects.toEqual(refused("checkout.noDelivery"));
    expect((await searchShops(readFind({ town: "all" }))).shops.find((s) => s.id === ROMA)).toMatchObject({ ride: null });
    await turn(1, true);
    await db.exec(`delete from delivery_maps where branch_id = '${ROMA}'`);
    await expect(send()).rejects.toEqual(refused("checkout.noDelivery"));
  });
  test("saving prices does not switch a zone on, and only owners and managers switch", async () => {
    await turn(3, false);
    await delivery.saveZonePrices(me.vlasnik, { branch: ROMA, zones: [1, 2, 3].map((n) => ({ n: n as 1, fee: 100, min: 500, minutes: 5, free: null })) });
    expect((await delivery.getArea(me.vlasnik, ROMA)).zones.map((z) => z.on)).toEqual([true, true, false]);
    await db.exec(`delete from delivery_zones where branch_id = '${ROMA}'`);
    expect((await delivery.getArea(me.vlasnik, ROMA)).priced).toEqual([]);
    await turn(2, false);
    expect(await delivery.getArea(me.vlasnik, ROMA)).toMatchObject({ priced: [2], zones: [{ on: true }, { ...rules.usualZone(2), on: false }, { on: true }] });
    for (const who of [me.konobar, me.kuhinja, me["sonihan.vlasnik"], await driver()]) await expect(turn(1, false, who)).rejects.toThrow();
    expect(form.zoneSwitch.safeParse({ branch: ROMA, n: "4", on: "true" }).success).toBe(false);
  });
  test("a visitor sees only the zones of active shops", async () => {
    const seen = () => asVisitor(async (tx) => (await tx.selectFrom("delivery_maps").select("branch_id").execute()).map((x) => x.branch_id).sort());
    expect(await seen()).toEqual([ROMA, HAN].sort());
    await db.exec(`delete from branch_services where branch_id = '${HAN}' and service = 'delivery'`);
    expect(await seen()).toEqual([ROMA]);
    await expect(asVisitor((tx) => tx.updateTable("delivery_zones").set({ fee: 0 }).execute())).rejects.toThrow(/permission denied/);
  });
});

describe("addresses", () => {
  test("the last one that was chosen or saved is in use", async () => {
    await home();
    vi.setSystemTime(start + 500);
    await home(ANA, { kind: "other", label: "Kod mame", address: "Druga 5" });
    const [mum, own] = await delivery.myAddresses(ANA);
    expect([mum, own]).toMatchObject([{ label: "Kod mame", town: "Tuzla" }, { kind: "home", label: "", address: "Slatina 12", at: NEAR }]);
    vi.setSystemTime(start + 1000);
    await delivery.chooseAddress(ANA, { id: own.id });
    expect((await delivery.myAddresses(ANA))[0].id).toBe(own.id);
    await delivery.deleteAddress(ANA, { id: own.id });
    expect((await delivery.myAddresses(ANA)).map((a) => a.id)).toEqual([mum.id]);
  });
  test("nobody reaches the address of somebody else", async () => {
    await home();
    const [a] = await delivery.myAddresses(ANA);
    expect(await delivery.myAddresses(IVO)).toEqual([]);
    await expect(delivery.chooseAddress(IVO, { id: a.id })).rejects.toEqual(refused("addr.gone"));
    await expect(home(IVO, { id: a.id })).rejects.toEqual(refused("addr.gone"));
    await delivery.deleteAddress(IVO, { id: a.id });
    expect(await delivery.myAddresses(ANA)).toHaveLength(1);
    await expect(asVisitor((tx) => tx.selectFrom("customer_addresses").select("id").execute())).rejects.toThrow(/permission denied/);
    // The shop sees nothing, and Admin only the town.
    expect(await asMember(me.vlasnik, (tx) => tx.selectFrom("customer_addresses").select("city_id").execute())).toEqual([]);
    expect(await asMember(me["klopa.admin"], (tx) => tx.selectFrom("customer_addresses").select("city_id").execute())).toEqual([{ city_id: "tuzla" }]);
    await expect(asMember(me["klopa.admin"], (tx) => tx.selectFrom("customer_addresses").select("address").execute())).rejects.toThrow(/permission denied/);
    expect((await readCustomers(me["klopa.admin"])).list.find((c) => c.phone === "061 555 001")).toMatchObject({ town: "Tuzla" });
  });
  test("limits", async () => {
    await expect(home(ANA, { city: "atlantis" })).rejects.toEqual(refused("error.choose"));
    for (let i = 0; i < rules.MOST_ADDRESSES; i++) await home();
    await expect(home()).rejects.toEqual(refused("addr.tooMany"));
  });
});

describe("ordering", () => {
  test("arrives with address, zone and fee", async () => {
    await home();
    const o = await send({ change: "100" });
    expect(await one(o)).toMatchObject({ channel: "delivery", status: "new", address: "Slatina 12", addressNote: "Zvono Test", at: NEAR, zone: 1, zoneMinutes: 10, fee: 200, total: price * 2 + 200, changeFrom: 10_000 });
    expect(await orders.myOrder(ANA, o)).toMatchObject({ address: "Slatina 12", fee: 200, zone: 1 });
    // The order keeps its own copy.
    await delivery.deleteAddress(ANA, { id: (await delivery.myAddresses(ANA))[0].id });
    expect(await one(o)).toMatchObject({ address: "Slatina 12" });
  });
  test("what is refused", async () => {
    await expect(send()).rejects.toEqual(refused("error.noAddress"));
    await home();
    await expect(send({ fee: "0" })).rejects.toEqual(refused("cart.newTotal"));
    await expect(send({}, 1)).rejects.toEqual(refused("error.minimum"));
    await expect(send({ change: String(price * 2 / 100) })).rejects.toEqual(refused("error.change")); // enough for the food, but not for the delivery
    expect(input.onlineOrder.safeParse({ slug: "pizzeria-roma", type: "delivery", once: crypto.randomUUID(), lines: JSON.stringify(lines()), total: "100" }).success).toBe(false);
    await home(IVO);
    await expect(send({ address: (await delivery.myAddresses(IVO))[0].id })).rejects.toEqual(refused("error.noAddress"));
    await pauseService(me.vlasnik, { branch: ROMA, service: "delivery", on: false });
    await expect(send()).rejects.toEqual(refused("table.paused"));
    await pauseService(me.vlasnik, { branch: ROMA, service: "delivery", on: true });
    await db.exec("update delivery_maps set rings = '{}'");
    await expect(send()).rejects.toEqual(refused("checkout.noDelivery"));
    await db.exec("delete from branch_services where service = 'delivery'");
    await expect(send()).rejects.toEqual(refused("checkout.noDelivery"));
  });
  test("outside every zone, and in another town", async () => {
    await home(ANA, {}, FAR);
    await expect(send()).rejects.toEqual(refused("error.zone"));
    await db.exec("delete from customer_addresses");
    await home(ANA, { city: "mostar" });
    await expect(send()).rejects.toEqual(refused("error.noAddress"));
  });
  test("free above the amount of the zone", async () => {
    await home();
    const qty = Math.ceil(3000 / price);
    expect(await one(await send({ fee: "0" }, qty))).toMatchObject({ fee: 0, total: price * qty });
  });
  test("a later time leaves room for the preparation and the drive", async () => {
    await home();
    const at = moment(TODAY, 18 * 60), o = await send({ at: String(at) });
    await shop.acceptOrder(me.konobar, { branch: ROMA, id: o, minutes: 20 });
    expect(await one(o)).toMatchObject({ scheduledAt: at, dueAt: at - 10 * 60_000 });
    await expect(send({ at: String(moment(TODAY, 12 * 60 + 30)) })).rejects.toEqual(refused("error.slot"));
  });
  test("what the cart hears about the shop", async () => {
    await home();
    vi.setSystemTime(start + 500);
    await home(ANA, { kind: "work" }, FAR);
    const now = await orders.orderingNow((await getPublicShop("pizzeria-roma", "bs"))!, { ...ana, ready: true } as never);
    expect(now).toMatchObject({ ways: ["delivery", "pickup"], stopped: { delivery: null }, addresses: [{ kind: "work", zone: null }, { kind: "home", zone: { n: 1 } }] });
  });
});

describe("the way to the door", () => {
  test("all steps with a driver, who sees only deliveries that wait for a driver", async () => {
    const vozac = await driver();
    await home();
    const o = await send();
    expect((await shop.readDeliveries(vozac, ROMA))!.orders).toEqual([]);
    expect(await shop.readBoard(vozac, ROMA)).toBeNull();
    await expect(shop.acceptOrder(vozac, { branch: ROMA, id: o, minutes: 20 })).rejects.toBeInstanceOf(NotAllowed);
    await shop.acceptOrder(me.konobar, { branch: ROMA, id: o, minutes: 20 });
    await step(o, "accepted");
    await expect(step(o, "preparing", vozac)).rejects.toEqual(refused("board.changed")); // not visible to the driver yet
    await step(o, "preparing");
    expect((await shop.readDeliveries(vozac, ROMA))!.orders).toMatchObject([{ id: o, address: "Slatina 12", phone: "061 555 001", items: [], log: [] }]);
    await shop.assignDriver(vozac, { branch: ROMA, id: o, driver: "Vozač Rome" });
    await step(o, "ready", vozac);
    expect(await one(o)).toMatchObject({ status: "delivering", driver: "Vozač Rome" });
    await step(o, "delivering", vozac);
    await shop.collectCash(vozac, { branch: ROMA, id: o });
    expect(await one(o)).toMatchObject({ status: "completed", paidAt: Date.now() });
    expect((await one(o)).log.map((l) => l.what)).toEqual(["status", "status", "status", "status", "driver", "status", "status", "paid"]);
    expect((await readMyNews({ ...ana, seenAt: new Date(0) } as never)).map((n) => n.title)).toEqual(expect.arrayContaining(["track.now.delivering", "feed.done.delivery"]));
    expect((await readMyNews({ ...ana, seenAt: new Date(0) } as never)).some((n) => n.title === "track.now.ready")).toBe(false);
  });
  test("a driver cannot go around the rules in the database", async () => {
    const vozac = await driver(), o = await ready(), as = <T>(run: Parameters<typeof asMember<T>>[1]) => asMember(vozac, run);
    await expect(as((tx) => tx.updateTable("orders").set({ total: 0 }).where("id", "=", o).execute())).rejects.toThrow(/permission denied/);
    await expect(as((tx) => tx.updateTable("orders").set({ status: "rejected" }).where("id", "=", o).execute())).rejects.toThrow();
    expect(await as((tx) => tx.selectFrom("order_items").select("order_id").execute())).toEqual([]);
    expect(await as((tx) => tx.selectFrom("bookings").select("id").execute())).toEqual([]);
    expect((await as((tx) => tx.updateTable("orders").set({ driver: "X" }).where("channel", "=", "tables").executeTakeFirst())).numUpdatedRows).toBe(BigInt(0));
    // The driver of another shop sees nothing here.
    expect(await shop.readDeliveries(me["sonihan.vozac"], ROMA)).toBeNull();
    await expect(step(o, "ready", me["sonihan.vozac"])).rejects.toBeInstanceOf(NotAllowed);
    await expect(as((tx) => sql`update branches set accepting = false where id = ${ROMA}`.execute(tx).then((r) => { if (!r.numAffectedRows) throw new Error("nothing"); }))).rejects.toThrow();
  });
  test("a failed delivery waits until somebody tries again", async () => {
    const o = await ready();
    await expect(shop.failDelivery(me.konobar, { branch: ROMA, id: o, failed: "Ne otvara" })).rejects.toEqual(refused("board.changed"));
    await step(o, "ready");
    await shop.failDelivery(me.konobar, { branch: ROMA, id: o, failed: "Ne otvara" });
    await expect(step(o, "delivering")).rejects.toEqual(refused("board.changed"));
    await shop.retryDelivery(me.konobar, { branch: ROMA, id: o });
    expect(await one(o)).toMatchObject({ failed: "", status: "delivering" });
    await shop.failDelivery(me.konobar, { branch: ROMA, id: o, failed: "Opet ne otvara" });
    expect(await orders.myOrder(ANA, o)).toMatchObject({ status: "delivering", failedRide: true }); // the customer knows, but does not read the note
    expect(JSON.stringify(await orders.myOrder(ANA, o))).not.toContain("Opet ne otvara");
    await shop.failOrder(me.konobar, input.orderFail.parse({ branch: ROMA, id: o, reason: "noAnswer", missing: [] }));
    expect(await one(o)).toMatchObject({ status: "noshow", failed: "Opet ne otvara", issueType: "noAnswer", issue: "Opet ne otvara" });
    expect(await readMyNews({ ...ana, seenAt: new Date(0) } as never)).toContainEqual(expect.objectContaining({ title: "track.now.undelivered", issue: "noAnswer" }));
  });
  test("a delivery that fails because of the shop does not count against the customer", async () => {
    const vozac = await driver(), o = await ready(), fail = (who: string, reason: string) => shop.failOrder(who, input.orderFail.parse({ branch: ROMA, id: o, reason, missing: [] }));
    await expect(fail(me.konobar, "noAnswer")).rejects.toEqual(refused("error.reason")); // still in the shop
    await step(o, "ready");
    await expect(shop.rejectOrder(me.konobar, input.orderReject.parse({ branch: ROMA, id: o, reason: "zone", missing: [] }))).rejects.toEqual(refused("board.changed"));
    await expect(fail(vozac, "delivery")).rejects.toBeInstanceOf(NotAllowed);
    await fail(me.konobar, "delivery");
    expect(await orders.myOrder(ANA, o)).toMatchObject({ status: "unfulfilled", reason: "delivery", failedRide: false });
    expect((await readMyNews({ ...ana, seenAt: new Date(0) } as never)).map((n) => n.title)).toContain("track.now.undelivered");
    expect((await cash.readCash(me.vlasnik, ROMA, "")).chosen).toMatchObject({ n: 0, total: 0 });
    expect((await readCustomers(me["klopa.admin"])).list.find((c) => c.key === "061555001")).toMatchObject({ noshow: 0, spent: 0 });
  });
  test("only a delivery can be outside the zones", async () => {
    await home();
    const o = await send(), p = await send({ type: "pickup", fee: "0" });
    await expect(shop.rejectOrder(me.konobar, input.orderReject.parse({ branch: ROMA, id: p, reason: "zone", missing: [] }))).rejects.toEqual(refused("error.reason"));
    await shop.rejectOrder(me.konobar, input.orderReject.parse({ branch: ROMA, id: o, reason: "zone", missing: [] }));
    expect(await orders.myOrder(ANA, o)).toMatchObject({ status: "rejected", reason: "zone" });
  });
  test("the money of the day counts the fee separately", async () => {
    const o = await ready();
    await step(o, "ready");
    await step(o, "delivering");
    await shop.collectCash(me.konobar, { branch: ROMA, id: o });
    expect((await cash.readCash(me.vlasnik, ROMA, "")).chosen).toMatchObject({ n: 1, rides: 1, fees: 200, total: price * 2 + 200 });
  });
  test("the driver's screen needs all steps", async () => {
    await expect(shop.setWorkflow(me.vlasnik, { branch: ROMA, workflow: "simple" })).rejects.toEqual(refused("flow.kitchen"));
    await shop.saveScreens(me.vlasnik, { branch: ROMA, screens: [] });
    await shop.setWorkflow(me.vlasnik, { branch: ROMA, workflow: "simple" });
    await shop.saveScreens(me.vlasnik, { branch: ROMA, screens: ["driver"] });
    expect((await shop.getOrderRules(me.vlasnik, ROMA)).workflow).toBe("full");
    const [frame] = await shopFrames(me["sonihan.vozac"], [{ id: HAN, slug: "soni-han", name: "Soni Han", status: "active", services: ["menu", "pickup", "delivery"], role: "driver" }]);
    expect(frame).toMatchObject({ drives: true, orders: false, sells: false, cash: false, screens: ["driver"], news: null });
  });
  test("what the customer sees", () => {
    const o = (status: string, workflow = "full") => ({ status, workflow, channel: "delivery" });
    expect(["new", "accepted", "preparing", "ready", "delivering", "completed"].map((s) => [stepIndex(o(s)), trackKey(o(s))])).toEqual([[0, "new"], [1, "accepted"], [2, "preparing"], [2, "readyDelivery"], [3, "delivering"], [4, "completed"]]);
    expect(trackKey(o("preparing", "simple"))).toBe("inprogress");
  });
});

describe("an order by phone", () => {
  const phone = (change: Record<string, unknown> = {}, qty = 1) => shop.orderByStaff(me.konobar, input.staffOrder.parse({ branch: ROMA, once: crypto.randomUUID(), type: "delivery", name: "Gost", phone: "061 555 009", street: "Turalibegova 3", pin: JSON.stringify(MIDDLE), fee: "300", lines: JSON.stringify(lines(qty)), total: String(price * qty), ...change }));
  test("the staff may deliver below the minimum, but not outside the zones", async () => {
    await phone();
    expect((await shop.readBoard(me.konobar, ROMA))!.orders).toMatchObject([{ source: "staff", status: "accepted", zone: 2, fee: 300, address: "Turalibegova 3", total: price + 300 }]);
    await expect(phone({ fee: "0" })).rejects.toEqual(refused("cart.newTotal"));
    await expect(phone({ pin: JSON.stringify(FAR) })).rejects.toEqual(refused("error.zone"));
    expect(() => input.staffOrder.parse({ branch: ROMA, once: crypto.randomUUID(), type: "delivery", name: "Gost", phone: "061 555 009", street: "Turalibegova 3", lines: JSON.stringify(lines()), total: "1" })).toThrow();
  });
});

describe("searching on the home page", () => {
  const find = async (params: Record<string, string>, at?: rules.Point) => (await searchShops(readFind({ town: "all", ...params }), at ? [{ city: "tuzla", at }] : [])).shops;
  test("free delivery, time and distance", async () => {
    const roma = async (at?: rules.Point) => (await find({}, at)).find((s) => s.id === ROMA)!;
    expect(await roma()).toMatchObject({ ride: { zone: null, out: false, fee: 200, min: 1000, free: 3000 }, km: null });
    expect(await roma(MIDDLE)).toMatchObject({ ride: { zone: 2, fee: 300, free: 4000 } });
    expect(await roma(FAR)).toMatchObject({ ride: { out: true } });
    expect((await find({ free: "on" })).map((s) => s.id)).toEqual(expect.arrayContaining([ROMA, HAN]));
    expect(await find({ free: "on" }, FAR)).toEqual([]);
    expect((await find({ dist: "1" }, NEAR)).map((s) => s.id)).toContain(ROMA);
    expect(await find({ dist: "1" }, FAR)).toEqual([]);
    expect((await find({ dist: "1" })).length).toBeGreaterThan(2); // without an address the distance does not count
    expect((await find({ time: "60" })).every((s) => s.ride!.minutes <= 60)).toBe(true);
    await db.exec("update platform_settings set filters_off = array['free']");
    expect((await searchShops(readFind({ free: "on" }))).find.free).toBe(false);
  });
});

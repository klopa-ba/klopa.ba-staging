import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import * as form from "@/core/code-input";
import * as rules from "@/core/codes";
import * as delivery from "@/core/delivery-input";
import { readFind } from "@/core/find";
import { dayPlus, localTime, moment } from "@/core/hours";
import * as input from "@/core/order-input";
import type { Line } from "@/core/orders";
import type { TextKey } from "@/i18n/texts";
import { dealRules, dealText } from "@/ui/promo-text";
import { migrate, seed } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Promo codes with the real server code. The day begins at 12:10, and Roma is open from 10 to 23. */
const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined), set: (name: string, value: string) => jar.set(name, value), delete: (name: string) => jar.delete(name) }) }));
const codes = await import("@/server/codes"), orders = await import("@/server/customer-orders"), guest = await import("@/server/guest-orders"), shop = await import("@/server/orders"), zones = await import("@/server/delivery"), { searchShops } = await import("@/server/shops"), { shopFrames } = await import("@/server/shop-frame"), { readUse } = await import("@/server/billing");
const { NotAllowed, Refused } = await import("@/server/accounts");

const ROMA = "00000000-0000-4000-8000-000000000101", id = (n: number) => `00000000-0000-4000-8000-00000000${n}`, MARGHERITA = id(3001), SIZE = id(4001);
const ANA = "00000000-0000-4000-8000-0000000a0001", IVO = "00000000-0000-4000-8000-0000000a0002", TODAY = localTime(new Date()).day, start = moment(TODAY, 12 * 60 + 10);
let db: PGlite, empty: Blob, me: Record<string, string>, price: number, table: string;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`delete from orders; delete from closed_days; delete from opening_hours; delete from promo_codes; update order_rules set order_pause = 0;
    insert into opening_hours (branch_id, weekday, opens, closes) select '${ROMA}', d, '10:00', '23:00' from generate_series(0, 6) d;
    insert into subscription_lines (branch_id, service, price, from_day) values ('${ROMA}', 'campaigns', 1200, '${dayPlus(TODAY, -1)}');
    insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'ana@example.com', true), ('${IVO}', 'Ivo Test', 'ivo@example.com', true);
    insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001'), ('${IVO}', '061 555 002', '061555002')`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  jar.clear();
  vi.useFakeTimers({ toFake: ["Date"], now: start });
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username.replace("roma.", ""), r.id]));
  price = (await db.query<{ price: number }>("select price from dishes where id = $1", [MARGHERITA])).rows[0].price;
  table = (await db.query<{ code: string }>("select code from shop_tables where branch_id = $1 and id = 't1'", [ROMA])).rows[0].code;
}, 30_000);

const refused = (key: TextKey) => new Refused(key), ana = { id: ANA, name: "Ana Test", phone: "061 555 001", phoneKey: "061555001" }, ivo = { id: IVO, name: "Ivo Test", phone: "061 555 002", phoneKey: "061555002" };
const typed = (change: Record<string, string> = {}) => ({ branch: ROMA, id: "", promo: "TEST10", codeKind: "percent", value: "10", most: "", min: "", place: "both", lastDay: "", limit: "", shown: "on", active: "on", ...change });
const add = (change: Record<string, string> = {}, who = "vlasnik") => codes.saveCode(me[who], form.promoCode.parse(typed(change)));
const lines = (qty: number): Line[] => [{ dish: MARGHERITA, qty, choices: { [SIZE]: [id(5001)] }, without: [], note: "" }];
const online = (change: Record<string, unknown> = {}, who = ana, qty = 2) => orders.orderOnline(who, input.onlineOrder.parse({ slug: "pizzeria-roma", type: "pickup", once: crypto.randomUUID(), lines: JSON.stringify(lines(qty)), total: String(price * qty), ...change }));
const atTable = async (change: Record<string, unknown> = {}) => guest.orderFromTable(input.guestOrder.parse({ slug: "pizzeria-roma", once: crypto.randomUUID(), lines: JSON.stringify(lines(2)), total: String(price * 2), ...change }));
const byStaff = (change: Record<string, unknown> = {}) => shop.orderByStaff(me.konobar, input.staffOrder.parse({ branch: ROMA, once: crypto.randomUUID(), lines: JSON.stringify(lines(2)), type: "pickup", name: "Mirza", phone: "061 555 009", total: String(price * 2), ...change }));
const saved = async () => (await db.query<{ total: number; code: string; code_cut: number; fee: number }>("select total, code, code_cut, fee from orders order by number desc limit 1")).rows[0];
const tenth = () => String(Math.round((price * 2) / 10)), page = async () => (await codes.readPromotions(me.vlasnik, ROMA)).codes;

describe("rules", () => {
  const deal: rules.Deal = { code: "X10", kind: "percent", value: 1000, min: 1500, most: 500, place: "online", until: null, once: false, loyal: false };
  test("the discount", () => {
    expect([2000, 5000, 9000].map((n) => rules.cutOf(deal, n))).toEqual([200, 500, 500]);
    expect([rules.cutOf({ kind: "amount", value: 500, most: null }, 300), rules.cutOf({ kind: "delivery", value: 0, most: null }, 300), rules.cutOf(null, 300)]).toEqual([300, 0, 0]);
  });
  test("where it works", () => {
    expect([rules.dealProblem(deal, 1500, "pickup"), rules.dealProblem(deal, 1499, "delivery"), rules.dealProblem(deal, 1500, "tables")]).toEqual([null, "promo.tooSmall", "promo.onlyOnline"]);
    expect([rules.dealProblem({ ...deal, place: "venue" }, 1500, "pickup"), rules.dealProblem({ ...deal, kind: "delivery" }, 1500, "pickup")]).toEqual(["promo.onlyVenue", "promo.onlyDelivery"]);
  });
  test("the status, with the last day included", () => {
    const c = { active: true, until: TODAY, limit: 2, uses: 1 };
    expect([c, { ...c, active: false }, { ...c, until: dayPlus(TODAY, -1) }, { ...c, uses: 2 }].map((x) => rules.codeStatus(x, TODAY))).toEqual(["on", "off", "ended", "used"]);
  });
  test("how it is written", () => {
    expect([dealText("bs", deal), dealText("en", { kind: "percent", value: 1250 }), dealText("bs", { kind: "amount", value: 500 })]).toEqual(["10 % popusta", "12,5% off", "5,00 KM popusta"]);
    expect(dealRules("bs", { ...deal, until: "2027-01-05", once: true })).toBe("od 15,00 KM, najviše 5,00 KM, do 5.1.2027., jednom po kupcu");
  });
  test("the form", () => {
    const wrong = (change: object) => form.promoCode.safeParse({ ...typed(), ...change }).error?.issues[0].path[0];
    expect(form.promoCode.parse(typed({ promo: " vikend10 ", most: "5", min: "15", limit: "3" }))).toMatchObject({ code: "VIKEND10", values: { value: 1000, most: 500, min_order: 1500, uses_limit: 3, until: null, once: false } });
    expect(form.promoCode.parse(typed({ codeKind: "delivery", value: "7", place: "venue" })).values).toMatchObject({ value: 0, place: "online" });
    expect([{ promo: "AB" }, { promo: "A B C" }, { value: "0" }, { value: "101" }, { limit: "0" }, { most: "0" }, { codeKind: "amount", value: "5", min: "4,99" }, { lastDay: "x" }].map(wrong)).toEqual(["promo", "promo", "value", "value", "value", "value", "min", "lastDay"]);
  });
});

describe("orders with a code", () => {
  test("pickup: the total is lower, and the shop and the customer see why", async () => {
    await add();
    const o = await online({ code: "test10", cut: tenth() });
    expect(await saved()).toMatchObject({ code: "TEST10", code_cut: Number(tenth()), total: price * 2 - Number(tenth()) });
    expect(await orders.myOrder(ANA, o)).toMatchObject({ code: "TEST10", codeCut: Number(tenth()) });
    expect((await shop.readBoard(me.konobar, ROMA))!.orders[0]).toMatchObject({ code: "TEST10", codeCut: Number(tenth()) });
    expect(await page()).toMatchObject([{ uses: 1, given: Number(tenth()), status: "on" }]);
    expect((await shop.searchOrders(me.vlasnik, ROMA, input.orderSearch.parse({ q: "test10" }), "test10"))!.n).toBe(1);
    expect((await readUse(me["klopa.admin"], ROMA, TODAY.slice(0, 7))).find((u) => u.service === "campaigns")!.n).toBe(1);
  });
  test("a wrong discount, an unknown code and a discount without a code are refused", async () => {
    await add();
    await expect(online({ code: "TEST10", cut: "999" })).rejects.toEqual(refused("cart.newTotal"));
    await expect(online({ code: "NEMA10", cut: tenth() })).rejects.toEqual(refused("promo.bad"));
    await expect(online({ cut: tenth() })).rejects.toEqual(refused("cart.newTotal"));
    expect(await saved()).toBeUndefined();
  });
  test("place, smallest order, last day and switched off", async () => {
    await add({ promo: "STO10", place: "venue" }); await add({ promo: "VELIKA", min: "500" }); await add({ promo: "STARI", lastDay: TODAY }); await add({ promo: "UGASEN", active: "" });
    await expect(online({ code: "STO10", cut: tenth() })).rejects.toEqual(refused("promo.onlyVenue"));
    await expect(online({ code: "VELIKA", cut: tenth() })).rejects.toEqual(refused("promo.small"));
    await expect(online({ code: "UGASEN", cut: tenth() })).rejects.toEqual(refused("promo.bad"));
    await online({ code: "STARI", cut: tenth() });
    await db.exec(`update promo_codes set until = '${dayPlus(TODAY, -1)}' where code = 'STARI'`);
    await expect(online({ code: "STARI", cut: tenth() })).rejects.toEqual(refused("promo.bad"));
  });
  test("once per customer: also by phone, and a refused order gives it back", async () => {
    await add({ once: "on" });
    const first = await online({ code: "TEST10", cut: tenth() });
    await expect(online({ code: "TEST10", cut: tenth() })).rejects.toEqual(refused("promo.once"));
    await expect(codes.checkCode({ slug: "pizzeria-roma", code: "TEST10" }, { customer: ANA })).rejects.toEqual(refused("promo.once"));
    await expect(byStaff({ phone: "061/555-001", code: "TEST10", cut: tenth() })).rejects.toEqual(refused("promo.once"));
    await online({ code: "TEST10", cut: tenth() }, ivo);
    await orders.cancelMyOrder(ANA, { id: first });
    await online({ code: "TEST10", cut: tenth() });
  });
  test("a limit holds, also when two people order at the same time", async () => {
    await add({ limit: "1" });
    const both = await Promise.allSettled([online({ code: "TEST10", cut: tenth() }), online({ code: "TEST10", cut: tenth() }, ivo)]);
    expect(both.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await page()).toMatchObject([{ uses: 1, status: "used" }]);
    expect((await codes.readOffers(ROMA)).codes).toEqual([]);
  });
  test("free delivery, with the minimum of the zone and the banknote", async () => {
    await add({ promo: "VOZIMO", codeKind: "delivery" });
    await zones.saveAddress(ANA, delivery.address.parse({ kind: "home", city: "tuzla", address: "Slatina 12", note: "", pin: JSON.stringify([44.54, 18.675]) }));
    const address = (await zones.myAddresses(ANA))[0].id, total = String(price * 2);
    await expect(online({ type: "delivery", address, fee: "200", code: "VOZIMO", cut: "0" })).rejects.toEqual(refused("cart.newTotal"));
    await expect(online({ code: "VOZIMO", cut: "0" })).rejects.toEqual(refused("promo.onlyDelivery"));
    await online({ type: "delivery", address, fee: "0", code: "VOZIMO", cut: "0", change: (Number(total) / 100).toFixed(2) });
    expect(await saved()).toMatchObject({ fee: 0, code: "VOZIMO", code_cut: 0, total: price * 2 });
  });
  test("at a table once per device, and the staff may add a code", async () => {
    await add({ once: "on" });
    await guest.startVisit(table);
    expect(await atTable({ code: "TEST10", cut: tenth() })).toEqual({ wait: 0 });
    await expect(atTable({ code: "TEST10", cut: tenth() })).rejects.toEqual(refused("promo.once"));
    await expect(codes.checkCode({ slug: "pizzeria-roma", code: "TEST10" }, await guest.tableDevice())).rejects.toEqual(refused("promo.once"));
    await byStaff({ code: "TEST10", cut: tenth() });
    expect(await saved()).toMatchObject({ code: "TEST10", total: price * 2 - Number(tenth()) });
  });
  test("a deleted code stays on old orders", async () => {
    await add();
    await online({ code: "TEST10", cut: tenth() });
    await codes.deleteCode(me.vlasnik, { branch: ROMA, id: (await page())[0].id });
    expect([await page(), (await saved()).code]).toEqual([[], "TEST10"]);
  });
  test("without the service nothing works", async () => {
    await add();
    await db.exec("delete from subscription_lines where service = 'campaigns'");
    await expect(online({ code: "TEST10", cut: tenth() })).rejects.toEqual(refused("promo.bad"));
    expect([await codes.readOffers(ROMA), await codes.readStaffCodes(me.konobar, ROMA)]).toEqual([{ on: false, codes: [], notice: null }, []]);
    const [frame] = await shopFrames(me.vlasnik, [{ id: ROMA, slug: "pizzeria-roma", name: "Roma", status: "active", services: ["menu"], role: "owner" }]);
    expect(frame.promotions).toBe(false);
  });
});

describe("who sees and changes codes", () => {
  test("a guest never gets a code that is not shown, but may type it", async () => {
    await add(); await add({ promo: "TAJNI", shown: "" });
    expect((await codes.readOffers(ROMA)).codes.map((c) => c.code)).toEqual(["TEST10"]);
    expect((await codes.checkCode({ slug: "pizzeria-roma", code: "TAJNI" }, {})).code).toBe("TAJNI");
    expect((await codes.readStaffCodes(me.konobar, ROMA)).map((c) => c.code).sort()).toEqual(["TAJNI", "TEST10"]);
  });
  test("only the owner and manager, and only in their own shop", async () => {
    await add({}, "menadzer");
    await expect(add()).rejects.toEqual(refused("error.promoTaken"));
    const [{ id: code }] = await page();
    for (const who of ["konobar", "sonihan.vlasnik"]) {
      await expect(add({ promo: "DRUGI" }, who)).rejects.toMatchObject({ code: "42501" });
      await expect(add({ id: code, value: "90" }, who)).rejects.toBeInstanceOf(NotAllowed);
      await expect(codes.saveCodePlace(me[who], { branch: ROMA, id: code, place: "venue" })).rejects.toBeInstanceOf(NotAllowed);
      await expect(codes.deleteCode(me[who], { branch: ROMA, id: code })).rejects.toBeInstanceOf(NotAllowed);
      await expect(codes.saveNotice(me[who], { branch: ROMA, notice: "x", notice_en: "", place: "both" })).rejects.toBeInstanceOf(NotAllowed);
    }
    expect(await codes.readStaffCodes(me["sonihan.vlasnik"], ROMA)).toEqual([]);
    await codes.saveCodePlace(me.vlasnik, { branch: ROMA, id: code, place: "venue" });
    expect(await page()).toMatchObject([{ place: "venue", value: 1000 }]);
  });
  test("the message", async () => {
    await codes.saveNotice(me.vlasnik, { branch: ROMA, notice: "Danas peć radi do ponoći.", notice_en: "", place: "online" });
    expect((await codes.readOffers(ROMA)).notice).toEqual({ text_bs: "Danas peć radi do ponoći.", text_en: "", place: "online" });
    await codes.saveNotice(me.vlasnik, { branch: ROMA, notice: "", notice_en: "", place: "both" });
    expect((await codes.readOffers(ROMA)).notice).toBeNull();
  });
  test("the filter for offers also finds shops with a shown code for online orders", async () => {
    await db.exec("update dishes set old_price = null");
    const found = async () => (await searchShops(readFind({ promo: "1" }))).shops.map((s) => s.slug);
    expect(await found()).toEqual([]);
    await add({ place: "venue" }); await add({ promo: "TAJNI", shown: "" });
    expect(await found()).toEqual([]);
    await add({ promo: "SVIMA" });
    expect(await found()).toEqual(["pizzeria-roma"]);
  });
});

describe("the report of codes", () => {
  const uses = (days = 30, code = "", who = "vlasnik") => codes.readCodeUses(me[who], ROMA, days, code), set = (status: string) => db.query("update orders set status = $1, closed_at = now(), taken_at = coalesce(taken_at, now()), reason = case $1 when 'rejected' then 'busy' when 'unfulfilled' then 'missing' end where number = (select max(number) from orders)", [status]);
  test("counts completed orders, and not the ones that were lost or still run", async () => {
    await add({ promo: "PRVI10" }); await add({ promo: "DRUGI10" });
    for (const [code, status] of [["PRVI10", "completed"], ["PRVI10", "completed"], ["PRVI10", "rejected"], ["PRVI10", "cancelled"], ["PRVI10", "noshow"], ["PRVI10", "unfulfilled"], ["DRUGI10", "completed"], ["DRUGI10", ""]]) {
      await byStaff({ code, cut: tenth() });
      if (status) await set(status);
    }
    const cut = Number(tenth()), all = await uses(), one = await uses(30, "PRVI10");
    expect(all.total).toEqual({ n: 3, cut: 3 * cut, value: 3 * (price * 2 - cut), live: 1, lost: 4 });
    expect(all.codes.map((c) => [c.code, c.n, c.cut, c.live, c.lost])).toEqual([["PRVI10", 2, 2 * cut, 0, 4], ["DRUGI10", 1, cut, 1, 0]]);
    expect([one.total.n, one.orders.length, all.orders.length]).toEqual([2, 6, 8]);
    expect(one.orders.every((o) => o.code === "PRVI10" && o.cut === cut)).toBe(true);
  });
  test("never sends a whole name or phone number to the page", async () => {
    await add();
    await online({ code: "TEST10", cut: tenth() });
    const d = await uses(), text = JSON.stringify(d);
    expect(d.orders[0]).toMatchObject({ name: "Ana T.", phone: "061 ••• 001" });
    for (const secret of ["Ana Test", "061 555 001", "061555001"]) expect(text).not.toContain(secret);
  });
  test("keeps to the period and also shows a deleted code", async () => {
    await add();
    await byStaff({ code: "TEST10", cut: tenth() }); await set("completed");
    await db.query("update orders set created_at = created_at - interval '10 days'");
    expect([(await uses(7)).total.n, (await uses(30)).total.n, (await uses(0)).total.n]).toEqual([0, 1, 1]);
    await db.exec("delete from promo_codes");
    expect((await uses(30)).codes).toMatchObject([{ code: "TEST10", gone: true, n: 1 }]);
    expect((await uses(30, "NEMA")).code).toBe("");
  });
  test("is only for the owner, the manager and Klopa, and only for this shop", async () => {
    await add();
    await byStaff({ code: "TEST10", cut: tenth() }); await set("completed");
    expect([(await uses(30, "", "menadzer")).total.n, (await uses(30, "", "klopa.admin")).total.n]).toEqual([1, 1]);
    for (const who of ["konobar", "kuhinja", "sonihan.vlasnik"]) await expect(uses(30, "", who)).rejects.toThrow(NotAllowed);
    expect((await codes.readCodeUses(me["sonihan.vlasnik"], "00000000-0000-4000-8000-000000000103", 0, "TEST10")).orders).toEqual([]);
  });
});

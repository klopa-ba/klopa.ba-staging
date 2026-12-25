import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { promoCode } from "@/core/code-input";
import { dayPlus, localTime, MIN, moment } from "@/core/hours";
import * as rules from "@/core/loyalty";
import * as form from "@/core/loyalty-input";
import * as input from "@/core/order-input";
import type { Line } from "@/core/orders";
import type { TextKey } from "@/i18n/texts";
import { goalText, ruleText, rulesLine } from "@/ui/loyalty-text";
import { migrate, seed, seedLoyalty } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Loyalty cards with the real server code. The day begins at 12:10, and Roma is open from 10 to 23. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => {}, delete: () => {} }) }));
const loyalty = await import("@/server/loyalty"), codes = await import("@/server/codes"), orders = await import("@/server/customer-orders"), shop = await import("@/server/orders"), { saveFirstDetails } = await import("@/server/customer"), { searchShops } = await import("@/server/shops"), { shopFrames } = await import("@/server/shop-frame"), { readUse } = await import("@/server/billing"), { readShopNews, unreadNews } = await import("@/server/shop-news"), { readMyNews } = await import("@/server/customer-news");
const { NotAllowed, Refused } = await import("@/server/accounts"), { readFind } = await import("@/core/find");

const ROMA = "00000000-0000-4000-8000-000000000101", PANONIKA = "00000000-0000-4000-8000-000000000102", id = (n: number) => `00000000-0000-4000-8000-00000000${n}`, MARGHERITA = id(3001), SIZE = id(4001), ADNAN = id(9001), SENADA = id(9002);
const ANA = "00000000-0000-4000-8000-0000000a0001", IVO = "00000000-0000-4000-8000-0000000a0002", TODAY = localTime(new Date()).day, start = moment(TODAY, 12 * 60 + 10), DAY = 24 * 60 * MIN;
let db: PGlite, empty: Blob, me: Record<string, string>, price: number;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`delete from orders; delete from closed_days; delete from opening_hours; delete from promo_codes; update order_rules set order_pause = 0;
    insert into opening_hours (branch_id, weekday, opens, closes) select '${ROMA}', d, '10:00', '23:00' from generate_series(0, 6) d;
    insert into subscription_lines (branch_id, service, price, from_day) select b, s, 1500, '${dayPlus(TODAY, -1)}' from unnest(array['${ROMA}', '${PANONIKA}']::uuid[]) b, unnest(array['loyalty', 'campaigns']) s;
    insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'ana@example.com', true), ('${IVO}', 'Ivo Test', 'ivo@example.com', true);
    insert into customers (user_id, phone, phone_key) values ('${ANA}', '061 555 001', '061555001')`);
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
const sql = async <T>(text: string, values: unknown[] = []) => (await db.query<T>(text, values)).rows;
const lines = (qty: number): Line[] => [{ dish: MARGHERITA, qty, choices: { [SIZE]: [id(5001)] }, without: [], note: "" }];
const order = (change: Record<string, unknown> = {}, qty = 2) => orders.orderOnline(ana, input.onlineOrder.parse({ slug: "pizzeria-roma", type: "pickup", once: crypto.randomUUID(), lines: JSON.stringify(lines(qty)), total: String(price * qty), ...change }));
const pay = (o: string) => shop.collectCash(me.konobar, input.orderRef.parse({ branch: ROMA, id: o }));
const serve = async (o: string) => { await sql("update orders set status = 'completed', closed_at = now() where id = $1", [o]); await pay(o); };
const mine = () => loyalty.myCard(ANA, ROMA), card = async (c: string) => (await sql<{ stamps: number; visits: number; redeemed: number; saved: number; status: string; no: string; old: string[]; customer_id: string | null }>("select * from loyalty_cards where id = $1", [c]))[0];
const log = (n = 1) => sql<{ what: string; role: string; who: string; change: number; stamps: number; why: string; undone: boolean; late: boolean; value: number }>("select * from loyalty_log where branch_id = $1 order by n desc limit $2", [ROMA, n]);
const give = async (c: string, change: Record<string, string> = {}, who = "konobar", branch = ROMA) => loyalty.giveByHand(me[who], form.handStamp.parse({ branch, use: "", cardNo: (await card(c)).no, bill: `T-${Math.random()}`.slice(0, 12), spent: "12", guestCode: "", ...change }));
const setRules = (change: Record<string, string> = {}, who = "vlasnik") => loyalty.saveRules(me[who], form.loyaltyRules.parse({ branch: ROMA, earnIn: "both", useIn: "both", goal: "8", minSpend: "10", rewardKind: "amount", reward: "10", needCode: "on", needBill: "on", dayLimit: "10", ...change }), (r) => rulesLine("bs", r));
const full = (c: string, stamps = 8) => sql("update loyalty_cards set stamps = $2, last_at = null where id = $1", [c, stamps]);
/** Ana gets a card in the app with so many stamps. */
const withCard = async (stamps: number) => { const c = await loyalty.addCard(me.konobar, form.newCard.parse({ branch: ROMA, name: "Ana", phone: ana.phone })); await full(c.id, stamps); return c.id; };

describe("rules", () => {
  const p: rules.Program = { earnIn: "both", useIn: "venue", goal: 8, minSpend: 1000, kind: "amount", value: 1000, dish: null };
  test("numbers of cards", () => {
    expect([rules.readNo("KL-4821-7731"), rules.readNo("48217731"), rules.readNo("48217732"), rules.readNo("48271731"), rules.readNo("4821773"), rules.showNo("48217731")]).toEqual(["48217731", "48217731", "", "", "", "KL-4821-7731"]);
    expect([rules.billKey("R-2188"), rules.billKey(" r 2188 "), rules.billKey("–")]).toEqual(["r2188", "r2188", ""]);
    expect(rules.maskPhone("061 700 310")).toBe("061 ••• 310");
  });
  test("the value of a reward", () => {
    const dish = { id: "a", name_bs: "A", name_en: "A", price: 500 };
    expect([rules.worth(p, 3000, []), rules.worth(p, 700, []), rules.worth({ ...p, kind: "percent", value: 2000 }, 1555, [])]).toEqual([1000, 700, 311]);
    expect([rules.worth({ ...p, kind: "dish", dish }, 3000, [{ dish: "a", unit: 500 }, { dish: "a", unit: 650 }, { dish: "b", unit: 900 }]), rules.worth({ ...p, kind: "dish", dish }, 3000, [{ dish: "b", unit: 900 }]), rules.worth({ ...p, kind: "dish" }, 3000, [{ dish: "a", unit: 5 }])]).toEqual([650, 0, 0]);
  });
  test("where it works", () => {
    expect([rules.earns(p, ["pickup"], "pickup"), rules.earns(p, ["pickup"], "delivery"), rules.uses(p, ["pickup"], "pickup"), rules.isOn({ ...p, earnIn: "online" }, ["menu"]), rules.isOn(p, []), rules.inVenue({ ...p, earnIn: "online", useIn: "online" })]).toEqual([true, false, false, false, true, false]);
  });
  test("how it is written", () => {
    expect([goalText("bs", p), ruleText("bs", p)]).toEqual(["8 pečata do nagrade: 10,00 KM popusta", "Pečat u lokalu i za online narudžbe od 10,00 KM naviše, jedan dnevno. Nagrada vrijedi samo u lokalu."]);
  });
  test("the form of the rules", () => {
    const wrong = (change: object) => form.loyaltyRules.safeParse({ branch: ROMA, earnIn: "both", useIn: "both", goal: "8", minSpend: "10", rewardKind: "amount", reward: "10", dayLimit: "10", ...change }).error?.issues[0].path[0];
    expect([{}, { goal: "2" }, { goal: "13" }, { reward: "0" }, { rewardKind: "percent", reward: "101" }, { rewardKind: "dish" }, { dayLimit: "0" }, { minSpend: "x" }].map(wrong)).toEqual([undefined, "goal", "goal", "reward", "reward", "reward", "dayLimit", "goal"]);
  });
});

describe("orders for pickup and delivery", () => {
  test("a paid order opens the card and gives one stamp a day, and taking the money back takes it away", async () => {
    const o = await order(), again = await order();
    expect(await mine()).toBeNull();
    await serve(o); await serve(again);
    expect(await mine()).toMatchObject({ stamps: 1, status: "active" });
    expect((await log(2)).map((l) => [l.what, l.role, l.change])).toEqual([["stamp", "auto", 1], ["new", "auto", 0]]);
    expect([(await orders.myOrder(ANA, o))!.stamped, (await orders.myOrder(ANA, again))!.stamped]).toEqual([true, false]);
    await shop.uncollectCash(me.konobar, input.unpaid.parse({ branch: ROMA, id: o, why: "mistake" }));
    expect(await mine()).toMatchObject({ stamps: 0 });
    expect(await log(2)).toMatchObject([{ what: "undo", role: "auto", change: -1 }, { what: "stamp", undone: true }]);
    await pay(o);
    expect(await mine()).toMatchObject({ stamps: 1 });
    vi.setSystemTime(start + DAY);
    await serve(await order());
    expect(await mine()).toMatchObject({ stamps: 2 });
  });
  test("no stamp for a small order, by the rules, for a blocked card, or when the function is off", async () => {
    await setRules({ minSpend: String((price * 2 + 100) / 100) }); await serve(await order());
    await setRules({ earnIn: "venue" }); await serve(await order());
    await setRules(); await sql("insert into shop_billing (branch_id, functions_off) values ($1, '{loyalty}') on conflict (branch_id) do update set functions_off = '{loyalty}'", [ROMA]);
    await serve(await order());
    expect(await mine()).toBeNull();
    await sql("update shop_billing set functions_off = '{}' where branch_id = $1", [ROMA]);
    const c = await withCard(3); await sql("update loyalty_cards set status = 'blocked' where id = $1", [c]);
    await serve(await order());
    expect(await mine()).toMatchObject({ stamps: 3, status: "blocked" });
  });
  test("a reward lowers the total, and comes back when the customer cancels or the shop declines", async () => {
    const c = await withCard(9), cut = Math.min(1000, price * 2), use = { reward: "true", rewardCut: String(cut) };
    const o = await order(use), [saved] = await sql<{ total: number; reward_cut: number }>("select total, reward_cut from orders where id = $1", [o]);
    expect(saved).toEqual({ total: price * 2 - cut, reward_cut: cut });
    expect(await card(c)).toMatchObject({ stamps: 1, redeemed: 1, saved: cut });
    expect(await log()).toMatchObject([{ what: "reward", role: "guest", change: -8, value: cut }]);
    expect((await shop.readBoard(me.konobar, ROMA))!.orders[0]).toMatchObject({ rewardCut: cut, total: price * 2 - cut });
    await orders.cancelMyOrder(ANA, { id: o });
    expect(await card(c)).toMatchObject({ stamps: 9, redeemed: 0, saved: 0 });
    expect(await orders.myOrder(ANA, o)).toMatchObject({ rewardBack: true });
    const next = await order(use);
    await shop.rejectOrder(me.konobar, input.orderReject.parse({ branch: ROMA, id: next, reason: "busy", missing: [], reason_text: "" }));
    expect(await card(c)).toMatchObject({ stamps: 9, redeemed: 0 });
    expect((await log()).map((l) => [l.what, l.change])).toEqual([["back", 8]]);
    const failed = await order(use);
    await shop.acceptOrder(me.konobar, { branch: ROMA, id: failed, minutes: 20 });
    await shop.failOrder(me.konobar, input.orderFail.parse({ branch: ROMA, id: failed, reason: "other", reason_text: "Kvar na peći", missing: [] }));
    expect(await card(c)).toMatchObject({ stamps: 9, redeemed: 0 }); // also when the shop could not do it
  });
  test("a used reward still earns a stamp for the full price of the food", async () => {
    const c = await withCard(8), cut = Math.min(1000, price * 2);
    await serve(await order({ reward: "true", rewardCut: String(cut) }));
    expect(await card(c)).toMatchObject({ stamps: 1, visits: 1, redeemed: 1 });
  });
  test("the server checks the reward again", async () => {
    await withCard(7);
    await expect(order({ reward: "true", rewardCut: "1000" })).rejects.toEqual(refused("loy.notReady"));
    await expect(order({ rewardCut: "1000" })).rejects.toEqual(refused("cart.newTotal"));
    await sql("update loyalty_cards set stamps = 8 where customer_id = $1", [ANA]);
    await expect(order({ reward: "true", rewardCut: "999" })).rejects.toEqual(refused("cart.newTotal"));
    await setRules({ useIn: "venue" });
    await expect(order({ reward: "true", rewardCut: "1000" })).rejects.toEqual(refused("loy.notReady"));
    await setRules({ rewardKind: "dish", freeDish: id(3002) });
    await expect(order({ reward: "true", rewardCut: "1000" })).rejects.toEqual(refused("loy.notReady"));
    expect((await sql("select 1 from orders")).length).toBe(0);
  });
  test("two orders at the same moment cannot both use one full card", async () => {
    const c = await withCard(8), use = { reward: "true", rewardCut: String(Math.min(1000, price * 2)) };
    expect((await Promise.allSettled([order(use), order(use)])).map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await card(c)).toMatchObject({ stamps: 0, redeemed: 1 });
  });
  test("a code only for guests with a card", async () => {
    await codes.saveCode(me.vlasnik, promoCode.parse({ branch: ROMA, id: "", promo: "STALNI", codeKind: "percent", value: "10", most: "", min: "", place: "both", lastDay: "", limit: "", shown: "on", active: "on", loyal: "on" }));
    const cut = String(Math.round((price * 2) / 10));
    await expect(order({ code: "STALNI", cut })).rejects.toEqual(refused("promo.onlyLoyal"));
    await withCard(0);
    await order({ code: "STALNI", cut });
    const byPhone = (phone: string) => shop.orderByStaff(me.konobar, input.staffOrder.parse({ branch: ROMA, once: crypto.randomUUID(), lines: JSON.stringify(lines(2)), type: "pickup", name: "Senada", phone, total: String(price * 2), code: "STALNI", cut }));
    await byPhone("062 700 311");
    await expect(byPhone("061 555 777")).rejects.toEqual(refused("promo.onlyLoyal"));
  });
});

describe("stamps and rewards by hand", () => {
  test("one bill, one stamp a day, and every refused try is written down", async () => {
    expect(await give(SENADA, { bill: "R-9001" })).toBe("Senada H.");
    expect(await card(SENADA)).toMatchObject({ stamps: 4, visits: 4 });
    expect(await log()).toMatchObject([{ what: "manual", role: "staff", who: "Lana Test", change: 1, stamps: 4, late: false }]);
    await expect(give(SENADA)).rejects.toEqual(refused("loy.no.today"));
    await expect(give(id(9003), { bill: "r 9001" })).rejects.toEqual(refused("loy.no.bill"));
    await expect(give(id(9003), { bill: "" })).rejects.toEqual(refused("loy.no.noBill"));
    await expect(give(id(9003), { spent: "9,99" })).rejects.toEqual(refused("loy.no.small"));
    expect((await log(3)).map((l) => [l.what, l.why])).toEqual([["refused", "loy.no.bill"], ["refused", "loy.no.today"], ["manual", ""]]);
  });
  test("the code on the phone changes every minute", async () => {
    const c = await withCard(0), shown = (await loyalty.showCard(ANA, c))!;
    expect(shown).toMatchObject({ no: rules.showNo((await card(c)).no), code: expect.stringMatching(/^\d{4}$/), left: 60 });
    await expect(give(c)).rejects.toEqual(refused("loy.no.code"));
    vi.setSystemTime(start + 3 * MIN);
    if ((await loyalty.showCard(ANA, c))!.code !== shown.code) await expect(give(c, { guestCode: shown.code })).rejects.toEqual(refused("loy.no.code"));
    const now = (await loyalty.showCard(ANA, c))!.code;
    vi.setSystemTime(start + 4 * MIN);
    expect(await give(c, { guestCode: now })).toBe("Ana T.");
    expect(await loyalty.showCard(IVO, c)).toBeNull();
  });
  test("a stamp outside the opening hours is marked, and a worker has a daily limit but the owner none", async () => {
    await setRules({ dayLimit: "1" });
    vi.setSystemTime(moment(TODAY, 23 * 60 + 30));
    await give(SENADA);
    expect((await log())[0].late).toBe(true);
    await expect(give(id(9003))).rejects.toEqual(refused("loy.no.limit"));
    await give(id(9003), {}, "vlasnik");
  });
  test("a reward by hand", async () => {
    await expect(give(SENADA, { use: "1" })).rejects.toEqual(refused("loy.no.stamps"));
    await full(SENADA, 9);
    await give(SENADA, { use: "1", spent: "7,50" });
    expect(await card(SENADA)).toMatchObject({ stamps: 1, redeemed: 1, saved: 750 });
    await setRules({ useIn: "online" }); await full(SENADA, 9);
    await expect(give(SENADA, { use: "1" })).rejects.toEqual(refused("loy.no.place"));
    await setRules({ rewardKind: "dish", freeDish: id(3002) }); await sql("delete from dishes where id = $1", [id(3002)]);
    await expect(give(SENADA, { use: "1" })).rejects.toEqual(refused("loy.no.dish"));
  });
  test("a worker cannot use their own card, and a card belongs to one shop", async () => {
    await loyalty.saveWorkerPhone(me.vlasnik, form.workerPhone.parse({ branch: ROMA, user: me.konobar, workerPhone: "062/700-311" }));
    await expect(give(SENADA)).rejects.toEqual(refused("loy.no.own"));
    await expect(give(id(9005))).rejects.toEqual(refused("loy.no.card"));
    await expect(loyalty.saveWorkerPhone(me.vlasnik, form.workerPhone.parse({ branch: ROMA, user: me["nane.vlasnik"], workerPhone: "062 700 311" }))).rejects.toBeInstanceOf(NotAllowed);
  });
});

describe("cards", () => {
  test("a new card for a guest with a profile is in the app, others are printed and move there after signing up", async () => {
    expect((await card(await withCard(0))).customer_id).toBe(ANA);
    const add = (phone: string) => loyalty.addCard(me.konobar, form.newCard.parse({ branch: ROMA, name: "Ivo Test", phone }));
    await expect(add("061/555-001")).rejects.toEqual(refused("loy.no.has"));
    const c = await add("061 555 002");
    expect((await card(c.id)).customer_id).toBeNull();
    const { firstDetails } = await import("@/core/customer");
    await saveFirstDetails(IVO, firstDetails.parse({ name: "Ivo Test", phone: "061 555 002", agree: "on", agreed: "on", offers: "" }));
    expect(await card(c.id)).toMatchObject({ customer_id: IVO, name: "", phone: "" });
    expect((await loyalty.myCards(IVO)).map((x) => x.card.id)).toEqual([c.id]);
  });
  test("a lost card gets a new number, a blocked one waits, a removed one is gone", async () => {
    const before = (await card(SENADA)).no, set = (to: string, why = "", who = "vlasnik") => loyalty.setCard(me[who], form.cardSet.parse({ branch: ROMA, id: SENADA, to, why }));
    const now = await set("swap");
    expect(await card(SENADA)).toMatchObject({ no: rules.readNo(now), old: [before], stamps: 3 });
    await expect(give(SENADA, { cardNo: before })).rejects.toEqual(refused("loy.no.old"));
    await set("blocked", "Sumnja");
    await expect(give(SENADA)).rejects.toEqual(refused("loy.no.blocked"));
    await set("active"); await give(SENADA);
    await set("removed", "Greška");
    await expect(give(SENADA)).rejects.toEqual(refused("loy.no.card"));
    expect((await log(6)).map((l) => l.what)).toEqual(["remove", "manual", "open", "refused", "block", "swap"]);
  });
  test("corrections and undoing are only for the owner and Klopa", async () => {
    const fix = (who: string, stamps = "5") => loyalty.fixStamps(me[who], form.cardFix.parse({ branch: ROMA, id: SENADA, stamps, why: "Zaboravljen pečat" }));
    for (const who of ["konobar", "menadzer", "kuhinja", "nane.vlasnik"]) await expect(fix(who)).rejects.toBeInstanceOf(NotAllowed);
    await expect(setRules({}, "menadzer")).rejects.toBeInstanceOf(NotAllowed);
    await fix("vlasnik");
    expect(await card(SENADA)).toMatchObject({ stamps: 5, visits: 5 });
    await expect(fix("vlasnik")).rejects.toEqual(refused("error.stamps"));
    await fix("klopa.admin", "4");
    expect(await log()).toMatchObject([{ what: "minus", role: "klopa", who: "Klopa", change: -1, why: "Zaboravljen pečat" }]);
    await give(SENADA);
    const line = (await sql<{ id: string }>("select id from loyalty_log where branch_id = $1 order by n desc limit 1", [ROMA]))[0].id;
    await loyalty.undoLine(me.vlasnik, { branch: ROMA, id: line });
    expect(await card(SENADA)).toMatchObject({ stamps: 4, visits: 5 });
    await expect(loyalty.undoLine(me.vlasnik, { branch: ROMA, id: line })).rejects.toEqual(refused("board.changed"));
    await give(SENADA); // the day is free again
  });
  test("nobody can change or delete the log, and the staff cannot write around the server", async () => {
    await expect(sql("delete from loyalty_log")).rejects.toThrow(/cannot be changed/);
    await expect(sql("update loyalty_log set why = 'x'")).rejects.toThrow(/cannot be changed/);
    await sql("update loyalty_log set undone = true where n = 1");
    await expect(sql("update loyalty_log set undone = false where n = 1")).rejects.toThrow(/cannot be changed/);
    const { asMember, asVisitor } = await import("@/db");
    await expect(asMember(me.vlasnik, (tx) => tx.updateTable("loyalty_cards").set({ stamps: 50 }).execute())).rejects.toThrow(/permission denied/);
    await expect(asMember(me.vlasnik, (tx) => tx.selectFrom("loyalty_cards").select("secret").execute())).rejects.toThrow(/permission denied/);
    await expect(asMember(me.vlasnik, (tx) => tx.selectFrom("loyalty_cards").select("phone").execute())).rejects.toThrow(/permission denied/);
    await expect(asVisitor((tx) => tx.selectFrom("loyalty_cards").select("id").execute())).rejects.toThrow(/permission denied/);
    expect(await asMember(me.kuhinja, (tx) => tx.selectFrom("loyalty_log").select("id").execute())).toEqual([]);
    expect((await asMember(me.konobar, (tx) => tx.selectFrom("loyalty_cards").select("branch_id").distinct().execute())).map((x) => x.branch_id)).toEqual([ROMA]);
    await sql("delete from branches where id = $1", [PANONIKA]).catch((e) => expect(String(e)).not.toMatch(/log cannot be changed/));
  });
});

describe("pages", () => {
  test("the list, one card and the log", async () => {
    const all = await loyalty.readCards(me.konobar, ROMA, { q: "", only: "all", size: 25 });
    expect(all).toMatchObject({ members: 3, back: 3, goal: 8, counts: { all: 3, print: 3, ready: 0 } });
    expect(all.list[0]).toMatchObject({ name: "Adnan K.", phone: "061 ••• 310", stamps: 5 });
    expect((await loyalty.readCards(me.konobar, ROMA, { q: "senada", only: "all", size: 25 })).list.map((c) => c.id)).toEqual([SENADA]);
    const phone = all.list.length && (await db.query<{ k: string }>("select phone_key as k from loyalty_cards where id = $1", [ADNAN])).rows[0].k;
    expect((await loyalty.readCards(me.konobar, ROMA, { q: `+387 ${String(phone).slice(1)}`, only: "all", size: 25 })).list.map((c) => c.id)).toEqual([ADNAN]);
    expect((await loyalty.readCards(me.konobar, ROMA, { q: "KL-4821", only: "print", size: 25 })).list.map((c) => c.id)).toEqual([ADNAN]);
    expect(await loyalty.readCard(me.konobar, ROMA, id(9005))).toBeNull();
    expect((await loyalty.readCard(me.konobar, ROMA, SENADA))!.log.map((l) => l.what)).toEqual(["manual", "manual", "manual", "new"]);
    for (const read of [() => loyalty.readLoyaltyLog(me.konobar, ROMA, form.logFilter.parse({})), () => loyalty.readCards(me.kuhinja, ROMA, { q: "", only: "all", size: 9 }), () => loyalty.readWorkers(me["nane.vlasnik"], ROMA)]) await expect(read()).rejects.toBeInstanceOf(NotAllowed);
    const some = await loyalty.readLoyaltyLog(me.menadzer, ROMA, form.logFilter.parse({ what: "refused", days: "30" }), 2);
    expect([some.list.length, some.more, some.people.map((p) => p.who).sort()]).toEqual([2, true, ["Dino Kovač", "Lana Perić"]]);
    await give(SENADA);
    expect((await loyalty.readWorkers(me.vlasnik, ROMA)).find((w) => w.id === me.konobar)).toMatchObject({ role: "waiter", hand: 1, cards: 1 });
  });
  test("warnings for the owner, also in the bell, until they are checked", async () => {
    const list = await loyalty.readAlerts(me.vlasnik, ROMA);
    expect(list.map((a) => [a.kind, a.who, a.n]).sort()).toEqual([["late", "Dino Kovač", 1], ["refused", "Dino Kovač", 3], ["same", "Dino Kovač", 5]]);
    const news = await readShopNews(me.vlasnik, ROMA);
    expect(news.filter((n) => n.kind === "loyalty").length).toBe(3);
    expect((await unreadNews(me.vlasnik, [ROMA])).get(ROMA)!.n).toBe(news.filter((n) => n.fresh).length);
    expect((await readShopNews(me.konobar, ROMA)).filter((n) => n.kind === "loyalty")).toEqual([]);
    await expect(loyalty.checkAlert(me.menadzer, { branch: ROMA, alert: list[0].id })).rejects.toBeInstanceOf(NotAllowed);
    for (const a of list) await loyalty.checkAlert(me.vlasnik, form.alertCheck.parse({ branch: ROMA, alert: a.id }));
    expect(await loyalty.readAlerts(me.vlasnik, ROMA)).toEqual([]);
  });
  test("a reward from a card that the same worker filled is a warning", async () => {
    const line = (n: number, what: rules.LogKind, by = "w"): rules.LogLine => ({ id: String(n), at: n, card: "c", what, role: "staff", by, who: by, why: "", late: false, undone: false });
    const seven = [1, 2].map((n) => line(n, "manual")).concat([3, 4].map((n) => line(n, "manual", "x")), line(9, "reward"));
    expect([rules.findAlerts(seven, 4, 2).map((a) => [a.kind, a.n]), rules.findAlerts(seven, 5, 2)]).toEqual([[["reward", 2]], []]);
  });
  test("guests see the programme, the search shows it, and a full card is news", async () => {
    expect(await loyalty.getProgram(ROMA)).toEqual({ earnIn: "both", useIn: "both", goal: 8, minSpend: 1000, kind: "amount", value: 1000, dish: null });
    expect((await loyalty.getProgram(PANONIKA))!.dish).toMatchObject({ id: id(3037) });
    const found = (await searchShops(readFind({}))).shops;
    expect(found.filter((s) => s.loyalty).map((s) => s.id).sort()).toEqual([ROMA, PANONIKA]);
    await withCard(8);
    expect((await readMyNews({ ...ana, seenAt: new Date(0) } as never)).filter((n) => n.program)).toMatchObject([{ title: "feed.cardFull", kind: "offers", href: "/shop/pizzeria-roma" }]);
    const frame = async (who: string, role: "waiter" | "kitchen") => (await shopFrames(me[who], [{ id: ROMA, slug: "pizzeria-roma", name: "Roma", status: "active", services: ["pickup"], role }]))[0].loyalty;
    expect([await frame("konobar", "waiter"), await frame("kuhinja", "kitchen")]).toEqual([true, false]);
    await give(SENADA);
    expect((await readUse(me["klopa.admin"], ROMA, TODAY.slice(0, 7))).find((u) => u.service === "loyalty")!.n).toBeGreaterThan(0);
    await sql("delete from subscription_lines where service = 'loyalty'");
    expect(await loyalty.getProgram(ROMA)).toBeNull();
    expect(await loyalty.myCards(ANA)).toEqual([]);
    await expect(give(id(9003))).rejects.toEqual(refused("loy.off"));
  });
  test("the owner starts the programme by saving the rules, and the examples do not come back", async () => {
    await sql("delete from loyalty_rules where branch_id = $1", [ROMA]);
    expect([await loyalty.getRules(me.vlasnik, ROMA), await loyalty.getProgram(ROMA)]).toEqual([null, null]);
    await expect(setRules({ rewardKind: "dish", freeDish: id(3046) })).rejects.toEqual(refused("error.reward"));
    await setRules({ goal: "5", rewardKind: "percent", reward: "20" });
    expect(await loyalty.getProgram(ROMA)).toMatchObject({ goal: 5, kind: "percent", value: 2000 });
    expect(await log()).toMatchObject([{ what: "rules", who: "Selma Test", why: "5 pečata, 10,00 KM, 20 % popusta na račun" }]);
    const n = (await sql("select 1 from loyalty_cards")).length;
    await seedLoyalty(db);
    expect((await sql("select 1 from loyalty_cards")).length).toBe(n);
  });
});

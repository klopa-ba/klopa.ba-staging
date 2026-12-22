import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { billLines, monthOf, monthPlus, type Prices } from "@/core/billing";
import { localTime } from "@/core/hours";
import * as form from "@/core/message-input";
import * as rules from "@/core/messages";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed, seedMessages } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Messages of shops to customers, with the real server code. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => {}, delete: () => {} }) }));
const messages = await import("@/server/messages"), { markMySeen, saveMyOffers } = await import("@/server/customer"), { readMyNews } = await import("@/server/customer-news"), { readShopNews, unreadNews } = await import("@/server/shop-news");
const { readNews } = await import("@/server/overview"), { readReport } = await import("@/server/reports"), { readBilling, switchFunction } = await import("@/server/billing"), inv = await import("@/server/invoices"), { shopFrames } = await import("@/server/shop-frame");
const { NotAllowed, Refused } = await import("@/server/accounts");

const ROMA = "00000000-0000-4000-8000-000000000101", PANONIKA = "00000000-0000-4000-8000-000000000102", HAN = "00000000-0000-4000-8000-000000000103", person = (n: number) => `00000000-0000-4000-8000-0000000a000${n}`;
const [ANA, IVO, EMA] = [1, 2, 3].map(person), TODAY = localTime(new Date()).day, NOW = monthOf(TODAY), LAST = monthPlus(NOW, -1);
const LIST: rules.MessagePrice[] = [[1, 500], [5, 450], [10, 400], [25, 320], [50, 260], [100, 200]].map(([from, price]) => ({ from, price }));
let db: PGlite, empty: Blob, me: Record<string, string>, number = 5000;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec("delete from orders");
  for (const [i, name] of ["Ana Test", "Ivo Test", "Ema Test"].entries())
    await db.exec(`insert into users (id, name, email, email_verified) values ('${person(i + 1)}', '${name}', 'p${i + 1}@example.com', true); insert into customers (user_id, phone, phone_key, offers) values ('${person(i + 1)}', '061 555 00${i + 1}', '06155500${i + 1}', true)`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
}, 30_000);

const refused = (key: TextKey) => new Refused(key), owner = () => me["roma.vlasnik"], manager = () => me["roma.menadzer"], admin = () => me["klopa.admin"];
/** An order some days ago. A minus is later than now. */
const order = (who: string, ago: number, more: { branch?: string; status?: string; total?: number } = {}) => db.query(
  `insert into orders (branch_id, number, kind, channel, source, name, phone, phone_key, customer_id, status, total, created_at, closed_at) values ($1, $2, 'order', 'pickup', 'guest', 'Test', '061 555 000', '061555000', $3, $4, $5, now() - $6 * interval '1 day', now() - $6 * interval '1 day')`,
  [more.branch ?? ROMA, ++number, who, more.status ?? "completed", more.total ?? 1000, ago]);
const text = (change: Record<string, string> = {}) => ({ branch: ROMA, once: randomUUID(), who: "all", msgTitle: "Vikend je za pizzu", msgText: "Pečemo do ponoći.", msgCode: "", ...change });
const send = (change: Record<string, string> = {}, who = owner()) => messages.sendMessage(who, form.messageSend.parse(text(change)));
const buy = (n: number, change: Record<string, string> = {}, who = owner()) => messages.buyMessages(who, form.messagesBuy.parse({ branch: ROMA, once: randomUUID(), howMany: String(n), price: String(rules.totalPrice(LIST, n)), ...change }));
const page = (who = owner(), branch = ROMA) => messages.readShopMessages(who, branch), offers = async (who = ANA, seenAt = new Date(0)) => (await readMyNews({ id: who, seenAt } as never)).filter((n) => n.message);
const everyone = async (query: string) => { await db.exec(query); };

describe("rules", () => {
  test("the more a shop buys at once, the less one costs", () => {
    expect([1, 4, 5, 10, 24, 25, 99, 100, 1000].map((n) => rules.unitPrice(LIST, n))).toEqual([500, 500, 450, 400, 400, 320, 260, 200, 200]);
    expect(rules.totalPrice(LIST, 25)).toBe(8000);
    expect(rules.better(LIST, 24)).toBe(25); // 25 cost 80 KM, 24 cost 96 KM
    expect(rules.better(LIST, 10)).toBeUndefined();
    expect([0, 1, 1000, 1001, 2.5, NaN].map(rules.validCount)).toEqual([false, true, true, false, false, false]);
  });
  test("the price list begins with 1, goes up and never gets more expensive", () => {
    expect(rules.validPrices(LIST)).toBe(true);
    for (const bad of [[], [{ from: 2, price: 5 }], [{ from: 1, price: 5 }, { from: 1, price: 4 }], [{ from: 1, price: 5 }, { from: 5, price: 6 }], [{ from: 1, price: 5 }, { from: 1001, price: 4 }]]) expect(rules.validPrices(bad)).toBe(false);
    expect(form.messagePrices.parse({ from0: "1", each0: "5,00", from1: "10", each1: "4" })).toEqual([{ from: 1, price: 500 }, { from: 10, price: 400 }]);
    expect(form.messagePrices.safeParse({ from0: "1", each0: "abc" }).success).toBe(false);
    expect(form.messagePrices.safeParse({ from0: "1", each0: "0" }).success).toBe(false);
    expect(form.messagePrices.safeParse({}).success).toBe(false);
  });
  test("no phone numbers, links and social networks", () => {
    for (const bad of ["Zovite 061 123 456", "+387 61 123 456", "www.roma.ba", "Pišite na Viber", "roma@example.com", "Instagram @roma"]) expect(rules.hasContact(bad)).toBe(true);
    for (const good of ["Danas druga pizza upola cijene.", "Od 10 do 22 sata, 20 % popusta.", "Radimo 24.12. i 25.12.2026."]) expect(rules.hasContact(good)).toBe(false);
  });
  test("what a message needs", () => {
    const field = (change: Record<string, string>) => form.messageSend.safeParse(text(change)).error?.issues[0].path[0];
    expect(field({})).toBeUndefined();
    expect(field({ msgTitle: " ab " })).toBe("msgTitle");
    expect(field({ msgText: "abcd" })).toBe("msgText");
    expect(field({ msgText: "x".repeat(161) })).toBe("msgText");
    expect(field({ msgText: "Zovite 061 123 456" })).toBe("contact");
    expect(form.messageBalance.safeParse({ branch: "", balance: "5" }).error?.issues[0].path[0]).toBe("giveTo");
  });
});

describe("buying", () => {
  test("the messages are there at once, and the same tap does not buy twice", async () => {
    const before = (await page()).left, once = randomUUID();
    await buy(10, { once });
    await buy(10, { once });
    expect((await page()).left).toBe(before + 10);
    expect((await db.query("select count, price from message_purchases")).rows).toEqual([{ count: 10, price: 4000 }]);
  });
  test("a price that changed meanwhile is not accepted", async () => {
    await messages.saveMessagePrices(admin(), [{ from: 1, price: 600 }]);
    await expect(buy(10)).rejects.toEqual(refused("msg.newPrice"));
    await expect(buy(10, { price: "1" })).rejects.toEqual(refused("msg.newPrice"));
  });
  test("only the owner of an active shop, and only the owner sees prices", async () => {
    for (const who of [manager(), me["roma.konobar"], me["sonihan.vlasnik"], admin()]) await expect(buy(1, {}, who)).rejects.toEqual(new NotAllowed());
    expect((await page()).prices).toEqual(LIST);
    expect((await page(manager())).prices).toEqual([]);
    await everyone(`update branches set status = 'suspended' where id = '${ROMA}'`);
    await expect(buy(1)).rejects.toEqual(new NotAllowed());
  });
  test("the invoice of the month has one line for all of them, also in the free months", async () => {
    await buy(1); await buy(10);
    const { plan, prices } = await readBilling(owner(), ROMA);
    expect(billLines({ ...plan, freeUntil: "2099-01-01" }, plan.lines, prices, NOW).at(-1)).toEqual({ kind: "messages", count: 11, amount: 4500 });
    expect(billLines(plan, plan.lines, prices, LAST).some((l) => l.kind === "messages")).toBe(false);
    expect(billLines({ status: "active", freeUntil: null }, [], prices as Prices, NOW)).toEqual([]);
  });
  test("a shop that owes only for messages gets an invoice too", async () => {
    await buy(5);
    await everyone(`delete from invoices where status = 'draft'; delete from invoices where month = '${LAST}' and status = 'draft'; update shop_billing set free_until = '2099-01-01'; insert into shop_billing (branch_id, free_until) values ('${ROMA}', '2099-01-01') on conflict (branch_id) do nothing;
      update message_purchases set at = ('${LAST}-10 12:00')::timestamp at time zone 'Europe/Sarajevo'`);
    expect((await db.query(`select 1 from invoices where branch_id = '${ROMA}' and month = '${LAST}'`)).rows).toEqual([]);
    await inv.prepareInvoices(admin(), { month: LAST });
    const mine = (await inv.shopInvoices(admin(), ROMA)).find((i) => i.month === LAST)!;
    expect(mine.lines.at(-1)).toEqual({ kind: "messages", count: 5, amount: 2250 });
    expect(mine.sum.net).toBe(2250);
  });
});

describe("who gets a message", () => {
  const counts = async () => (await page()).counts;
  test("customers who ordered, regulars, and those not seen lately", async () => {
    expect(await counts()).toEqual({ all: 0, regular: 0, away: 0 });
    for (const ago of [1, 5, 29]) await order(ANA, ago);
    await order(IVO, 22); await order(IVO, 40);
    await db.query("insert into favourites (user_id, branch_id) values ($1, $2)", [EMA, ROMA]);
    expect(await counts()).toEqual({ all: 3, regular: 1, away: 1 });
    await order(IVO, 3);
    expect(await counts()).toEqual({ all: 3, regular: 1, away: 0 });
  });
  test("only completed orders of this shop count", async () => {
    await order(ANA, 1, { status: "cancelled" }); await order(ANA, 2, { status: "rejected" }); await order(ANA, 3, { branch: HAN });
    expect((await counts()).all).toBe(0);
  });
  test("nobody who does not want it, is blocked or lives elsewhere", async () => {
    for (const who of [ANA, IVO, EMA]) await order(who, 1);
    expect((await counts()).all).toBe(3);
    await saveMyOffers(ANA, { on: false });
    expect((await counts()).all).toBe(2);
    await messages.muteShop(IVO, { slug: "pizzeria-roma", on: true });
    expect((await counts()).all).toBe(1);
    await messages.muteShop(IVO, { slug: "pizzeria-roma", on: false });
    await saveMyOffers(ANA, { on: true });
    await db.query("insert into phone_blocks (branch_id, phone_key, user_id) values (null, '061555001', $1), ($2, '061555002', $1), ($3, '061555003', $1)", [admin(), ROMA, PANONIKA]);
    expect((await counts()).all).toBe(1); // Ema is blocked only in the other shop
    const { rows: [far] } = await db.query<{ id: string }>("select id from cities where id <> (select city_id from branches where id = $1) limit 1", [ROMA]);
    await db.query("insert into customer_addresses (user_id, kind, city_id, address, lat, lng) values ($1, 'home', $2, 'Testna ulica 1', 43.8, 18.4)", [EMA, far.id]);
    expect((await counts()).all).toBe(0);
  });
});

describe("sending", () => {
  beforeEach(async () => { await order(ANA, 1); await order(IVO, 1); });
  test("one sending uses one message, and the same tap does not send twice", async () => {
    const { left } = await page(), once = randomUUID();
    await send({ once }); await send({ once });
    const now = await page();
    expect(now.left).toBe(left - 1);
    expect(now.sent).toMatchObject([{ id: once, title: "Vikend je za pizzu", got: 2, read: 0, ordered: 0, sales: 0 }]);
    expect((await offers())[0]).toMatchObject({ kind: "offers", shop: "Pizzeria Roma", text: "Pečemo do ponoći.", fresh: true, href: "/shop/pizzeria-roma", message: { title: "Vikend je za pizzu", muted: false } });
    expect(await offers(EMA)).toEqual([]);
  });
  test("without messages or receivers nothing is sent or used", async () => {
    const { left } = await page();
    await expect(send({ who: "away" })).rejects.toEqual(refused("msg.nobody"));
    expect(await page()).toMatchObject({ left, sent: [] });
    await everyone("update message_stock set left_count = 1");
    await send();
    await expect(send()).rejects.toEqual(refused("msg.limit"));
    expect(await page()).toMatchObject({ left: 0, sent: [{}] });
  });
  test("the owner and the manager, nobody else", async () => {
    await send({}, manager());
    for (const who of [me["roma.konobar"], me["roma.kuhinja"], me["sonihan.vlasnik"], admin()]) await expect(send({}, who)).rejects.toEqual(new NotAllowed());
    await expect(page(me["roma.konobar"])).rejects.toEqual(new NotAllowed());
    await everyone(`update branches set status = 'suspended' where id = '${ROMA}'`);
    await expect(send()).rejects.toEqual(new NotAllowed());
    expect(await offers()).toEqual([]); // a shop that is not active disappears from the bell
  });
  test("only with a code of the shop that works", async () => {
    await everyone(`delete from promo_codes; insert into subscription_lines (branch_id, service, price, from_day) values ('${ROMA}', 'campaigns', 1200, '2026-01-01'); insert into promo_codes (branch_id, code, kind, value) values ('${ROMA}', 'PIZZA10', 'percent', 1000)`);
    await expect(send({ msgCode: "NEMA" })).rejects.toEqual(refused("promo.bad"));
    await send({ msgCode: "pizza10" });
    expect((await offers())[0].message!.code).toBe("PIZZA10");
  });
  test("what it brought in: opened, ordered and sales within three days", async () => {
    await send();
    await markMySeen(ANA);
    await order(ANA, -0.5, { total: 2000 }); await order(ANA, -1, { total: 500 }); await order(IVO, -1, { status: "cancelled", total: 900 }); await order(IVO, -4, { total: 700 }); await order(ANA, -1, { branch: HAN, total: 300 });
    expect((await page()).sent[0]).toMatchObject({ got: 2, read: 1, ordered: 1, sales: 2500 });
  });
  test("Admin can switch the function off", async () => {
    await switchFunction(admin(), { branch: ROMA, name: "messages", on: false });
    await expect(send()).rejects.toEqual(new NotAllowed());
    await expect(buy(1)).rejects.toEqual(new NotAllowed());
    const frame = async () => (await shopFrames(owner(), [{ id: ROMA, slug: "pizzeria-roma", name: "Roma", status: "active", services: ["tables"], role: "owner" }]))[0].messages;
    expect(await frame()).toBe(false);
    await switchFunction(admin(), { branch: ROMA, name: "messages", on: true });
    expect(await frame()).toBe(true);
  });
  test("the bells of colleagues and of Klopa, not of the person who sent it", async () => {
    const unread = async (who: string) => (await unreadNews(who, [ROMA])).get(ROMA)?.n ?? 0;
    await db.exec("insert into shop_seen (user_id, branch_id, seen_at) select u.id, b.id, now() from users u, branches b where u.username is not null on conflict (user_id, branch_id) do update set seen_at = now()");
    await send();
    expect([await unread(owner()), await unread(manager()), await unread(me["roma.konobar"])]).toEqual([0, 1, 0]);
    expect((await readShopNews(manager(), ROMA)).find((n) => n.kind === "sent")).toMatchObject({ n: 2, fresh: true });
    expect((await readShopNews(owner(), ROMA)).find((n) => n.kind === "sent")).toMatchObject({ fresh: false });
    await buy(5);
    expect((await readNews(admin())).filter((n) => n.href === "/messages").map((n) => [n.title, n.many])).toEqual([["feed.bought", { n: 5, of: "messages" }], ["feed.sentBy", { n: 2, of: "customers" }]]);
  });
  test("the report shows the cost only to the owner", async () => {
    await buy(10); await send();
    await db.exec("update messages set at = now() - interval '2 days'");
    const seen = async (who: string) => (await readReport(who, ROMA, 7, "")).messages;
    const yesterday = await seen(owner()); // the report ends with yesterday
    expect(yesterday).toMatchObject({ sent: 1, cost: 400 });
    expect((await seen(manager())).cost).toBeNull();
  });
});

describe("the customer", () => {
  beforeEach(async () => { await order(ANA, 1); await order(IVO, 1); await send(); });
  test("turns one shop off and on again, and the old message stays", async () => {
    await messages.muteShop(ANA, { slug: "pizzeria-roma", on: true });
    await messages.muteShop(ANA, { slug: "pizzeria-roma", on: true });
    expect((await offers())[0].message!.muted).toBe(true);
    await send();
    expect((await page()).sent[0].got).toBe(1);
    expect(await offers()).toHaveLength(1);
    await messages.muteShop(ANA, { slug: "pizzeria-roma", on: false });
    await send();
    expect(await offers()).toHaveLength(2);
    await expect(messages.muteShop(ANA, { slug: "nema", on: true })).rejects.toEqual(new NotAllowed());
  });
  test("a hidden message disappears, is not counted as opened, and the shop still sees it", async () => {
    const { list } = await messages.readAllMessages(admin(), "");
    await messages.hideMessage(admin(), { id: list[0].id, hidden: true });
    expect(await offers()).toEqual([]);
    await markMySeen(ANA);
    expect((await page()).sent).toMatchObject([{ read: 0 }]);
    await messages.hideMessage(admin(), { id: list[0].id, hidden: false });
    expect(await offers()).toHaveLength(1);
  });
});

describe("Klopa", () => {
  test("sees everything, searches, and gives messages for free", async () => {
    await order(ANA, 1); await buy(10); await send();
    const all = await messages.readAllMessages(admin(), "");
    expect(all).toMatchObject({ income: 4000, sent: 1, got: 1, read: 0, found: 1 });
    expect(all.shops[0]).toMatchObject({ id: ROMA, bought: 10, paid: 4000, sent: 1 });
    expect((await messages.readAllMessages(admin(), "PONOĆI")).found).toBe(1);
    expect((await messages.readAllMessages(admin(), "roma")).found).toBe(1);
    expect((await messages.readAllMessages(admin(), "burek")).found).toBe(0);
    const { left } = await page();
    await messages.setBalance(admin(), form.messageBalance.parse({ branch: ROMA, balance: "5", add: "1" }));
    expect((await page()).left).toBe(left + 5);
    await messages.setBalance(admin(), form.messageBalance.parse({ branch: ROMA, balance: "2" }));
    expect((await page()).left).toBe(2);
    await messages.setBalance(admin(), form.messageBalance.parse({ branch: "00000000-0000-4000-8000-000000000105", balance: "4", add: "1" })); // had none
    expect((await messages.readAllMessages(admin(), "")).income).toBe(4000);
  });
  test("nobody else does it", async () => {
    await order(ANA, 1); await send();
    const { rows: [m] } = await db.query<{ id: string }>("select id from messages");
    for (const work of [messages.readAllMessages(owner(), ""), messages.hideMessage(owner(), { id: m.id, hidden: true }), messages.saveMessagePrices(owner(), [{ from: 1, price: 1 }])]) await expect(work).rejects.toEqual(new NotAllowed());
    await expect(messages.setBalance(owner(), { branch: ROMA, balance: 500, add: false })).rejects.toThrow();
    expect((await page()).left).toBeLessThan(500);
  });
  test("a shop that used all its messages does not get the gift again", async () => {
    await db.exec("update message_stock set left_count = 0");
    await seedMessages(db);
    expect((await page()).left).toBe(0);
  });
});

describe("protection in PostgreSQL", () => {
  async function as(who: string, query: string) {
    let result: { rows: unknown[]; changed: number } = { rows: [], changed: 0 };
    await db.transaction(async (tx) => {
      if (who !== "visitor") await tx.query("select set_config('app.user_id', $1, true)", [me[who]]);
      await tx.exec(`set local role ${who === "visitor" ? "anon" : "app_member"}`);
      const r = await tx.query(query);
      result = { rows: r.rows, changed: r.affectedRows ?? 0 };
      await tx.rollback();
    });
    return result;
  }
  test("a shop never learns who got a message, and visitors see nothing", async () => {
    await order(ANA, 1); await buy(1); await send();
    for (const who of ["roma.vlasnik", "klopa.admin"]) for (const table of ["message_receivers", "muted_shops"]) await expect(as(who, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    for (const table of ["messages", "message_receivers", "message_purchases", "message_stock", "message_prices", "muted_shops"]) await expect(as("visitor", `select * from ${table}`)).rejects.toThrow(/permission denied/);
    const count = async (who: string, table: string) => (await as(who, `select * from ${table}`)).rows.length;
    expect([await count("roma.vlasnik", "message_purchases"), await count("roma.menadzer", "message_purchases"), await count("sonihan.vlasnik", "message_purchases")]).toEqual([1, 0, 0]);
    expect([await count("roma.menadzer", "messages"), await count("roma.konobar", "messages"), await count("sonihan.vlasnik", "messages")]).toEqual([1, 0, 0]);
    expect(await count("roma.menadzer", "message_prices")).toBe(0);
  });
  test("a shop cannot give itself messages or write them past the server", async () => {
    await order(ANA, 1); await send();
    expect((await as("roma.vlasnik", "update message_stock set left_count = 999")).changed).toBe(0);
    expect((await as("roma.vlasnik", "update messages set hidden = true")).changed).toBe(0);
    await expect(as("roma.vlasnik", "update messages set title = 'Drugo'")).rejects.toThrow(/permission denied/);
    await expect(as("roma.vlasnik", `insert into messages (id, branch_id, audience, title, text, user_id) values (gen_random_uuid(), '${ROMA}', 'all', 'Test', 'Tekst poruke', '${owner()}')`)).rejects.toThrow(/permission denied/);
    await expect(as("roma.vlasnik", `insert into message_purchases (id, branch_id, count, price, user_id) values (gen_random_uuid(), '${ROMA}', 100, 0, '${owner()}')`)).rejects.toThrow(/permission denied/);
    await expect(as("roma.vlasnik", `insert into message_prices values (2, 1)`)).rejects.toThrow(/row-level security/);
  });
});

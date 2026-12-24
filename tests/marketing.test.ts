import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect } from "kysely";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { billLines, monthOf, monthPlus } from "@/core/billing";
import { localTime } from "@/core/hours";
import { AD_KINDS, dayOf, plusDays, type AdKind } from "@/core/marketing";
import * as form from "@/core/marketing-input";
import { dish as dishForm } from "@/core/menu-input";
import { readFind, sortShops } from "@/core/find";
import type { TextKey } from "@/i18n/texts";
import { migrate, seed, seedMarketing } from "../scripts/local-db";
import { seedAccounts } from "../scripts/seed-accounts";

/* Places on the home page, protection and free news for favourites, with the real server code. */
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [], get: () => undefined, set: () => {}, delete: () => {} }) }));
const ads = await import("@/server/marketing"), guard = await import("@/server/guard"), { saveDish } = await import("@/server/menu"), { saveDetails } = await import("@/server/manage-shops"), { saveNotice } = await import("@/server/codes"), { replyToReview } = await import("@/server/reviews"), { sendMessage } = await import("@/server/messages");
const { readMyNews } = await import("@/server/customer-news"), { readShopNews } = await import("@/server/shop-news"), { readNews, readOverview } = await import("@/server/overview"), { readReport } = await import("@/server/reports"), { readBilling, switchFunction } = await import("@/server/billing"), { shopFrames } = await import("@/server/shop-frame"), { searchShops } = await import("@/server/shops");
const { NotAllowed, Refused } = await import("@/server/accounts");

const ROMA = "00000000-0000-4000-8000-000000000101", PANONIKA = "00000000-0000-4000-8000-000000000102", HAN = "00000000-0000-4000-8000-000000000103", NANE = "00000000-0000-4000-8000-000000000104", ANA = "00000000-0000-4000-8000-0000000a0001", IVO = "00000000-0000-4000-8000-0000000a0002";
const DAY = 86_400_000, TODAY = localTime(new Date()).day;
let db: PGlite, empty: Blob, me: Record<string, string>, number = 7000;
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedAccounts(db);
  await db.exec(`delete from orders; delete from ad_campaigns; delete from ad_banners;
    insert into users (id, name, email, email_verified) values ('${ANA}', 'Ana Test', 'ana@example.com', true), ('${IVO}', 'Ivo Test', 'ivo@example.com', true);
    insert into customers (user_id, phone, phone_key, offers) values ('${ANA}', '061 555 001', '061555001', true), ('${IVO}', '061 555 002', '061555002', false)`);
  empty = await db.dumpDataDir("none");
}, 60_000);
beforeEach(async () => {
  db = await PGlite.create({ loadDataDir: empty });
  (globalThis as Record<string, unknown>).klopaDb = new Kysely({ dialect: new PGliteDialect({ pglite: db }) });
  me = Object.fromEntries((await db.query<{ username: string; id: string }>("select username, id from users where username is not null")).rows.map((r) => [r.username, r.id]));
}, 30_000);

const refused = (key: TextKey) => new Refused(key), owner = () => me["roma.vlasnik"], manager = () => me["roma.menadzer"], han = () => me["sonihan.vlasnik"], admin = () => me["klopa.admin"];
const page = (who = owner(), branch = ROMA) => ads.readShopMarketing(who, branch), all = (days?: number) => ads.readMarketing(admin(), days);
/** The owner asks with the price that the page shows. */
const ask = async (kind: AdKind, change: Record<string, string> = {}, who = owner()) => {
  const branch = change.branch ?? ROMA, length = Number(change.length ?? 0), once = randomUUID();
  const price = change.price ?? String((await page(who, branch)).kinds.find((k) => k.kind === kind)!.prices?.[length] ?? 0);
  await ads.askAd(who, form.adAsk.parse({ branch, once, adKind: kind, length: String(length), adPos: "1", start: TODAY, ...change, price }));
  return change.once ?? once;
};
const make = async (kind: AdKind, change: Record<string, string> = {}) => { const once = randomUUID(); await ads.saveCampaign(admin(), form.adSave.parse({ once, shop: ROMA, adKind: kind, adPos: "1", start: TODAY, adDays: "7", adPrice: "0", ...change })); return once; };
const change = async (id: string, values: Record<string, string>) => { const c = (await all()).campaigns.find((x) => x.id === id)!; await ads.saveCampaign(admin(), form.adSave.parse({ campaign: id, once: randomUUID(), adKind: c.kind, adPos: String(c.pos), start: dayOf(c.campaign?.from ?? c.want), adDays: String(c.days), adPrice: String(c.price / 100), ...values })); };
const one = async (id: string) => (await all()).campaigns.find((c) => c.id === id)!, ref = (id: string) => ({ id });
const order = (via: string | null, more: { branch?: string; status?: string; total?: number } = {}) => db.query(
  `insert into orders (branch_id, number, kind, channel, source, name, phone, phone_key, status, total, via, created_at) values ($1, $2, 'order', 'pickup', 'guest', 'Test', '061 555 000', '061555000', $3, $4, $5, now())`, [more.branch ?? ROMA, ++number, more.status ?? "completed", more.total ?? 1000, via]);
const freeRide = (on: boolean, branch = ROMA) => db.exec(`update delivery_zones set free_from = ${on ? 3000 : "null"} where branch_id = '${branch}'`);
const reduced = () => db.exec(`update dishes set price = price * 7 / 10, old_price = price where id = (select id from dishes where branch_id = '${ROMA}' and not draft and weekdays is null order by position limit 1)`);
/** A small real JPEG head, enough for the check of the format. */
const JPEG = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 1, 0, 1, 0, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xda, 0, 12]), Buffer.alloc(120, 7)]).toString("base64")}`;

describe("a shop asks", () => {
  test("the owner asks, Klopa approves, and the place is shown", async () => {
    const id = await ask("brand");
    expect((await ads.readShownAds((globalThis as unknown as { klopaDb: never }).klopaDb)).size).toBe(0); // waiting is not shown
    expect((await page()).kinds.find((k) => k.kind === "brand")).toMatchObject({ waiting: { pos: 1 }, live: null });
    expect(await ads.readAdWaiting(admin())).toEqual({ asks: 1, tries: 0 });
    await ads.approveAd(admin(), ref(id));
    expect(await one(id)).toMatchObject({ status: "approved", state: "active", pos: 1, byKlopa: false });
    expect((await page()).kinds.find((k) => k.kind === "brand")).toMatchObject({ waiting: null, live: { pos: 1, state: "active" } });
    expect((await searchShops(readFind({ town: "all" }))).shops.find((s) => s.id === ROMA)!.ads).toEqual({ brand: 1 });
    await expect(ads.approveAd(admin(), ref(id))).rejects.toBeInstanceOf(NotAllowed); // answered already
  });
  test("a refusal has a reason, costs nothing, and the owner hears about it", async () => {
    const id = await ask("brand");
    expect(form.adReject.safeParse({ id, reason_text: " " }).success).toBe(false);
    await ads.rejectAd(admin(), form.adReject.parse({ id, reason_text: "Sačekajte otvaranje." }));
    expect((await page()).history[0]).toMatchObject({ status: "rejected", reason: "Sačekajte otvaranje." });
    expect((await page()).bought).toBe(0);
    expect((await readShopNews(owner(), ROMA)).filter((n) => n.kind === "ad")).toMatchObject([{ yes: false, reason: "Sačekajte otvaranje." }]);
    expect((await readShopNews(manager(), ROMA)).filter((n) => n.kind === "ad")).toEqual([]); // it is about money
    await ask("brand"); // a new request is possible
  });
  test("only the owner, only the own shop, only once, and only with the price that is true", async () => {
    await expect(ask("brand", {}, manager())).rejects.toBeInstanceOf(NotAllowed);
    await expect(ask("brand", {}, me["roma.konobar"])).rejects.toBeInstanceOf(NotAllowed);
    await expect(ask("brand", { branch: ROMA }, han())).rejects.toBeInstanceOf(NotAllowed);
    await expect(ask("brand", {}, admin())).rejects.toBeInstanceOf(NotAllowed); // Klopa makes a campaign instead
    await expect(ask("brand", { price: "1" })).rejects.toEqual(refused("msg.newPrice"));
    await expect(ask("brand", { adPos: "99" })).rejects.toEqual(refused("camp.needPos"));
    await expect(ask("brand", { start: dayOf(Date.now() - DAY) })).rejects.toEqual(refused("camp.needDate"));
    const once = randomUUID();
    await ask("brand", { once });
    await ask("brand", { once }); // a second tap
    expect((await all()).campaigns).toHaveLength(1);
    await expect(ask("brand")).rejects.toEqual(refused("pos.failed"));
  });
  test("a place for an offer needs that offer", async () => {
    await freeRide(false);
    await db.exec(`update dishes set old_price = null where branch_id = '${ROMA}'; update promo_codes set shown = false where branch_id = '${ROMA}'`);
    await expect(ask("delivery")).rejects.toEqual(refused("pos.failed"));
    await expect(ask("deals")).rejects.toEqual(refused("pos.failed"));
    await freeRide(true);
    await reduced();
    const id = await ask("delivery");
    await ask("deals");
    await freeRide(false); // the offer ended before Klopa answered
    await expect(ads.approveAd(admin(), ref(id))).rejects.toEqual(refused("mkt.noOffer"));
  });
  test("a place that is not sold, a switched off function and a hidden shop", async () => {
    await db.exec("update ad_places set selling = false where kind = 'brand'");
    await expect(ask("brand")).rejects.toEqual(refused("mkt.notSold"));
    await switchFunction(admin(), { branch: ROMA, name: "marketing", on: false });
    await expect(ask("featured")).rejects.toBeInstanceOf(NotAllowed);
    expect((await page()).asks).toBe(false);
  });
  test("two shops on one position: the second begins when it is free", async () => {
    const first = await ask("featured"), second = await ask("featured", { branch: PANONIKA });
    await ads.approveAd(admin(), ref(first));
    await ads.approveAd(admin(), ref(second));
    const [a, b] = [await one(first), await one(second)];
    expect(b.state).toBe("scheduled");
    expect(b.campaign!.from).toBe(a.campaign!.to);
    // The other shop is never named to a shop.
    const taken = (await page(han(), HAN)).taken;
    expect(JSON.stringify(taken)).not.toContain(ROMA);
    expect(taken.every((c) => c.branch === "" && c.id === "")).toBe(true);
  });
  test("the same position in another town is free", async () => {
    await make("featured");
    const other = await make("featured", { shop: NANE });
    expect(await one(other)).toMatchObject({ state: "active", pos: 1, town: "sarajevo" });
  });
  test("automatic approval, but never for a banner", async () => {
    await ads.saveAuto(admin(), { on: true });
    expect(await one(await ask("brand"))).toMatchObject({ status: "approved", state: "active" });
    expect((await one(await ask("banner", { banTitle: "Pizza iz peći" }))).status).toBe("pending");
  });
  test("a manager sees results and history, but no prices", async () => {
    await ads.approveAd(admin(), ref(await ask("brand")));
    const m = await page(manager());
    expect(m).toMatchObject({ asks: false, bought: null, taken: [] });
    expect(m.kinds.every((k) => k.prices === null)).toBe(true);
    expect(m.history[0].price).toBeNull();
    await expect(page(me["roma.konobar"])).rejects.toBeInstanceOf(NotAllowed);
    await expect(page(han())).rejects.toBeInstanceOf(NotAllowed);
  });
});

describe("banners", () => {
  const look = { banTitle: "Pizza iz peći", banText: "Tijesto odmara cijeli dan.", banPhoto: JPEG };
  test("the photo is seen only by the shop and Admin until it is approved", async () => {
    const id = await ask("banner", look), banner = (await one(id)).banner!, photo = banner.photo!.split("/").pop()!;
    expect(await ads.readBannerPhoto(photo)).toBeNull();
    expect(await ads.readBannerPhoto(photo, han())).toBeNull();
    expect(await ads.readBannerPhoto(photo, owner())).toBeTruthy();
    expect((await ads.readFront("tuzla")).banners).toEqual([]);
    await ads.approveAd(admin(), ref(id));
    expect(await ads.readBannerPhoto(photo)).toBeTruthy();
    expect((await ads.readFront("tuzla")).banners).toMatchObject([{ title_bs: "Pizza iz peći", slug: "pizzeria-roma" }]);
    expect((await ads.readFront("sarajevo")).banners).toEqual([]);
    expect((await ads.readFront("")).banners).toHaveLength(1); // a visitor without a town sees the starting town
  });
  test("needs a title, a real photo and clean words", async () => {
    const path = (x: Record<string, string>) => form.adAsk.safeParse({ branch: ROMA, once: randomUUID(), adKind: "banner", length: "0", price: "1", adPos: "1", start: TODAY, banTitle: "Naslov", ...x }).error?.issues[0].path[0];
    expect(path({})).toBeUndefined();
    expect(path({ banTitle: "a" })).toBe("banTitle");
    expect(path({ banPhoto: "data:image/png;base64,aaaa" })).toBe("banPhoto");
    expect(path({ banPhoto: `data:image/jpeg;base64,${Buffer.alloc(200).toString("base64")}` })).toBe("banPhoto");
    await expect(ask("banner", { ...look, banText: "Zovite 061 123 456" })).rejects.toMatchObject({ text: "guard.contact" });
    expect((await all()).attempts).toMatchObject([{ kind: "contact", place: "banner", status: "open" }]);
    expect((await all()).campaigns).toEqual([]);
  });
  test("Klopa's own banner: in one town or everywhere, hidden, changed and deleted", async () => {
    await ads.saveOwnBanner(admin(), form.ownBanner.parse({ banTitle: "Spremite sitno", banTown: "" }));
    await ads.saveOwnBanner(admin(), form.ownBanner.parse({ banTitle: "Samo Sarajevo", banTown: "sarajevo", banPhoto: JPEG }));
    expect((await ads.readFront("tuzla")).banners.map((b) => b.title_bs)).toEqual(["Spremite sitno"]);
    expect((await ads.readFront("sarajevo")).banners.map((b) => b.title_bs)).toEqual(["Spremite sitno", "Samo Sarajevo"]);
    const second = (await all()).own[1];
    await ads.saveOwnBanner(admin(), form.ownBanner.parse({ banner: second.id, banTitle: "Novi naslov", banTown: "sarajevo" }));
    const changed = (await all()).own.find((b) => b.title_bs === "Novi naslov")!;
    expect(changed.photo).not.toBeNull(); // the photo stays
    await ads.switchOwnBanner(admin(), { id: changed.id, on: false });
    expect((await ads.readFront("sarajevo")).banners).toHaveLength(1);
    await ads.deleteOwnBanner(admin(), ref(changed.id));
    expect((await all()).own).toHaveLength(1);
    await expect(ads.saveOwnBanner(owner(), form.ownBanner.parse({ banTitle: "Tuđi" }))).rejects.toBeInstanceOf(NotAllowed);
  });
});

describe("Klopa changes campaigns", () => {
  test("a gift, a longer time, another price and position", async () => {
    const id = await make("featured", { adNote: "Poklon za probu" }), before = await one(id);
    expect(before).toMatchObject({ byKlopa: true, price: 0, note: "Poklon za probu", state: "active" });
    await change(id, { adDays: "14", adPos: "2", adPrice: "12,50" });
    const after = await one(id);
    expect(after).toMatchObject({ days: 14, pos: 2, price: 1250 });
    expect(after.campaign!.to).toBe(plusDays(before.campaign!.from, 14));
    expect(JSON.stringify(await page())).not.toContain("Poklon za probu"); // the note is internal
  });
  test("a taken position begins when it is free, and a running one cannot take it", async () => {
    const first = await make("featured"), second = await make("featured", { shop: PANONIKA });
    expect((await one(second)).campaign!.from).toBe((await one(first)).campaign!.to);
    await expect(change(first, { adDays: "10" })).rejects.toEqual(refused("pos.busyNow"));
    await expect(make("featured", { shop: HAN, adPos: "99" })).rejects.toEqual(refused("camp.needPos"));
    await expect(make("featured", { shop: "00000000-0000-4000-8000-000000000105" })).rejects.toEqual(refused("camp.needVenue")); // not on the home page
  });
  test("a request that is approved with changes", async () => {
    const id = await ask("brand");
    await change(id, { adDays: "3", adPrice: "5" });
    expect(await one(id)).toMatchObject({ status: "approved", days: 3, price: 500, byKlopa: false });
  });
  test("pause keeps the days, resume gives them back", async () => {
    const id = await make("featured");
    await db.exec("update ad_campaigns set from_at = now() - interval '2 days', to_at = now() + interval '5 days'");
    const end = (await one(id)).campaign!.to;
    await ads.pauseAd(admin(), { id, on: true });
    expect((await searchShops(readFind({ town: "all" }))).shops.find((s) => s.id === ROMA)!.ads).toEqual({}); // not shown
    await db.exec("update ad_campaigns set paused_at = paused_at - interval '1 day'");
    await ads.pauseAd(admin(), { id, on: false });
    const c = await one(id);
    expect(c.state).toBe("active");
    expect(Math.abs(c.campaign!.to - end - DAY)).toBeLessThan(10_000);
    await expect(ads.pauseAd(admin(), { id, on: false })).rejects.toBeInstanceOf(NotAllowed);
  });
  test("two shops change their positions", async () => {
    const a = await make("featured"), b = await make("featured", { shop: PANONIKA, adPos: "2" });
    await ads.moveAd(admin(), { id: a, adPos: 2 });
    expect([(await one(a)).pos, (await one(b)).pos]).toEqual([2, 1]);
  });
  test("a stopped campaign is gone at once, but stays on the invoice", async () => {
    const id = await make("brand", { adPrice: "19" });
    await ads.stopAd(admin(), ref(id));
    expect((await one(id)).state).toBe("stopped");
    expect((await page()).bought).toBe(1900);
    await expect(change(id, { adDays: "30" })).rejects.toBeInstanceOf(NotAllowed);
  });
  test("nobody else", async () => {
    const id = await make("brand");
    for (const who of [owner(), manager(), me["roma.konobar"]]) {
      await expect(ads.readMarketing(who)).rejects.toBeInstanceOf(NotAllowed);
      await expect(ads.stopAd(who, ref(id))).rejects.toBeInstanceOf(NotAllowed);
      await expect(ads.saveAuto(who, { on: true })).rejects.toBeInstanceOf(NotAllowed);
      await expect(guard.saveWords(who, { words: ["pizza"] })).rejects.toThrow();
      await expect(guard.allowAds(who, { branch: ROMA })).rejects.toThrow();
    }
  });
});

describe("settings", () => {
  test("prices, places and the order of rows", async () => {
    const p = await all(), values: Record<string, string> = { days0: "5", days1: "10", days2: "20", "town.tuzla.0": "50", "town.tuzla.1": "60", "town.tuzla.2": "70" };
    for (const k of AD_KINDS) { values[`slots.${k}`] = "2"; values[`price.${k}.0`] = "10"; values[`price.${k}.1`] = "15,50"; values[`price.${k}.2`] = "20"; if (k !== "deals") values[`sell.${k}`] = "on"; }
    expect(p.list.days).toEqual([7, 14, 30]);
    await ads.saveAdPrices(admin(), form.adPrices.parse(values));
    const m = await page();
    expect(m.days).toEqual([5, 10, 20]);
    expect(m.kinds.find((k) => k.kind === "banner")!.prices).toEqual([5000, 6000, 7000]);
    expect(m.kinds.find((k) => k.kind === "brand")).toMatchObject({ prices: [1000, 1550, 2000], slots: 2, selling: true });
    expect(m.kinds.find((k) => k.kind === "deals")!.selling).toBe(false);
    const path = (x: Record<string, string>) => form.adPrices.safeParse({ ...values, ...x }).error?.issues[0].path[0];
    expect([path({ days1: "5" }), path({ "slots.brand": "0" }), path({ "price.deals.1": "abc" }), path({ "town.tuzla.2": "" })]).toEqual(["adLengths", "adSlots", "adPriceList", "adPriceList"]);
    await ads.moveRowOf(admin(), { town: "tuzla", row: "deals", to: 1 });
    expect((await ads.readFront("tuzla")).rows[0]).toBe("deals");
    expect((await ads.readFront("sarajevo")).rows[0]).not.toBe("deals");
    await ads.sameRows(admin(), { town: "tuzla" });
    expect((await ads.readFront("sarajevo")).rows[0]).toBe("deals");
  });
  test("the starting town", async () => {
    await make("banner", { banTitle: "Roma" });
    await make("banner", { shop: NANE, banTitle: "Nane" });
    await ads.saveGuestTown(admin(), form.guestTown.parse({ guestTown: "sarajevo" }));
    expect((await ads.readFront("")).banners.map((b) => b.title_bs)).toEqual(["Nane"]);
    await ads.saveGuestTown(admin(), form.guestTown.parse({ guestTown: "" }));
    expect((await ads.readFront("")).banners.map((b) => b.title_bs).sort()).toEqual(["Nane", "Roma"]); // the first one of every town
  });
});

describe("the home page and results", () => {
  test("a featured shop is first in the list, by position", async () => {
    await make("featured", { shop: PANONIKA, adPos: "2" });
    await make("featured", { shop: HAN });
    const { shops } = await searchShops(readFind({ town: "all" })), sorted = sortShops(shops.map((s) => ({ ...s, until: "23:00" })), "top").map((s) => s.id);
    expect(sorted.slice(0, 2)).toEqual([HAN, PANONIKA]);
  });
  test("only places that are shown are counted", async () => {
    await make("brand");
    const seen = (what: "views" | "clicks", places: string) => ads.countSeen(form.adSeen.parse({ what, places }));
    await seen("views", "pizzeria-roma:brand,pizzeria-roma:banner,soni-han:brand");
    await seen("views", "pizzeria-roma:brand");
    await seen("clicks", "pizzeria-roma:brand");
    await order("brand", { total: 1500 });
    await order("brand", { status: "cancelled" });
    await order(null);
    expect((await page()).kinds.find((k) => k.kind === "brand")!.result).toEqual({ views: 2, clicks: 1, orders: 1, value: 1500 });
    expect((await db.query("select 1 from ad_counts")).rows).toHaveLength(1);
    expect(ads.resultIn(await all(), "brand", TODAY, TODAY)).toEqual({ views: 2, clicks: 1, orders: 1, value: 1500 });
    for (const bad of ["", "x:nothing", "a b:brand"]) expect(form.adSeen.safeParse({ what: "views", places: bad }).success).toBe(false);
  });
  test("the report shows the cost to the owner and not to the manager", async () => {
    await make("brand", { adPrice: "70" });
    await db.exec("update ad_campaigns set from_at = now() - interval '9 days', to_at = now() - interval '2 days'");
    await order("brand");
    await db.exec("update orders set created_at = now() - interval '3 days'");
    const row = async (who: string) => (await readReport(who, ROMA, 30, "")).ads.find((a) => a.kind === "brand");
    expect(await row(owner())).toMatchObject({ had: true, cost: 7000, n: 1, value: 1000 });
    expect(await row(manager())).toMatchObject({ cost: null, n: 1 });
  });
  test("it is on the bill of the month, a gift is not, and Admin sees the income", async () => {
    await make("brand", { adPrice: "19" });
    await make("featured");
    const bill = await readBilling(owner(), ROMA), month = monthOf(TODAY), places = (m: string) => billLines({ ...bill.plan, freeUntil: `${monthPlus(month, 2)}-01` }, bill.plan.lines, bill.prices, m).filter((l) => l.kind === "ad");
    expect(places(month)).toEqual([{ kind: "ad", place: "brand", count: 7, on: TODAY, amount: 1900 }]); // also in a free month
    expect(places(monthPlus(month, 1))).toEqual([]);
    expect((await readOverview(admin(), 30)).promo).toBeGreaterThanOrEqual(1900);
  });
});

describe("protection", () => {
  const dish = async (values: Record<string, unknown>) => { const { rows: [d] } = await db.query<{ id: string; category_id: string; name_bs: string; price: number }>(`select id, category_id, name_bs, price from dishes where branch_id = '${ROMA}' and not draft and weekdays is null order by position limit 1`); return saveDish(owner(), dishForm.parse({ branch: ROMA, id: d.id, category: d.category_id, name: d.name_bs, name_en: "", description_bs: "", description_en: "", highlight: "", highlight_en: "", price: String(d.price / 100), old_price: "", allergens: [], labels: [], ...values }) as never); };
  const tries = async () => (await all()).attempts.map((a) => [a.kind, a.place, a.times]);
  test("texts that advertise past Klopa are refused and recorded", async () => {
    await expect(dish({ description_bs: "Zovite 061 123 456" })).rejects.toMatchObject({ text: "guard.contact" });
    await expect(dish({ description_bs: "Zovite 061 123 456" })).rejects.toBeInstanceOf(Refused);
    await expect(dish({ name: "Pizza popust 20%" })).rejects.toMatchObject({ text: "guard.promo" });
    await expect(saveNotice(owner(), { branch: ROMA, notice: "Pišite na roma@example.com", notice_en: "", place: "both" })).rejects.toBeInstanceOf(Refused);
    await expect(replyToReview(owner(), { branch: ROMA, id: randomUUID(), reply: "www.roma.ba" } as never)).rejects.toBeInstanceOf(Refused);
    await expect(sendMessage(owner(), { branch: ROMA, once: randomUUID(), who: "all", msgTitle: "Novo", msgText: "Zovite 061 123 456", msgCode: "" } as never)).rejects.toBeInstanceOf(Refused);
    expect((await tries()).sort()).toEqual([["contact", "dish", 2], ["contact", "message", 1], ["contact", "notice", 1], ["contact", "reply", 1], ["promo", "dish", 1]]);
    expect(await ads.readAdWaiting(admin())).toMatchObject({ tries: 5 });
    expect((await readNews(admin())).filter((n) => n.title === "feed.abuse")).toHaveLength(5);
  });
  test("a name with promotion, and a normal one", async () => {
    const save = (name: string) => saveDetails(owner(), { branch: ROMA, name, address: "Turalibegova 12", phone: "035 555 010", description_bs: "Pizza iz peći.", description_en: "" } as never);
    await expect(save("Roma besplatna dostava")).rejects.toMatchObject({ text: "guard.promo" });
    await save("Pizzeria Roma");
    expect(await tries()).toEqual([["promo", "name", 1]]);
  });
  test("a false old price is refused and recorded", async () => {
    await expect(dish({ old_price: "99" })).rejects.toMatchObject({ code: "KL030" });
    expect(await tries()).toEqual([["price", "dish", 1]]);
  });
  test("own words of Klopa", async () => {
    await guard.saveWords(admin(), form.guardWords.parse({ words: "Glovo\nkonkurencija" }));
    await expect(dish({ description_bs: "Naručite i na GLOVO." })).rejects.toMatchObject({ text: "guard.word", n: "glovo" });
    expect(form.guardWords.safeParse({ words: "ab" }).success).toBe(false);
  });
  test("a stopped shop loses its places and cannot ask or send, until it is allowed again", async () => {
    await make("brand");
    await expect(dish({ description_bs: "Zovite 061 123 456" })).rejects.toBeInstanceOf(Refused);
    await guard.answerAttempt(admin(), { id: (await all()).attempts[0].id, answer: "stopped" });
    expect((await searchShops(readFind({ town: "all" }))).shops.find((s) => s.id === ROMA)!.ads).toEqual({});
    expect(await page()).toMatchObject({ blocked: true, asks: false });
    await expect(ask("featured")).rejects.toBeInstanceOf(NotAllowed);
    await db.exec(`insert into message_stock (branch_id, left_count) values ('${ROMA}', 5) on conflict (branch_id) do update set left_count = 5`);
    await expect(sendMessage(owner(), { branch: ROMA, once: randomUUID(), who: "all", msgTitle: "Vikend", msgText: "Dobro došli.", msgCode: "" } as never)).rejects.toBeInstanceOf(NotAllowed);
    expect((await readShopNews(owner(), ROMA)).filter((n) => n.kind === "warned")).toMatchObject([{ answer: "stopped" }]);
    await guard.allowAds(admin(), { branch: ROMA });
    expect((await searchShops(readFind({ town: "all" }))).shops.find((s) => s.id === ROMA)!.ads).toEqual({ brand: 1 });
  });
  test("a warning goes to the shop, an ignored attempt does not", async () => {
    await expect(dish({ description_bs: "Zovite 061 123 456" })).rejects.toBeInstanceOf(Refused);
    await expect(dish({ name: "Pizza popust 20%" })).rejects.toBeInstanceOf(Refused);
    const [a, b] = (await all()).attempts;
    await guard.answerAttempt(admin(), { id: a.id, answer: "warned" });
    await guard.answerAttempt(admin(), { id: b.id, answer: "ignored" });
    expect((await readShopNews(owner(), ROMA)).filter((n) => n.kind === "warned")).toHaveLength(1);
    await expect(guard.answerAttempt(admin(), { id: a.id, answer: "stopped" })).rejects.toBeInstanceOf(NotAllowed);
  });

  // ---------- Free news for favourites ----------
  const love = (...who: string[]) => db.exec(who.map((w) => `insert into favourites (user_id, branch_id) values ('${w}', '${ROMA}')`).join(";")), cheaper = async () => { const { rows: [d] } = await db.query<{ price: number }>(`select price from dishes where branch_id = '${ROMA}' and not draft and weekdays is null order by position limit 1`); return dish({ price: String(Math.round(d.price * 0.7) / 100).replace(".", ","), old_price: String(d.price / 100) }); };
  const news = async (who = ANA) => (await readMyNews({ id: who, seenAt: new Date(0) } as never)).filter((n) => n.alert);
  test("a new discount is told to those who have the shop as a favourite and want offers", async () => {
    await db.exec(`update dishes set old_price = null where branch_id = '${ROMA}'`);
    await love(ANA, IVO);
    expect(await cheaper()).toBe(1); // Ivo does not want offers
    expect(await news()).toMatchObject([{ alert: { slug: "pizzeria-roma", dish: { old_price: expect.any(Number) } } }]);
    expect(await news(IVO)).toEqual([]);
    expect((await page()).alerts).toMatchObject([{ kind: "sale", n: 1 }]);
    expect((await readShopNews(owner(), ROMA)).filter((n) => n.kind === "told")).toMatchObject([{ about: "sale", n: 1 }]);
    await db.exec(`update dishes set old_price = null where branch_id = '${ROMA}'`);
    expect(await news()).toEqual([]); // an offer that is over is not shown
    expect(await cheaper()).toBe(0); // not again so soon
  });
  test("a small discount, switched off alerts and a muted shop bring no news", async () => {
    await db.exec(`update dishes set old_price = null where branch_id = '${ROMA}'`);
    await love(ANA);
    await ads.saveAlertRules(admin(), form.alertRules.parse({ alertDays: "7", alertCut: "10" }));
    expect(await cheaper()).toBe(0);
    await db.exec(`update dishes set old_price = null where branch_id = '${ROMA}'; insert into muted_shops (user_id, branch_id) values ('${ANA}', '${ROMA}')`);
    await ads.saveAlertRules(admin(), form.alertRules.parse({ alertsOn: "1", alertDays: "7", alertCut: "10" }));
    expect(await cheaper()).toBe(0);
    for (const bad of [{ alertDays: "0", alertCut: "10" }, { alertDays: "7", alertCut: "91" }, { alertDays: "", alertCut: "10" }]) expect(form.alertRules.safeParse(bad).success).toBe(false);
  });
});

describe("what PostgreSQL allows", () => {
  const TABLES = ["ad_settings", "ad_places", "ad_towns", "ad_banners", "ad_campaigns", "ad_counts", "ad_blocks", "ad_attempts", "favourite_alerts", "favourite_alert_receivers"];
  const as = (who: string | null, query: string) => db.transaction(async (tx) => { if (who) { await tx.query("select set_config('app.user_id', $1, true)", [who]); await tx.exec("set local role app_member"); } else await tx.exec("set local role anon"); return (await tx.query(query)).rows; });
  test("every table has row-level security", async () => {
    expect((await db.query(`select relname from pg_class where relname in (${TABLES.map((x) => `'${x}'`).join()}) and not relrowsecurity`)).rows).toEqual([]);
  });
  test("a visitor sees only what the home page needs", async () => {
    await make("banner", { banTitle: "Prikazan" });
    await ask("banner", { branch: PANONIKA, banTitle: "Čeka" });
    expect(await as(null, "select title_bs from ad_banners")).toEqual([{ title_bs: "Prikazan" }]);
    for (const table of ["ad_places", "ad_campaigns", "ad_counts", "ad_blocks", "ad_attempts", "favourite_alerts", "favourite_alert_receivers"]) await expect(as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    for (const column of ["select words from ad_settings", "select auto from ad_settings", "select banner_prices from ad_towns"]) await expect(as(null, column)).rejects.toThrow(/permission denied/);
    for (const write of ["update ad_settings set auto = true", "delete from ad_banners", "insert into ad_towns (city_id) values ('tuzla')"]) await expect(as(null, write)).rejects.toThrow(/permission denied/);
  });
  test("campaigns: the owner reads the own ones without the note, a manager and another shop none", async () => {
    await make("brand");
    const read = (who: string) => as(who, "select id from ad_campaigns");
    expect([(await read(owner())).length, (await read(manager())).length, (await read(han())).length, (await read(admin())).length]).toEqual([1, 0, 0, 1]);
    await expect(as(owner(), "select note from ad_campaigns")).rejects.toThrow(/permission denied/);
    await as(owner(), "update ad_campaigns set price = 0, days = 365");
    expect((await all()).campaigns[0].days).toBe(7);
    await expect(as(owner(), `insert into ad_campaigns (branch_id, kind, pos, days, price, want_at) values ('${ROMA}', 'featured', 1, 7, 0, now())`)).rejects.toThrow(/row-level security/);
  });
  test("attempts, stops, counts and settings are not for the shop to change", async () => {
    await db.exec(`insert into ad_attempts (branch_id, kind, place, text) values ('${ROMA}', 'contact', 'dish', 'x'); insert into ad_blocks (branch_id) values ('${ROMA}'); insert into ad_counts (branch_id, day, kind, views) values ('${ROMA}', current_date, 'brand', 5)`);
    expect(await as(owner(), "select id from ad_attempts")).toEqual([]); // open ones only Klopa sees
    expect(await as(owner(), "select branch_id from ad_blocks")).toHaveLength(1);
    expect(await as(han(), "select branch_id from ad_blocks")).toEqual([]);
    expect(await as(han(), "select * from ad_counts")).toEqual([]);
    expect(await as(me["roma.konobar"], "select * from ad_counts")).toEqual([]);
    await as(owner(), "delete from ad_blocks");
    expect((await db.query("select 1 from ad_blocks")).rows).toHaveLength(1);
    for (const table of ["ad_settings", "ad_places", "ad_towns"]) expect(await as(owner(), `select * from ${table}`)).toEqual([]);
    for (const write of ["update ad_counts set views = 9", `insert into ad_attempts (branch_id, kind, place, text) values ('${ROMA}', 'contact', 'dish', 'x')`, `insert into favourite_alerts (branch_id, kind) values ('${ROMA}', 'sale')`]) await expect(as(owner(), write)).rejects.toThrow(/permission denied/);
    for (const who of [owner(), admin()]) await expect(as(who, "select * from favourite_alert_receivers")).rejects.toThrow(/permission denied/);
  });
});

test("the invented places: 7 gifts, a request that waits, and the seed can run twice", async () => {
  await seedMarketing(db);
  await seedMarketing(db);
  const m = await all();
  expect([m.campaigns.length, m.campaigns.filter((c) => c.status === "pending").length, m.own.length]).toEqual([8, 1, 1]);
  expect(m.campaigns.filter((c) => c.status === "approved").filter((c) => c.price || !c.fits).map((c) => [c.slug, c.kind])).toEqual([]);
  expect((await shopFrames(owner(), [{ id: ROMA, slug: "pizzeria-roma", name: "Roma", status: "active", services: ["pickup"], role: "owner" }]))[0].marketing).toBe(true);
});

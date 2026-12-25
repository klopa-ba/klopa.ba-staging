import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import type { z } from "zod";
import { dayPlus } from "@/core/hours";
import * as rules from "@/core/marketing";
import { AD_KINDS, type AdKind, type AdList, type Campaign, type Triple } from "@/core/marketing";
import { bannerTexts, type adAsk, type adMove, type adPause, type adPrices, type adRef, type adReject, type adSave, type adSeen, type alertRules, type autoSwitch, type BannerLook, type bannerSwitch, type guestTown, type ownBanner, type rowMove, type townRef } from "@/core/marketing-input";
import { formatMoney } from "@/core/menu";
import { RESULT_DAYS as MESSAGE_DAYS } from "@/core/messages";
import { asMember, asSystem, asVisitor, systemDb } from "@/db";
import { NotAllowed, Refused, writeLog } from "./accounts";
import { readShopOffers, toldBy } from "./alerts";
import { checkTexts } from "./guard";
import { logForShop, type Tx } from "./menu";

/* Paid places on the home page. The rules without a database are in src/core/marketing.ts.
   PostgreSQL shows campaigns only to the owner and Admin. A shop asks through this file, which first checks who asks. Other shops are never named to a shop. */

const time = (d: Date | null) => d?.getTime() ?? null;
/** Everything that changes who stands where waits here, so two people never give the same position twice. */
const lock = (tx: Tx) => sql`select pg_advisory_xact_lock(20270108)`.execute(tx);
async function onlyAdmin(tx: Tx) {
  if (!(await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx)).rows[0].ok) throw new NotAllowed();
}

// ---------- Reading. These need all rights, so call them inside asSystem after checking the person ----------
async function readList(tx: Tx): Promise<AdList & { settings: Settings }> {
  const s = await tx.selectFrom("ad_settings").select(["days", "auto", "guest_town", "rows", "alerts_on", "alert_days", "alert_cut", "words"]).executeTakeFirstOrThrow();
  const places = await tx.selectFrom("ad_places").selectAll().execute(), towns = await tx.selectFrom("ad_towns").select(["city_id", "banner_prices"]).where("banner_prices", "is not", null).execute();
  return {
    days: s.days as Triple, settings: s, banners: Object.fromEntries(towns.map((x) => [x.city_id, x.banner_prices as Triple])),
    places: Object.fromEntries(places.map((p) => [p.kind, { selling: p.selling, slots: p.slots, prices: p.prices as Triple }])) as AdList["places"],
  };
}
type Settings = { days: number[]; auto: boolean; guest_town: string | null; rows: string[]; alerts_on: boolean; alert_days: number; alert_cut: number; words: string[] };

/** What was asked or approved, kept beside the campaign, which may change later. */
const terms = (pos: number, days: number, price: number) => JSON.stringify({ pos, days, price });
const rowsOf = (tx: Tx) => tx.selectFrom("ad_campaigns as c").innerJoin("branches as b", "b.id", "c.branch_id").innerJoin("cities as t", "t.id", "b.city_id").leftJoin("ad_banners as x", "x.id", "c.banner_id")
  .select(["c.id", "c.branch_id", "c.kind", "c.pos", "c.days", "c.price", "c.want_at", "c.status", "c.asked_at", "c.answered_at", "c.from_at", "c.to_at", "c.paused_at", "c.stopped_at", "c.by_klopa", "c.note", "c.reason", "c.banner_id",
    "b.name as shop", "b.slug", "b.color", "b.logo_text", "b.city_id", "t.name as town_name", "x.title_bs", "x.title_en", "x.text_bs", "x.text_en", "x.art", "x.color as banner_color", sql<boolean>`x.photo is not null`.as("photo")]);
type Row = Awaited<ReturnType<ReturnType<typeof rowsOf>["execute"]>>[number];
export type Banner = { id: string; title_bs: string; title_en: string; text_bs: string; text_en: string; art: string; color: string; /** Web address of the photo. */ photo: string | null };
export const bannerPhoto = (id: string) => `/api/v1/banners/${id}`;
const bannerOf = (r: Row): Banner | null => (r.banner_id ? { id: r.banner_id, title_bs: r.title_bs!, title_en: r.title_en!, text_bs: r.text_bs!, text_en: r.text_en!, art: r.art!, color: r.banner_color!, photo: r.photo ? bannerPhoto(r.banner_id) : null } : null);
/** Only for approved ones. */
const campaignOf = (r: Row): Campaign => ({ id: r.id, branch: r.branch_id, town: r.city_id, kind: r.kind as AdKind, pos: r.pos, from: time(r.from_at)!, to: time(r.to_at)!, pausedAt: time(r.paused_at), stopped: Boolean(r.stopped_at) });
/** Everything that still holds a position. */
const running = async (tx: Tx) => (await rowsOf(tx).where("c.status", "=", "approved").where("c.stopped_at", "is", null).where((e) => e.or([e("c.to_at", ">", new Date()), e("c.paused_at", "is not", null)])).execute()).map(campaignOf);

/** Views, clicks and orders of one shop, for every kind. */
async function resultsOf(tx: Tx, from: Date, to: Date, branch: string) {
  const seen = await sql<{ kind: AdKind; views: string; clicks: string }>`select kind, sum(views) as views, sum(clicks) as clicks from ad_counts where branch_id = ${branch} and day >= (${from}::timestamptz at time zone 'Europe/Sarajevo')::date and day <= ((${to}::timestamptz - interval '1 second') at time zone 'Europe/Sarajevo')::date group by kind`.execute(tx);
  const sold = await sql<{ via: AdKind; n: string; value: string }>`select via, count(*) as n, sum(total) as value from orders where via is not null and branch_id = ${branch} and status = 'completed' and created_at >= ${from} and created_at < ${to} group by via`.execute(tx);
  return Object.fromEntries(AD_KINDS.map((k) => { const s = seen.rows.find((x) => x.kind === k), o = sold.rows.find((x) => x.via === k); return [k, { views: Number(s?.views ?? 0), clicks: Number(s?.clicks ?? 0), orders: Number(o?.n ?? 0), value: Number(o?.value ?? 0) }]; })) as Record<AdKind, AdResult>;
}
export type AdResult = { views: number; clicks: number; orders: number; value: number };
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

// ---------- The home page ----------
/** Banners, the order of the rows and whose places are shown. `town` is empty for a visitor without a town. */
export const readFront = (town: string) =>
  asVisitor(async (db) => {
    const s = await db.selectFrom("ad_settings").select(["guest_town", "rows"]).executeTakeFirstOrThrow(), at = town || s.guest_town || "";
    const own = at ? await db.selectFrom("ad_towns").select("rows").where("city_id", "=", at).executeTakeFirst() : undefined, { rows: ads } = await sql<{ banner_id: string | null; pos: number; slug: string; city_id: string; position: number }>`select a.banner_id, a.pos, b.slug, b.city_id, t.position
      from private.shown_ads() a join branches b on b.id = a.branch_id join cities t on t.id = b.city_id where a.kind = 'banner' order by a.pos, t.position`.execute(db);
    const paid = at ? ads.filter((a) => a.city_id === at) : ads.filter((a, i) => ads.findIndex((x) => x.city_id === a.city_id) === i);
    const all = await db.selectFrom("ad_banners").select(["id", "branch_id", "city_id", "title_bs", "title_en", "text_bs", "text_en", "art", "color", sql<boolean>`photo is not null`.as("photo")]).orderBy("created_at").orderBy("id").execute();
    const look = ({ id, title_bs, title_en, text_bs, text_en, art, color, photo }: (typeof all)[number]): Banner => ({ id, title_bs, title_en, text_bs, text_en, art, color, photo: photo ? bannerPhoto(id) : null });
    const klopa = all.filter((b) => !b.branch_id && (!b.city_id || b.city_id === at));
    return { at, rows: rules.rowOrder(own?.rows ?? s.rows), banners: [...paid.flatMap((a) => { const b = all.find((x) => x.id === a.banner_id); return b ? [{ ...look(b), slug: a.slug as string | null }] : []; }), ...klopa.map((b) => ({ ...look(b), slug: null as string | null }))] };
  });
export type Front = Awaited<ReturnType<typeof readFront>>;
/** Paid places of the shops in a list, with their positions. */
export async function readShownAds(db: Tx) {
  const { rows } = await sql<{ branch_id: string; kind: AdKind; pos: number }>`select branch_id, kind, pos from private.shown_ads()`.execute(db), by = new Map<string, Partial<Record<AdKind, number>>>();
  for (const r of rows) by.set(r.branch_id, { ...by.get(r.branch_id), [r.kind]: r.pos });
  return by;
}
/** A photo of a banner that visitors see, or that this person may see. */
export const readBannerPhoto = async (id: string, me?: string) => {
  const read = (db: Tx) => db.selectFrom("ad_banners").select("photo").where("id", "=", id).executeTakeFirst();
  return (await asVisitor(read))?.photo ?? (me ? (await asMember(me, read))?.photo : undefined) ?? null;
};

/** Only places that are shown now are counted, so nobody can invent other ones. */
export async function countSeen(d: z.output<typeof adSeen>) {
  const slugs = [...new Set(d.places.map((p) => p.slug))], shown = await asVisitor(async (db) => (await sql<{ branch_id: string; kind: string; slug: string }>`select a.branch_id, a.kind, b.slug from private.shown_ads() a join branches b on b.id = a.branch_id where b.slug in (${sql.join(slugs)})`.execute(db)).rows);
  const list = shown.filter((s) => d.places.some((p) => p.slug === s.slug && p.kind === s.kind)), day = rules.dayOf(Date.now());
  if (list.length) await systemDb().insertInto("ad_counts").values(list.map((s) => ({ branch_id: s.branch_id, kind: s.kind, day, [d.what]: 1 }))).onConflict((c) => c.columns(["branch_id", "day", "kind"]).doUpdateSet((e) => ({ [d.what]: e(`ad_counts.${d.what}`, "+", 1) }))).execute();
}

// ---------- The shop ----------
/** What this person may do here. Klopa looks at the page of a shop, but does not ask for it. */
async function rights(tx: Tx, branch: string) {
  const { rows } = await sql<{ manages: boolean; admin: boolean; owner: boolean; blocked: boolean; open: boolean; town: string; town_name: string }>`select private.manages_branch(b.id) as manages, private.is_admin() as admin, private.is_owner(b.business_id) as owner,
    exists (select 1 from ad_blocks x where x.branch_id = b.id) as blocked, b.status = 'active' and b.listed and private.has_function(b.id, 'marketing') as open, b.city_id as town, t.name as town_name from branches b join cities t on t.id = b.city_id where b.id = ${branch}`.execute(tx);
  if (!rows[0]?.manages) throw new NotAllowed();
  return rows[0];
}
/** Other shops in the way are only "somebody", so their names do not reach the page. */
const hidden = (c: Campaign, branch: string): Campaign => ({ ...c, id: c.branch === branch ? c.id : "", branch: c.branch === branch ? "me" : "" });

/** The page of a shop. Only the owner gets prices, because managers do not see what Klopa costs. */
export const readShopMarketing = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    const r = await rights(tx, branch), now = Date.now(), money = r.owner || r.admin;
    const alerts = await tx.selectFrom("favourite_alerts").select(["id", "at", "kind"]).where("branch_id", "=", branch).orderBy("at", "desc").limit(5).execute(), told = await toldBy(tx, alerts.map((a) => a.id));
    return asSystem(tx, async () => {
      const list = await readList(tx), offers = (await readShopOffers(tx, [branch])).get(branch)!, taken = (await running(tx)).filter((c) => c.town === r.town), results = await resultsOf(tx, daysAgo(rules.RESULT_DAYS), new Date(), branch);
      const own = await rowsOf(tx).where("c.branch_id", "=", branch).orderBy("c.asked_at", "desc").limit(60).execute(), month = rules.dayOf(now).slice(0, 7);
      const kinds = AD_KINDS.map((kind) => {
        const mine = own.filter((x) => x.kind === kind), live = mine.filter((x) => x.status === "approved").map((x) => ({ x, c: campaignOf(x) })).filter((x) => rules.isLive(x.c, now)).sort((a, b) => a.c.from - b.c.from)[0], waiting = mine.find((x) => x.status === "pending");
        return { kind, selling: list.places[kind].selling, slots: list.places[kind].slots, fits: rules.fits(offers, kind), prices: r.owner ? [0, 1, 2].map((n) => rules.priceOf(list, kind, n, r.town)) : null, result: results[kind],
          waiting: waiting ? { days: waiting.days, pos: waiting.pos } : null, live: live ? { pos: live.c.pos, from: live.c.from, end: rules.endOf(live.c, now), state: rules.stateOf(live.c, now) } : null,
          banner: kind === "banner" ? bannerOf(waiting ?? live?.x ?? mine[0] ?? ({} as Row)) : null, wasUsed: mine.some((x) => x.status === "approved") };
      });
      return {
        now, town: r.town, townName: r.town_name, auto: list.settings.auto, blocked: r.blocked, open: r.open && !r.blocked, asks: r.owner && r.open && !r.blocked, money, days: list.days, kinds, taken: r.owner ? taken.map((c) => hidden(c, branch)) : [],
        alertRules: { on: list.settings.alerts_on, days: list.settings.alert_days, cut: list.settings.alert_cut }, alerts: alerts.map((a) => ({ id: a.id, at: a.at.getTime(), kind: a.kind as "delivery" | "sale", n: told.get(a.id) ?? 0 })),
        bought: money ? own.filter((x) => x.status === "approved" && rules.dayOf(time(x.answered_at)!).slice(0, 7) === month).reduce((n, x) => n + x.price, 0) : null,
        history: own.map((x) => ({ id: x.id, kind: x.kind as AdKind, pos: x.pos, days: x.days, price: money ? x.price : null, at: x.asked_at.getTime(), status: x.status as "pending" | "approved" | "rejected", state: x.status === "approved" ? rules.stateOf(campaignOf(x), now) : null, from: time(x.from_at), to: time(x.to_at), reason: x.reason, byKlopa: x.by_klopa })),
      };
    });
  });
export type ShopMarketing = Awaited<ReturnType<typeof readShopMarketing>>;

/** Saves the look as a new banner. `old` gives the photo when no new one was chosen. Needs all rights or Admin. */
async function saveLook(tx: Tx, d: BannerLook, at: { branch?: string; city?: string | null; old?: string | null }) {
  const before = at.old ? await tx.selectFrom("ad_banners").select(["photo", "active", "created_at"]).where("id", "=", at.old).executeTakeFirst() : undefined, id = randomUUID();
  await tx.insertInto("ad_banners").values({
    id, branch_id: at.branch ?? null, city_id: at.city ?? null, title_bs: d.banTitle, title_en: d.banTitleEn, text_bs: d.banText, text_en: d.banTextEn, art: d.banArt, color: d.banColor, photo: d.banPhoto ?? (d.noPhoto ? null : before?.photo ?? null),
    ...(before ? { active: before.active, created_at: before.created_at } : {}),
  }).execute();
  return id;
}
/** A banner that no campaign uses any more. */
const dropLook = (tx: Tx, id: string | null) => (id ? tx.deleteFrom("ad_banners").where("id", "=", id).where((e) => e.not(e.exists(e.selectFrom("ad_campaigns").select("ad_campaigns.id").whereRef("ad_campaigns.banner_id", "=", "ad_banners.id")))).execute() : undefined);

/** The owner asks. Nothing is paid until Klopa approves. A second tap does not make a second request. */
export async function askAd(me: string, d: z.output<typeof adAsk>) {
  if (d.adKind === "banner") await checkTexts(me, d.branch, "banner", bannerTexts(d));
  await asMember(me, async (tx) => {
    const r = await rights(tx, d.branch);
    if (!r.owner || !r.open || r.blocked) throw new NotAllowed();
    await lock(tx);
    const done = await asSystem(tx, async () => {
      if (await tx.selectFrom("ad_campaigns").select("id").where("id", "=", d.once).executeTakeFirst()) return false;
      const list = await readList(tx), place = list.places[d.adKind], now = Date.now(), want = rules.startFrom(d.start, now), days = list.days[d.length];
      if (!place.selling) throw new Refused("mkt.notSold");
      if (d.start < rules.dayOf(now)) throw new Refused("camp.needDate");
      if (d.start > dayPlus(rules.dayOf(now), rules.MOST_DAYS)) throw new Refused("error.day");
      if (d.price !== rules.priceOf(list, d.adKind, d.length, r.town)) throw new Refused("msg.newPrice"); // Admin changed the list meanwhile
      if (d.adPos > place.slots) throw new Refused("camp.needPos");
      if (!rules.fits((await readShopOffers(tx, [d.branch])).get(d.branch), d.adKind)) throw new Refused("pos.failed");
      if (await tx.selectFrom("ad_campaigns").select("id").where("branch_id", "=", d.branch).where("kind", "=", d.adKind).where("status", "=", "pending").executeTakeFirst()) throw new Refused("pos.failed");
      const last = await tx.selectFrom("ad_campaigns").select("banner_id").where("branch_id", "=", d.branch).where("banner_id", "is not", null).orderBy("asked_at", "desc").limit(1).executeTakeFirst();
      const banner = d.adKind === "banner" ? await saveLook(tx, d, { branch: d.branch, old: last?.banner_id }) : null, values = { id: d.once, branch_id: d.branch, kind: d.adKind, pos: d.adPos, days, price: d.price, want_at: new Date(want), banner_id: banner, asked_by: me, asked: terms(d.adPos, days, d.price) };
      const start = list.settings.auto && d.adKind !== "banner" ? rules.freeAt(await running(tx), { town: r.town, branch: d.branch, kind: d.adKind, days, want }, d.adPos, now) : Infinity;
      await tx.insertInto("ad_campaigns").values(start === Infinity ? values : { ...values, status: "approved", automatic: true, approved: values.asked, answered_at: new Date(now), from_at: new Date(start), to_at: new Date(rules.plusDays(start, days)) }).execute();
      return true;
    });
    if (done) await logForShop(tx, me, d.branch, "ad_asked", `${d.adKind}, ${formatMoney(d.price)}`);
  });
}

// ---------- Klopa ----------
/** Everything for the tabs of Admin. The staging version is small, so it is read at once. */
export const readMarketing = (me: string, period: number = rules.RESULT_DAYS) =>
  asMember(me, async (tx) => {
    await onlyAdmin(tx);
    return asSystem(tx, async () => {
      const now = Date.now(), list = await readList(tx), all = (await rowsOf(tx).orderBy("c.asked_at", "desc").limit(2000).execute()), since = daysAgo(period);
      const towns = await tx.selectFrom("cities as c").leftJoin("ad_towns as t", "t.city_id", "c.id").select(["c.id", "c.name", "t.rows"]).where("c.active", "=", true).orderBy("c.position").execute();
      const shops = await tx.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").leftJoin("ad_blocks as x", "x.branch_id", "b.id").select(["b.id", "b.slug", "b.name", "b.color", "b.logo_text", "b.city_id", "c.name as town", "b.phone", "b.listed", sql<Date | null>`x.at`.as("blocked")]).where("b.status", "=", "active").orderBy("b.name").execute();
      const offers = await readShopOffers(tx, shops.map((s) => s.id)), billed = new Set((await sql<{ key: string }>`select branch_id || ':' || month as key from invoice_shops`.execute(tx)).rows.map((x) => x.key));
      const campaigns = all.map((r) => {
        const c = r.status === "approved" ? campaignOf(r) : null, s = shops.find((x) => x.id === r.branch_id);
        return { id: r.id, branch: r.branch_id, shop: r.shop, slug: r.slug, color: r.color, logo_text: r.logo_text, town: r.city_id, townName: r.town_name, kind: r.kind as AdKind, pos: r.pos, days: r.days, price: r.price, want: r.want_at.getTime(), asked: r.asked_at.getTime(), answered: time(r.answered_at),
          status: r.status as "pending" | "approved" | "rejected", byKlopa: r.by_klopa, note: r.note, reason: r.reason, banner: bannerOf(r), campaign: c, state: c && rules.stateOf(c, now), end: c && rules.endOf(c, now), fits: Boolean(s && s.listed && !s.blocked && rules.fits(offers.get(r.branch_id), r.kind as AdKind)),
          billed: Boolean(r.answered_at && billed.has(`${r.branch_id}:${rules.dayOf(time(r.answered_at)!).slice(0, 7)}`)) };
      });
      const attempts = await tx.selectFrom("ad_attempts as a").innerJoin("branches as b", "b.id", "a.branch_id").select(["a.id", "a.branch_id", "a.kind", "a.place", "a.text", "a.times", "a.status", "a.at", "a.answered_at", "b.name as shop", "b.slug", "b.color", "b.logo_text"]).orderBy("a.at", "desc").limit(200).execute();
      const own = await tx.selectFrom("ad_banners as b").leftJoin("cities as c", "c.id", "b.city_id").select(["b.id", "b.city_id", "c.name as town", "b.active", "b.title_bs", "b.title_en", "b.text_bs", "b.text_en", "b.art", "b.color", sql<boolean>`b.photo is not null`.as("photo")]).where("b.branch_id", "is", null).orderBy("b.created_at").orderBy("b.id").execute();
      const { rows: counts } = await sql<{ branch: string; kind: AdKind; day: string; views: number; clicks: number }>`select branch_id as branch, kind, day::text as day, views, clicks from ad_counts`.execute(tx);
      const { rows: sold } = await sql<{ branch: string; kind: AdKind; day: string; n: string; value: string }>`select branch_id as branch, via as kind, (created_at at time zone 'Europe/Sarajevo')::date::text as day, count(*) as n, sum(total) as value from orders where via is not null and status = 'completed' group by 1, 2, 3`.execute(tx);
      const bought = await tx.selectFrom("message_purchases").select(["branch_id as branch", "at", "price"]).execute(), { rows: [sent] } = await sql<{ got: string; read: string }>`select count(*) as got, count(r.read_at) as read from message_receivers r join messages m on m.id = r.message_id where m.at >= ${since}`.execute(tx);
      const { rows: [led] } = await sql<{ n: string; value: string }>`select count(*) as n, coalesce(sum(o.total), 0) as value from orders o where o.kind = 'order' and o.status = 'completed' and exists (select 1 from message_receivers r join messages m on m.id = r.message_id where r.user_id = o.customer_id and m.branch_id = o.branch_id and m.at >= ${since} and o.created_at > m.at and o.created_at < m.at + ${sql.lit(MESSAGE_DAYS)} * interval '1 day')`.execute(tx);
      const { rows: [told] } = await sql<{ alerts: string; people: string }>`select count(distinct a.id) as alerts, count(r.user_id) as people from favourite_alerts a left join favourite_alert_receivers r on r.alert_id = a.id where a.at >= ${since}`.execute(tx);
      return {
        now, list, settings: list.settings, towns, campaigns, shops: shops.map((s) => ({ ...s, blocked: time(s.blocked), has: AD_KINDS.filter((k) => rules.fits(offers.get(s.id), k)) })), own: own.map((b) => ({ ...b, photo: b.photo ? bannerPhoto(b.id) : null })),
        attempts: attempts.map((a) => ({ ...a, at: a.at.getTime(), answered_at: time(a.answered_at) })), counts, sold: sold.map((x) => ({ ...x, n: Number(x.n), value: Number(x.value) })),
        messages: { bought: bought.map((x) => ({ ...x, at: x.at.getTime() })), views: Number(sent.got), clicks: Number(sent.read), orders: Number(led.n), value: Number(led.value) },
        told: { alerts: Number(told.alerts), people: Number(told.people) },
      };
    });
  });
export type Marketing = Awaited<ReturnType<typeof readMarketing>>;
export type AdCampaign = Marketing["campaigns"][number];
export type AdShop = Marketing["shops"][number];

/** Views, clicks and orders of one kind from one day to another, of one shop or of all. */
export function resultIn(m: Pick<Marketing, "counts" | "sold">, kind: AdKind, from: string, to: string, branch?: string): AdResult {
  const inside = (x: { branch: string; kind: AdKind; day: string }) => x.kind === kind && x.day >= from && x.day <= to && (!branch || x.branch === branch), seen = m.counts.filter(inside), sold = m.sold.filter(inside);
  return { views: seen.reduce((n, x) => n + x.views, 0), clicks: seen.reduce((n, x) => n + x.clicks, 0), orders: sold.reduce((n, x) => n + x.n, 0), value: sold.reduce((n, x) => n + x.value, 0) };
}
/** What waits for Admin: requests and attempts. */
export const readAdWaiting = (me: string) => asMember(me, async (tx) => {
  await onlyAdmin(tx);
  const { rows: [x] } = await sql<{ asks: string; tries: string }>`select (select count(*) from ad_campaigns where status = 'pending') as asks, (select count(*) from ad_attempts where status = 'open') as tries`.execute(tx);
  return { asks: Number(x.asks), tries: Number(x.tries) };
});

/** One step of Admin with all rights and nobody else in between. */
const asKlopa = <T>(me: string, work: (tx: Tx) => Promise<T>) => asMember(me, async (tx) => { await onlyAdmin(tx); await lock(tx); return asSystem(tx, () => work(tx)); });
async function one(tx: Tx, id: string) {
  const row = await rowsOf(tx).where("c.id", "=", id).executeTakeFirst();
  if (!row) throw new NotAllowed();
  return row;
}
const note = (tx: Tx, me: string, r: { branch_id: string; kind: string }, action: string, more = "") => logForShop(tx, me, r.branch_id, action, more ? `${r.kind}, ${more}` : r.kind);
/** May this shop get this place now? */
async function mayGet(tx: Tx, branch: string, kind: AdKind) {
  const { rows: [b] } = await sql<{ ok: boolean; town: string }>`select b.status = 'active' and b.listed and not exists (select 1 from ad_blocks x where x.branch_id = b.id) as ok, b.city_id as town from branches b where b.id = ${branch}`.execute(tx);
  if (!b?.ok) throw new Refused("camp.needVenue");
  if (!rules.fits((await readShopOffers(tx, [branch])).get(branch), kind)) throw new Refused("mkt.noOffer");
  return b.town;
}

/** Exactly as the shop asked. When the position is taken meanwhile, it begins as soon as it is free. */
export const approveAd = (me: string, d: z.output<typeof adRef>) =>
  asKlopa(me, async (tx) => {
    const r = await one(tx, d.id);
    if (r.status !== "pending") throw new NotAllowed(); // answered meanwhile
    const town = await mayGet(tx, r.branch_id, r.kind as AdKind), now = Date.now(), from = rules.freeAt(await running(tx), { town, branch: r.branch_id, kind: r.kind as AdKind, days: r.days, want: Math.max(now, r.want_at.getTime()) }, r.pos, now);
    await tx.updateTable("ad_campaigns").set({ status: "approved", answered_at: new Date(now), answered_by: me, approved: terms(r.pos, r.days, r.price), from_at: new Date(from), to_at: new Date(rules.plusDays(from, r.days)) }).where("id", "=", d.id).execute();
    await note(tx, me, r, "ad_approved", formatMoney(r.price));
  });
export const rejectAd = (me: string, d: z.output<typeof adReject>) =>
  asKlopa(me, async (tx) => {
    const r = await one(tx, d.id);
    if (r.status !== "pending") throw new NotAllowed();
    await tx.updateTable("ad_campaigns").set({ status: "rejected", answered_at: new Date(), answered_by: me, reason: d.reason_text }).where("id", "=", d.id).execute();
    await note(tx, me, r, "ad_rejected", d.reason_text);
  });

/** A new campaign, another length, price or position of one, or a request that is approved with changes. */
export const saveCampaign = (me: string, d: z.output<typeof adSave>) =>
  asKlopa(me, async (tx) => {
    const r = d.campaign ? await one(tx, d.campaign) : null, now = Date.now(), today = rules.dayOf(now);
    if (!r && (await tx.selectFrom("ad_campaigns").select("id").where("id", "=", d.once).executeTakeFirst())) return; // a second tap
    const branch = r?.branch_id ?? d.shop, kind = (r?.kind as AdKind | undefined) ?? d.adKind, c = r?.status === "approved" ? campaignOf(r) : null;
    if (r?.status === "rejected" || (c && !rules.isLive(c, now)) || (kind === "banner" && d.banTitle.length < 2)) throw new NotAllowed();
    const town = c ? c.town : await mayGet(tx, branch, kind), started = Boolean(c && c.from <= now);
    if (!started && d.start < today) throw new Refused("camp.needDate");
    if (d.start > dayPlus(today, rules.MOST_DAYS)) throw new Refused("error.day");
    // The form has already shown it: when the position is taken on that day, the campaign begins as soon as it is free.
    const others = await running(tx), wish = { town, branch, kind, days: d.adDays, want: started ? c!.from : rules.startFrom(d.start, now), skip: r ? [r.id] : [] }, from = started ? c!.from : rules.freeAt(others, wish, d.adPos, now);
    if (from === Infinity) throw new Refused("pos.busyNow");
    // The days of earlier pauses stay on top, and those of a running one as if it went on today.
    const to = rules.plusDays(from, d.adDays) + (started ? c!.to - rules.plusDays(c!.from, r!.days) : 0), end = rules.endOf({ to, pausedAt: c?.pausedAt ?? null }, now);
    if (end <= now) throw new Refused("camp.needDays");
    const slots = (await readList(tx)).places[kind].slots;
    if (d.adPos > slots && d.adPos !== c?.pos) throw new Refused("camp.needPos");
    if (rules.clash(others, wish, d.adPos, Math.max(now, from), end, now)) throw new Refused("pos.busyNow");
    if (c && r!.price !== d.adPrice && (await isBilled(tx, r!))) throw new Refused("camp.billed");
    const banner = kind === "banner" ? await saveLook(tx, d, { branch, old: r?.banner_id }) : null, values = { pos: d.adPos, days: d.adDays, price: d.adPrice, note: d.adNote, banner_id: banner, from_at: new Date(from), to_at: new Date(to) };
    if (r) { await tx.updateTable("ad_campaigns").set({ ...values, ...(c ? {} : { status: "approved", answered_at: new Date(now), answered_by: me, approved: terms(d.adPos, d.adDays, d.adPrice) }) }).where("id", "=", r.id).execute(); await dropLook(tx, r.banner_id); }
    else await tx.insertInto("ad_campaigns").values({ id: d.once, branch_id: branch, kind, ...values, want_at: new Date(from), by_klopa: true, status: "approved", answered_at: new Date(now) }).execute();
    await note(tx, me, { branch_id: branch, kind }, r ? (c ? "ad_changed" : "ad_approved") : "ad_made", formatMoney(d.adPrice));
  });
/** The month of the approval already has an invoice, so its price stays. */
const isBilled = async (tx: Tx, r: Row) => Boolean((await sql`select 1 from invoice_shops where branch_id = ${r.branch_id} and month = ${rules.dayOf(r.answered_at!.getTime()).slice(0, 7)}`.execute(tx)).rows.length);

export const moveAd = (me: string, d: z.output<typeof adMove>) =>
  asKlopa(me, async (tx) => {
    const all = await running(tx), c = all.find((x) => x.id === d.id), now = Date.now();
    if (!c || d.adPos > (await readList(tx)).places[c.kind].slots) throw new NotAllowed();
    const move = rules.moveTo(all, c, d.adPos, Math.max(now, c.from), now);
    if ("bad" in move) throw new Refused("pos.busyNow");
    for (const x of move.changes) await tx.updateTable("ad_campaigns").set({ pos: x.pos }).where("id", "=", x.id).execute();
    await note(tx, me, { branch_id: c.branch, kind: c.kind }, "ad_moved", String(d.adPos));
  });
export const pauseAd = (me: string, d: z.output<typeof adPause>) =>
  asKlopa(me, async (tx) => {
    const all = await running(tx), c = all.find((x) => x.id === d.id), now = Date.now();
    if (!c || rules.stateOf(c, now) !== (d.on ? "active" : "paused")) throw new NotAllowed();
    const on = d.on ? null : rules.resumeAt(all, c, (await readList(tx)).places[c.kind].slots, now);
    if (!d.on && !on) throw new Refused("camp.resumeFull");
    await tx.updateTable("ad_campaigns").set(on ? { paused_at: null, pos: on.pos, to_at: new Date(on.to) } : { paused_at: new Date(now) }).where("id", "=", d.id).execute();
    await note(tx, me, { branch_id: c.branch, kind: c.kind }, d.on ? "ad_paused" : "ad_resumed");
  });
/** What was approved stays on the invoice. */
export const stopAd = (me: string, d: z.output<typeof adRef>) =>
  asKlopa(me, async (tx) => {
    const c = (await running(tx)).find((x) => x.id === d.id), now = Date.now();
    if (!c) throw new NotAllowed();
    await tx.updateTable("ad_campaigns").set({ stopped_at: new Date(now), paused_at: null, to_at: new Date(Math.max(c.from, Math.min(c.to, now))) }).where("id", "=", d.id).execute();
    await note(tx, me, { branch_id: c.branch, kind: c.kind }, "ad_stopped");
  });

// ---------- Settings of Klopa ----------
const changed = (tx: Tx, me: string, key: string) => writeLog(tx, me, null, "settings_changed", { key });
const setting = (me: string, key: string, values: Partial<Settings>) => asKlopa(me, async (tx) => { await tx.updateTable("ad_settings").set(values).execute(); await changed(tx, me, key); });

/** New prices are for new requests. */
export const saveAdPrices = (me: string, d: z.output<typeof adPrices>) =>
  asKlopa(me, async (tx) => {
    await tx.updateTable("ad_settings").set({ days: d.days }).execute();
    for (const p of d.places) await tx.updateTable("ad_places").set({ selling: p.selling, slots: p.slots, prices: p.prices }).where("kind", "=", p.kind).execute();
    const known = new Set((await tx.selectFrom("cities").select("id").execute()).map((c) => c.id));
    for (const x of d.towns.filter((y) => known.has(y.town))) await tx.insertInto("ad_towns").values({ city_id: x.town, banner_prices: x.prices }).onConflict((c) => c.column("city_id").doUpdateSet({ banner_prices: x.prices })).execute();
    await changed(tx, me, "plat.promo");
  });
export const saveAuto = (me: string, d: z.output<typeof autoSwitch>) => setting(me, "mk.auto", { auto: d.on });
export const saveAlertRules = (me: string, d: z.output<typeof alertRules>) => setting(me, "mk.alerts", { alerts_on: d.on, alert_days: d.days, alert_cut: d.cut });
export const saveGuestTown = (me: string, d: z.output<typeof guestTown>) => setting(me, "pos.start", { guest_town: d.guestTown || null });

export const moveRowOf = (me: string, d: z.output<typeof rowMove>) =>
  asKlopa(me, async (tx) => {
    const { rows } = await tx.selectFrom("ad_settings").select("rows").executeTakeFirstOrThrow(), own = await tx.selectFrom("ad_towns").select("rows").where("city_id", "=", d.town).executeTakeFirst(), next = rules.moveRow(own?.rows ?? rows, d.row, d.to);
    await tx.insertInto("ad_towns").values({ city_id: d.town, rows: next }).onConflict((c) => c.column("city_id").doUpdateSet({ rows: next })).execute();
    await changed(tx, me, "pos.orderLog");
  });
/** The order of this town for all towns. */
export const sameRows = (me: string, d: z.output<typeof townRef>) =>
  asKlopa(me, async (tx) => {
    const own = await tx.selectFrom("ad_towns").select("rows").where("city_id", "=", d.town).executeTakeFirst();
    if (own?.rows) await tx.updateTable("ad_settings").set({ rows: own.rows }).execute();
    await tx.updateTable("ad_towns").set({ rows: null }).execute();
    await changed(tx, me, "pos.orderLog");
  });

/** A notice of Klopa itself. A changed one gets a new address, so browsers load the new photo. */
export const saveOwnBanner = (me: string, d: z.output<typeof ownBanner>) =>
  asKlopa(me, async (tx) => {
    if (d.banner && !(await tx.selectFrom("ad_banners").select("id").where("id", "=", d.banner).where("branch_id", "is", null).executeTakeFirst())) throw new NotAllowed();
    await saveLook(tx, d, { city: d.banTown || null, old: d.banner || null });
    if (d.banner) await tx.deleteFrom("ad_banners").where("id", "=", d.banner).execute();
    await changed(tx, me, "ban.own");
  });
const ownOnly = (done: bigint) => { if (!done) throw new NotAllowed(); };
export const switchOwnBanner = (me: string, d: z.output<typeof bannerSwitch>) => asKlopa(me, async (tx) => ownOnly((await tx.updateTable("ad_banners").set({ active: d.on }).where("id", "=", d.id).where("branch_id", "is", null).executeTakeFirst()).numUpdatedRows));
export const deleteOwnBanner = (me: string, d: z.output<typeof adRef>) => asKlopa(me, async (tx) => ownOnly((await tx.deleteFrom("ad_banners").where("id", "=", d.id).where("branch_id", "is", null).executeTakeFirst()).numDeletedRows));

// ---------- Reports ----------
/** What each place cost in these days and what it brought. `cost` is null for a manager. The caller has checked the person. */
export async function adReturn(tx: Tx, branch: string, from: Date, to: Date, channel: string) {
  const { rows: [pays] } = await sql<{ ok: boolean }>`select private.pays_for(${branch}) as ok`.execute(tx);
  return asSystem(tx, async () => {
    const list = (await rowsOf(tx).where("c.branch_id", "=", branch).where("c.status", "=", "approved").where("c.from_at", "<", to).where("c.to_at", ">", from).execute());
    const { rows } = await sql<{ via: string; n: string; value: string }>`select via, count(*) as n, coalesce(sum(total), 0) as value from orders where branch_id = ${branch} and via is not null and kind = 'order' and status = 'completed' and created_at >= ${from} and created_at < ${to} ${channel ? sql`and channel = ${channel}` : sql``} group by via`.execute(tx);
    return AD_KINDS.map((kind) => {
      const own = list.filter((x) => x.kind === kind), o = rows.find((x) => x.via === kind);
      return { kind, had: own.length > 0, cost: pays.ok ? Math.round(own.reduce((n, x) => n + rules.costIn({ price: x.price, from: x.from_at!.getTime(), to: x.to_at!.getTime() }, from.getTime(), to.getTime()), 0)) : null, n: Number(o?.n ?? 0), value: Number(o?.value ?? 0) };
    });
  });
}

import "server-only";
import { sql } from "kysely";
import { cookies } from "next/headers";
import type { z } from "zod";
import { cutOf, feeWith } from "@/core/codes";
import type { CaseStatus, Subject } from "@/core/cases";
import { zoneAt, type Area } from "@/core/delivery";
import { localTime, openUntil } from "@/core/hours";
import type { onlineOrder } from "@/core/order-input";
import { CLOSED, type Channel, type Line, type Named, type Status } from "@/core/orders";
import { pickupTimes } from "@/core/pickup";
import { systemDb } from "@/db";
import { isLang, LANG_COOKIE } from "@/i18n/texts";
import type { Me } from "./access";
import { Refused } from "./accounts";
import { takeCode } from "./codes";
import { isBlocked } from "./customer";
import { delivers, readAddresses, readArea } from "./delivery";
import { allowed } from "./limits";
import { followOrder, payReward, takeReward } from "./loyalty";
import { readHours, type Tx } from "./menu";
import { checkedLines, closeByTime, insertOrder, oneOrderAtATime, priceAll, type Drop } from "./orders";

/* Orders of a customer with an account. Customers have no rights in the database, so every question here also asks for "customer_id = me". */

const work = <T>(run: (tx: Tx) => Promise<T>) => systemDb().transaction().execute(run);
const MOST_WAITING = 3;

/** Sends an order for pickup or delivery. Everything that the page showed is checked again: shop, time, dishes, prices, address, zone and the banknote. */
export async function orderOnline(me: Pick<Me, "id" | "name" | "phone" | "phoneKey">, d: z.output<typeof onlineOrder>): Promise<string> {
  if (!(await allowed(`pickup:${me.id}`, 20))) throw new Refused("error.tooMany");
  return work(async (tx) => {
    const shop = await tx.selectFrom("branches as b").innerJoin("branch_services as s", (j) => j.onRef("s.branch_id", "=", "b.id").on("s.service", "=", d.type)).select("b.id").where("b.slug", "=", d.slug).where("b.status", "=", "active").executeTakeFirst();
    if (!shop) throw new Refused(d.type === "delivery" ? "checkout.noDelivery" : "checkout.off");
    await oneOrderAtATime(tx, shop.id);
    const sent = await tx.selectFrom("orders").select("id").where("once", "=", d.once).where("customer_id", "=", me.id).executeTakeFirst();
    if (sent) return sent.id; // sent already, only the answer got lost
    const now = new Date(), { accepting, paused, prep_minutes: prep } = await tx.selectFrom("branches").select(["accepting", "paused", "prep_minutes"]).where("id", "=", shop.id).executeTakeFirstOrThrow();
    if (!accepting || paused.includes(d.type)) throw new Refused("table.paused");
    if (await isBlockedIn(tx, me.phoneKey, shop.id)) throw new Refused("checkout.blocked");
    const waiting = await tx.selectFrom("orders").select((e) => e.fn.countAll<string>().as("n")).where("customer_id", "=", me.id).where("branch_id", "=", shop.id).where("status", "=", "new").executeTakeFirstOrThrow();
    if (Number(waiting.n) >= MOST_WAITING) throw new Refused("checkout.waiting");
    const deal = await takeCode(tx, shop.id, d, d.type, { customer: me.id, phoneKey: me.phoneKey });
    let drop: Drop | undefined;
    if (d.type === "delivery") {
      const area = await readArea(tx, shop.id), to = (await readAddresses(tx, me.id)).find((a) => a.id === d.address), { city_id } = await tx.selectFrom("branches").select("city_id").where("id", "=", shop.id).executeTakeFirstOrThrow();
      if (!delivers(["delivery"], area)) throw new Refused("checkout.noDelivery");
      if (!to || to.city !== city_id) throw new Refused("error.noAddress");
      const zone = zoneAt(area, to.at);
      if (!zone) throw new Refused("error.zone");
      if (d.total < zone.min) throw new Refused("error.minimum");
      drop = { address: to.address, note: to.note, at: to.at, zone, fee: feeWith(deal, zone, d.total) };
      if (drop.fee !== d.fee) throw new Refused("cart.newTotal");
    }
    const { hours, closedDays } = await readHours(tx, shop.id), closed = closedDays.map((c) => c.day);
    if (d.at === null ? !openUntil(hours, closed, now) : !pickupTimes(hours, closed, prep + (drop?.zone.minutes ?? 0), now.getTime()).includes(d.at)) throw new Refused(d.at === null ? "table.closed" : "error.slot");
    const list = await checkedLines(tx, shop.id, d.lines, d.total);
    // A dish of the daily offer only on its days.
    if (d.at !== null) { const { weekday } = localTime(new Date(d.at)); if (list.some((x) => x.dish.weekdays && !x.dish.weekdays.includes(weekday))) throw new Refused("error.slot"); }
    const cut = cutOf(deal, d.total), reward = await takeReward(tx, shop.id, me.id, d.type, d.reward, d.total - cut, list.map((x) => ({ dish: x.dish.id, unit: x.priced.unit })), d.rewardCut);
    if (d.change !== null && d.change < d.total + (drop?.fee ?? 0) - cut - (reward?.cut ?? 0)) throw new Refused("error.change");
    const number = await insertOrder(tx, shop.id, { kind: "order", source: "guest", customer: me.id, drop, deal, reward, via: await reallyVia(tx, shop.id, d.via), name: me.name, phone: me.phone, note: d.note, status: "new", once: d.once, scheduled_at: d.at ? new Date(d.at) : undefined, change_from: d.change ?? undefined }, list);
    const { id } = await tx.selectFrom("orders").select("id").where("once", "=", d.once).executeTakeFirstOrThrow(), lang = (await cookies()).get(LANG_COOKIE)?.value;
    if (isLang(lang)) await tx.updateTable("customers").set({ lang }).where("user_id", "=", me.id).execute(); // for the emails about this order
    if (reward) await payReward(tx, shop.id, reward, { id, number });
    return id;
  });
}
/** Only a place that the shop has now, or had until yesterday, because the page may have been open for a while. */
const reallyVia = async (tx: Tx, branch: string, via: string | null) => (via && (await tx.selectFrom("ad_campaigns").select("id").where("branch_id", "=", branch).where("kind", "=", via).where("status", "=", "approved").where("from_at", "<=", new Date()).where("to_at", ">", new Date(Date.now() - 86_400_000)).executeTakeFirst()) ? via : undefined);
const isBlockedIn = async (tx: Tx, key: string, branch: string) => Boolean(await tx.selectFrom("phone_blocks").select("id").where("phone_key", "=", key).where((e) => e.or([e("branch_id", "is", null), e("branch_id", "=", branch)])).executeTakeFirst());

/** Before reading, the clock closes what is over in the shops of my open orders. */
async function closeMine(tx: Tx, me: string) {
  const open = await tx.selectFrom("orders").select("branch_id").distinct().where("customer_id", "=", me).where("status", "not in", CLOSED).execute();
  for (const o of open) await closeByTime(tx, o.branch_id);
}

/** My orders as I may see them: without the notes, names and problems that the shop writes down. */
async function mine(tx: Tx, me: string, id?: string) {
  let list = tx.selectFrom("orders as o").innerJoin("branches as b", "b.id", "o.branch_id").leftJoin("order_rules as r", "r.branch_id", "b.id").leftJoin("reviews as v", "v.order_id", "o.id").leftJoin("complaints as c", "c.order_id", "o.id").leftJoin("klopa_cases as k", "k.order_id", "o.id")
    .select(["o.id", "o.number", "o.channel", "o.status", "o.table_name", "o.reason", "o.reason_text", "o.missing", "o.issue_type", "o.failed", "o.total", "o.change_from", "o.note", "o.prep", "o.created_at", "o.due_at", "o.scheduled_at", "o.closed_at", "o.address as to", "o.address_note", "o.zone", "o.zone_minutes", "o.fee", "o.code", "o.code_cut", "o.reward_cut", "o.reward_back", "o.stamped", "r.workflow",
      "b.id as branch", "b.slug", "b.name as shop", "b.address", "b.phone", "b.logo_text", "b.color", "b.status as shop_status", "b.prep_minutes",
      "v.stars", "c.subject", "c.text as problem", "c.status as answer", "c.resolution", "k.text as told", "k.status as told_status", "k.resolution as told_answer",
      sql<boolean>`exists (select 1 from google_reviews g where g.branch_id = b.id and g.link <> '') and private.has_function(b.id, 'google')`.as("google")])
    .where("o.customer_id", "=", me).where("o.kind", "=", "order").orderBy("o.created_at", "desc").limit(100);
  if (id) list = list.where("o.id", "=", id);
  const rows = await list.execute(), ids = rows.map((r) => r.id);
  if (!ids.length) return [];
  const items = await tx.selectFrom("order_items").select(["order_id", "dish_id", "name_bs", "name_en", "qty", "unit", "options", "without", "note"]).where("order_id", "in", ids).orderBy("position").execute();
  const steps = await tx.selectFrom("order_log").select(["order_id", "status", "at"]).where("order_id", "in", ids).where("what", "=", "status").orderBy("id").execute();
  return rows.map((r) => ({
    id: r.id, number: r.number, channel: r.channel as Channel, status: r.status as Status, table: r.table_name, reason: r.reason, reasonText: r.reason_text, missing: r.missing, issueType: r.issue_type, /** A ride that did not succeed. Why is a note of the shop. */ failedRide: r.failed !== "" && r.status === "delivering", total: r.total, changeFrom: r.change_from, note: r.note, prep: r.prep, usual: r.prep_minutes,
    // A shop may change its steps while an order is open, so an order that already has the longer steps keeps them.
    workflow: steps.some((s) => s.order_id === r.id && (s.status === "accepted" || s.status === "ready")) ? "full" : steps.some((s) => s.order_id === r.id && s.status === "preparing") ? "simple" : r.workflow ?? "simple",
    createdAt: r.created_at.getTime(), dueAt: r.due_at?.getTime() ?? null, scheduledAt: r.scheduled_at?.getTime() ?? null, address: r.to, addressNote: r.address_note, zone: r.zone, zoneMinutes: r.zone_minutes, fee: r.fee, code: r.code, codeCut: r.code_cut, rewardCut: r.reward_cut, rewardBack: r.reward_back, stamped: r.stamped, closedAt: r.closed_at?.getTime() ?? null,
    steps: Object.fromEntries(steps.filter((s) => s.order_id === r.id && s.status).map((s) => [s.status!, s.at.getTime()])) as Record<string, number>,
    items: items.filter((i) => i.order_id === r.id).map((i) => ({ dish: i.dish_id, name_bs: i.name_bs, name_en: i.name_en, qty: i.qty, unit: i.unit, options: i.options as Named[], without: i.without as Named[], note: i.note })),
    shop: { id: r.branch, slug: r.slug, name: r.shop, address: r.address, phone: r.phone, logo_text: r.logo_text, color: r.color, active: r.shop_status === "active", google: r.google && r.shop_status === "active" },
    /** My stars for this order. */ stars: r.stars, /** Sent to the shop. */ complaint: r.subject ? { subject: r.subject as Subject, text: r.problem!, status: r.answer as CaseStatus, resolution: r.resolution! } : null,
    /** Sent only to Klopa: the shop wanted the order outside Klopa. */ toKlopa: r.told ? { text: r.told, status: r.told_status as CaseStatus, resolution: r.told_answer! } : null,
  }));
}
export type MyOrder = Awaited<ReturnType<typeof mine>>[number];
export const myOrders = (me: string) => work(async (tx) => { await closeMine(tx, me); return mine(tx, me); });
export const myOrder = async (me: string, id: string) => (await work(async (tx) => { await closeMine(tx, me); return mine(tx, me, id); }))[0] ?? null;

/** Only while the shop has not answered. */
export const cancelMyOrder = (me: string, d: { id: string }) =>
  work(async (tx) => {
    const o = await tx.selectFrom("orders").select("branch_id").where("id", "=", d.id).where("customer_id", "=", me).executeTakeFirst();
    if (!o) throw new Refused("track.goneTitle");
    await oneOrderAtATime(tx, o.branch_id);
    const now = new Date(), done = await tx.updateTable("orders").set({ status: "cancelled", closed_at: now }).where("id", "=", d.id).where("customer_id", "=", me).where("status", "=", "new").executeTakeFirst();
    if (!done.numUpdatedRows) throw new Refused("track.tooLate");
    await tx.insertInto("order_log").values({ order_id: d.id, branch_id: o.branch_id, at: now, what: "status", status: "cancelled" }).execute();
    await followOrder(tx, d.id); // a used reward goes back to the card
  });

/** The same dishes for a new cart, at the prices of today. Dishes that are gone, or that the shop did not have, are left out. */
export const sameAgain = (me: string, id: string) =>
  work(async (tx) => {
    const o = await tx.selectFrom("orders as o").innerJoin("branches as b", "b.id", "o.branch_id").select(["o.branch_id", "o.missing", "b.slug", "b.name", "b.status"]).where("o.id", "=", id).where("o.customer_id", "=", me).executeTakeFirst();
    if (!o || o.status !== "active") throw new Refused("venue.goneTitle");
    const items = await tx.selectFrom("order_items").select(["dish_id", "qty", "choices", "left_out", "note"]).where("order_id", "=", id).orderBy("position").execute();
    const wanted = items.filter((i) => i.dish_id && !o.missing.includes(i.dish_id)).map((i): Line => ({ dish: i.dish_id!, qty: Math.min(i.qty, 20), choices: i.choices as Record<string, string[]>, without: i.left_out, note: i.note }));
    const lines = wanted.length ? (await priceAll(tx, o.branch_id, wanted)).flatMap((x) => x?.line ?? []) : [];
    return { slug: o.slug, shop: o.name, lines, dropped: lines.length < items.length };
  });

/** For the open page of a customer: how many orders are going on, and a text that changes with every change. */
export const myPulse = (me: string) =>
  work(async (tx) => {
    await closeMine(tx, me);
    const { rows } = await sql<{ live: string; version: string }>`select count(*) filter (where status not in (${sql.join(CLOSED)})) as live, count(*) || ':' || coalesce(max(updated_at)::text, '') as version from orders where customer_id = ${me} and kind = 'order'`.execute(tx);
    return { live: Number(rows[0].live), version: rows[0].version };
  });

/** What the cart needs to know about the shop at this moment. */
export async function orderingNow(shop: { id: string; city_id: string; city: string; accepting: boolean; paused: string[]; hours: Parameters<typeof openUntil>[0]; closedDays: { day: string }[]; prep_minutes: number; services: string[]; area: Area }, me: Me | null) {
  const now = Date.now(), closed = shop.closedDays.map((c) => c.day), blocked = me !== null && (await isBlocked(me.phoneKey, shop.id)), all = me ? await work((tx) => readAddresses(tx, me.id)) : [];
  const stopped = (way: string) => (!shop.accepting ? "venue.pausedNotice" as const : shop.paused.includes(way) ? (way === "delivery" ? "checkout.pausedDelivery" as const : "checkout.paused" as const) : blocked ? "checkout.blocked" as const : null);
  return {
    /** Delivery first, as in the prototype. */
    ways: [...(delivers(shop.services, shop.area) ? ["delivery" as const] : []), ...(shop.services.includes("pickup") ? ["pickup" as const] : [])],
    stopped: { pickup: stopped("pickup"), delivery: stopped("delivery") }, open: openUntil(shop.hours, closed, new Date(now)) !== null, now, today: localTime(new Date(now)).day, prep: shop.prep_minutes, tables: shop.services.includes("tables"),
    times: pickupTimes(shop.hours, closed, shop.prep_minutes, now), area: shop.area, city: shop.city_id, town: shop.city, elsewhere: all.length > 0,
    addresses: all.filter((a) => a.city === shop.city_id).map((a) => ({ ...a, zone: zoneAt(shop.area, a.at) })),
  };
}
export type OrderingNow = Awaited<ReturnType<typeof orderingNow>>;

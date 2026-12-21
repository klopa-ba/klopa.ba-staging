import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { localTime, openUntil } from "@/core/hours";
import type { pickupOrder } from "@/core/order-input";
import { CLOSED, type Channel, type Line, type Named, type Status } from "@/core/orders";
import { pickupTimes } from "@/core/pickup";
import { systemDb } from "@/db";
import type { Me } from "./access";
import { Refused } from "./accounts";
import { isBlocked } from "./customer";
import { allowed } from "./limits";
import { readHours, type Tx } from "./menu";
import { checkedLines, closeByTime, insertOrder, oneOrderAtATime, priceAll } from "./orders";

/* Orders of a customer with an account. Customers have no rights in the database, so every question here also asks for "customer_id = me". */

const work = <T>(run: (tx: Tx) => Promise<T>) => systemDb().transaction().execute(run);
const MOST_WAITING = 3;

/** Sends a pickup order. Everything that the page showed is checked again: shop, time, dishes, prices and the banknote. */
export async function orderPickup(me: Pick<Me, "id" | "name" | "phone" | "phoneKey">, d: z.output<typeof pickupOrder>): Promise<string> {
  if (!(await allowed(`pickup:${me.id}`, 20))) throw new Refused("error.tooMany");
  return work(async (tx) => {
    const shop = await tx.selectFrom("branches as b").innerJoin("branch_services as s", (j) => j.onRef("s.branch_id", "=", "b.id").on("s.service", "=", "pickup")).select("b.id").where("b.slug", "=", d.slug).where("b.status", "=", "active").executeTakeFirst();
    if (!shop) throw new Refused("checkout.off");
    await oneOrderAtATime(tx, shop.id);
    const sent = await tx.selectFrom("orders").select("id").where("once", "=", d.once).where("customer_id", "=", me.id).executeTakeFirst();
    if (sent) return sent.id; // sent already, only the answer got lost
    const now = new Date(), { accepting, paused, prep_minutes: prep } = await tx.selectFrom("branches").select(["accepting", "paused", "prep_minutes"]).where("id", "=", shop.id).executeTakeFirstOrThrow();
    if (!accepting || paused.includes("pickup")) throw new Refused("table.paused");
    if (await isBlockedIn(tx, me.phoneKey, shop.id)) throw new Refused("checkout.blocked");
    const waiting = await tx.selectFrom("orders").select((e) => e.fn.countAll<string>().as("n")).where("customer_id", "=", me.id).where("branch_id", "=", shop.id).where("status", "=", "new").executeTakeFirstOrThrow();
    if (Number(waiting.n) >= MOST_WAITING) throw new Refused("checkout.waiting");
    const { hours, closedDays } = await readHours(tx, shop.id), closed = closedDays.map((c) => c.day);
    if (d.at === null ? !openUntil(hours, closed, now) : !pickupTimes(hours, closed, prep, now.getTime()).includes(d.at)) throw new Refused(d.at === null ? "table.closed" : "error.slot");
    const list = await checkedLines(tx, shop.id, d.lines, d.total);
    // A dish of the daily offer only on its days.
    if (d.at !== null) { const { weekday } = localTime(new Date(d.at)); if (list.some((x) => x.dish.weekdays && !x.dish.weekdays.includes(weekday))) throw new Refused("error.slot"); }
    if (d.change !== null && d.change < d.total) throw new Refused("error.change");
    await insertOrder(tx, shop.id, { kind: "order", source: "guest", customer: me.id, name: me.name, phone: me.phone, note: d.note, status: "new", once: d.once, scheduled_at: d.at ? new Date(d.at) : undefined, change_from: d.change ?? undefined }, list);
    return (await tx.selectFrom("orders").select("id").where("once", "=", d.once).executeTakeFirstOrThrow()).id;
  });
}
const isBlockedIn = async (tx: Tx, key: string, branch: string) => Boolean(await tx.selectFrom("phone_blocks").select("id").where("phone_key", "=", key).where((e) => e.or([e("branch_id", "is", null), e("branch_id", "=", branch)])).executeTakeFirst());

/** Before reading, the clock closes what is over in the shops of my open orders. */
async function closeMine(tx: Tx, me: string) {
  const open = await tx.selectFrom("orders").select("branch_id").distinct().where("customer_id", "=", me).where("status", "not in", CLOSED).execute();
  for (const o of open) await closeByTime(tx, o.branch_id);
}

/** My orders as I may see them: without the notes, names and problems that the shop writes down. */
async function mine(tx: Tx, me: string, id?: string) {
  let list = tx.selectFrom("orders as o").innerJoin("branches as b", "b.id", "o.branch_id").leftJoin("order_rules as r", "r.branch_id", "b.id")
    .select(["o.id", "o.number", "o.channel", "o.status", "o.table_name", "o.reason", "o.reason_text", "o.missing", "o.total", "o.change_from", "o.note", "o.prep", "o.created_at", "o.due_at", "o.scheduled_at", "o.closed_at", "r.workflow",
      "b.slug", "b.name as shop", "b.address", "b.phone", "b.logo_text", "b.color", "b.status as shop_status", "b.prep_minutes"])
    .where("o.customer_id", "=", me).where("o.kind", "=", "order").orderBy("o.created_at", "desc").limit(100);
  if (id) list = list.where("o.id", "=", id);
  const rows = await list.execute(), ids = rows.map((r) => r.id);
  if (!ids.length) return [];
  const items = await tx.selectFrom("order_items").select(["order_id", "dish_id", "name_bs", "name_en", "qty", "unit", "options", "without", "note"]).where("order_id", "in", ids).orderBy("position").execute();
  const steps = await tx.selectFrom("order_log").select(["order_id", "status", "at"]).where("order_id", "in", ids).where("what", "=", "status").orderBy("id").execute();
  return rows.map((r) => ({
    id: r.id, number: r.number, channel: r.channel as Channel, status: r.status as Status, table: r.table_name, reason: r.reason, reasonText: r.reason_text, missing: r.missing, total: r.total, changeFrom: r.change_from, note: r.note, prep: r.prep, usual: r.prep_minutes,
    // A shop may change its steps while an order is open, so an order that already has the longer steps keeps them.
    workflow: steps.some((s) => s.order_id === r.id && (s.status === "accepted" || s.status === "ready")) ? "full" : steps.some((s) => s.order_id === r.id && s.status === "preparing") ? "simple" : r.workflow ?? "simple",
    createdAt: r.created_at.getTime(), dueAt: r.due_at?.getTime() ?? null, scheduledAt: r.scheduled_at?.getTime() ?? null, closedAt: r.closed_at?.getTime() ?? null,
    steps: Object.fromEntries(steps.filter((s) => s.order_id === r.id && s.status).map((s) => [s.status!, s.at.getTime()])) as Record<string, number>,
    items: items.filter((i) => i.order_id === r.id).map((i) => ({ dish: i.dish_id, name_bs: i.name_bs, name_en: i.name_en, qty: i.qty, unit: i.unit, options: i.options as Named[], without: i.without as Named[], note: i.note })),
    shop: { slug: r.slug, name: r.shop, address: r.address, phone: r.phone, logo_text: r.logo_text, color: r.color, active: r.shop_status === "active" },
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
export async function pickupNow(shop: { id: string; accepting: boolean; paused: string[]; hours: Parameters<typeof openUntil>[0]; closedDays: { day: string }[]; prep_minutes: number; services: string[] }, me: Me | null) {
  const now = Date.now(), closed = shop.closedDays.map((c) => c.day);
  return {
    on: shop.services.includes("pickup"), stopped: !shop.accepting ? "venue.pausedNotice" as const : shop.paused.includes("pickup") ? "checkout.paused" as const : me && (await isBlocked(me.phoneKey, shop.id)) ? "checkout.blocked" as const : null,
    open: openUntil(shop.hours, closed, new Date(now)) !== null, times: pickupTimes(shop.hours, closed, shop.prep_minutes, now), today: localTime(new Date(now)).day, prep: shop.prep_minutes, delivery: shop.services.includes("delivery"), tables: shop.services.includes("tables"),
  };
}
export type PickupNow = Awaited<ReturnType<typeof pickupNow>>;

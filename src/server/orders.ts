import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import type { z } from "zod";
import { dayPlus, localTime, MIN, moment } from "@/core/hours";
import type { Allergen } from "@/core/menu";
import { cutOf, feeWith, type Deal } from "@/core/codes";
import { zoneAt, type Zone } from "@/core/delivery";
import type { driverName, failedDelivery } from "@/core/delivery-input";
import type { accepting, lateLimit, orderAccept, orderFail, orderFix, orderNote, orderRef, orderReject, orderStep, outcomeFix, qrRules, screens, sound, staffOrder, timedSwitch, unpaid, workflow } from "@/core/order-input";
import {
  canReject, CLOSED, DEFAULT_ORDER_RULES, isOpen, nextStep, PAGE, priceLine,
  type Channel, type Kind, type Line, type Named, type OrderRules, type OrderSearch, type Part, type Priced, type Status,
} from "@/core/orders";
import { phoneKey } from "@/core/bookings";
import { canFail, CASH_DAYS, cashDue, faultsFor, isShopFault } from "@/core/pickup";
import { asMember, asSystem } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { takeCode } from "./codes";
import { readArea } from "./delivery";
import { tellOrder } from "./guest-mail";
import { followOrder, type Reward } from "./loyalty";
import { logForShop, readGroups, type Tx } from "./menu";

/* Orders and the calls of a table, as the staff works with them. Guests order in guest-orders.ts. */

/** New orders and changes of one shop go one after another, so numbers and steps never get mixed up. */
export const oneOrderAtATime = (tx: Tx, branch: string) => sql`select pg_advisory_xact_lock(hashtextextended(${`orders:${branch}`}, 0))`.execute(tx);
/** Closes what the clock closes. Without a shop: in all shops. */
export const closeByTime = (tx: Tx, branch: string | null) => sql`select private.close_by_time(${branch}::uuid, ${new Date()})`.execute(tx);

const RULES = ["workflow", "screens", "late_minutes", "session_minutes", "call_pause", "order_pause", "remind_minutes", "escalate_minutes", "close_minutes", "pickup_minutes", "timed", "sound_online", "sound_table", "sound_call"] as const;
export const readOrderRules = async (tx: Tx, branch: string): Promise<OrderRules> => (await tx.selectFrom("order_rules").select(RULES).where("branch_id", "=", branch).executeTakeFirst()) ?? DEFAULT_ORDER_RULES;
export const getOrderRules = (me: string, branch: string) => asMember(me, (db) => readOrderRules(db, branch));

// ---------- Reading ----------
const COLUMNS = ["id", "branch_id", "number", "kind", "channel", "phone", "phone_key", "customer_id", "scheduled_at", "change_from", "missing", "issue_type", "paid_at", "source", "table_name", "area", "name", "note", "status", "reason", "reason_text", "issue", "total", "prep", "created_at", "taken_at", "taken_name", "due_at", "closed_at", "by_timer", "address", "address_note", "lat", "lng", "zone", "zone_minutes", "fee", "code", "code_cut", "reward_stamps", "reward_cut", "reward_back", "stamped", "driver", "failed"] as const;
export type Row = { id: string; branch_id: string; number: number | null; kind: string; channel: string; phone: string; phone_key: string; customer_id: string | null; scheduled_at: Date | null; change_from: number | null; missing: string[]; issue_type: string | null; paid_at: Date | null; source: string; table_name: string; area: string; name: string; note: string; status: string; reason: string | null; reason_text: string; issue: string; total: number; prep: number | null; created_at: Date; taken_at: Date | null; taken_name: string; due_at: Date | null; closed_at: Date | null; by_timer: boolean; address: string; address_note: string; lat: number | null; lng: number | null; zone: number | null; zone_minutes: number; fee: number; code: string; code_cut: number; reward_stamps: number; reward_cut: number; reward_back: boolean; stamped: boolean; driver: string; failed: string };

/** Orders with what was ordered and what happened, ready for the page. */
async function full(tx: Tx, rows: Row[]) {
  const ids = rows.map((r) => r.id);
  const items = ids.length ? await tx.selectFrom("order_items").select(["order_id", "dish_id", "name_bs", "name_en", "qty", "unit", "options", "without", "note", "allergens"]).where("order_id", "in", ids).orderBy("position").execute() : [];
  const log = ids.length ? await tx.selectFrom("order_log").select(["order_id", "id", "at", "who", "what", "status", "text"]).where("order_id", "in", ids).orderBy("id").execute() : [];
  const itemsOf = Map.groupBy(items, (i) => i.order_id), logOf = Map.groupBy(log, (l) => l.order_id);
  return rows.map((r) => ({
    id: r.id, number: r.number, kind: r.kind as Kind, channel: r.channel as Channel, phone: r.phone, scheduledAt: r.scheduled_at?.getTime() ?? null, changeFrom: r.change_from, issueType: r.issue_type, paidAt: r.paid_at?.getTime() ?? null, source: r.source, table: r.table_name, area: r.area, name: r.name, note: r.note, status: r.status as Status, reason: r.reason, reasonText: r.reason_text, issue: r.issue, total: r.total, prep: r.prep,
    createdAt: r.created_at.getTime(), takenAt: r.taken_at?.getTime() ?? null, takenName: r.taken_name, dueAt: r.due_at?.getTime() ?? null, closedAt: r.closed_at?.getTime() ?? null, byTimer: r.by_timer,
    address: r.address, addressNote: r.address_note, at: r.lat !== null && r.lng !== null ? [r.lat, r.lng] as [number, number] : null, zone: r.zone, zoneMinutes: r.zone_minutes, fee: r.fee, code: r.code, codeCut: r.code_cut, rewardCut: r.reward_cut, rewardBack: r.reward_back, stamped: r.stamped, driver: r.driver, failed: r.failed,
    items: (itemsOf.get(r.id) ?? []).map((i) => ({ dish: i.dish_id, name_bs: i.name_bs, name_en: i.name_en, qty: i.qty, unit: i.unit, options: i.options as (Named & { extra?: boolean })[], without: i.without as Named[], note: i.note, allergens: i.allergens as Allergen[] })),
    log: (logOf.get(r.id) ?? []).map((l) => ({ id: l.id, at: l.at.getTime(), who: l.who, what: l.what, status: l.status as Status | null, text: l.text })),
  }));
}
export type OrderView = Awaited<ReturnType<typeof full>>[number];

const serves = async (tx: Tx, branch: string) => (await sql<{ ok: boolean }>`select private.serves_branch(${branch}) as ok`.execute(tx)).rows[0]?.ok ?? false;
const drives = async (tx: Tx, branch: string) => (await sql<{ ok: boolean }>`select private.drives_branch(${branch}) as ok`.execute(tx)).rows[0]?.ok ?? false;
const servicesOf = async (tx: Tx, branch: string) => (await tx.selectFrom("branch_services").select("service").where("branch_id", "=", branch).execute()).map((s) => s.service);
const todayStart = () => new Date(moment(localTime(new Date()).day, 0));

/** The board: everything that is open, and what was finished today. */
export const readBoard = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    if (!(await serves(tx, branch))) return null; // drivers
    await closeByTime(tx, branch);
    const open = await tx.selectFrom("orders").select(COLUMNS).where("branch_id", "=", branch).where("status", "not in", CLOSED).orderBy("created_at").execute();
    // Each on its own, so many calls or tables never push out what was picked up or delivered.
    const ended = tx.selectFrom("orders").select(COLUMNS).where("branch_id", "=", branch).where("status", "in", CLOSED).where("closed_at", ">=", todayStart()).orderBy("closed_at", "desc").limit(30);
    const online = await ended.where("channel", "<>", "tables").execute(), tables = await ended.where("channel", "=", "tables").where("kind", "=", "order").execute(), calls = await ended.where("kind", "<>", "order").execute();
    const closed = [...online, ...tables, ...calls].sort((a, b) => b.closed_at!.getTime() - a.closed_at!.getTime());
    // Picked up on another day, but nobody confirmed the money.
    const due = await tx.selectFrom("orders").select(COLUMNS).where("branch_id", "=", branch).where("channel", "<>", "tables").where("status", "=", "completed").where("paid_at", "is", null).where("closed_at", ">=", new Date(moment(dayPlus(localTime(new Date()).day, -CASH_DAYS), 0))).orderBy("closed_at", "desc").limit(60).execute();
    const shop = await tx.selectFrom("branches").select(["accepting", "paused", "prep_minutes"]).where("id", "=", branch).executeTakeFirstOrThrow();
    const off = (await tx.selectFrom("dishes").select("id").where("branch_id", "=", branch).where("draft", "=", false).where("available", "=", false).execute()).map((d) => d.id);
    return { now: Date.now(), orders: await full(tx, [...open, ...closed, ...due.filter((d) => !closed.some((c) => c.id === d.id))]), rules: await readOrderRules(tx, branch), accepting: shop.accepting, paused: shop.paused, services: await servicesOf(tx, branch), prep: shop.prep_minutes, off, place: (await readArea(tx, branch)).shop };
  });
export type BoardData = NonNullable<Awaited<ReturnType<typeof readBoard>>>;

/** The driver's screen: what waits for a driver, what is on the way, and money that nobody confirmed. A driver sees no other orders, not even in PostgreSQL. */
export const readDeliveries = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    if (!(await serves(tx, branch)) && !(await drives(tx, branch))) return null;
    await closeByTime(tx, branch);
    const rows = await tx.selectFrom("orders").select(COLUMNS).where("branch_id", "=", branch).where("channel", "=", "delivery")
      .where((e) => e.or([e("status", "in", ["ready", "delivering"]), e.and([e("status", "=", "completed"), e("paid_at", "is", null), e("closed_at", ">=", new Date(moment(dayPlus(localTime(new Date()).day, -CASH_DAYS), 0)))])])).orderBy("created_at").limit(100).execute();
    return { now: Date.now(), orders: await full(tx, rows), rules: await readOrderRules(tx, branch), place: (await readArea(tx, branch)).shop };
  });

/** Small and quick: every open page asks for this again and again. `version` changes with every change that the staff should see. */
export const readPulse = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    if (!(await serves(tx, branch)) && !(await drives(tx, branch))) return { version: "", orders: [], bookings: [], pending: 0, now: Date.now(), remind: 60, sounds: { online: "", table: "", call: "" } };
    await closeByTime(tx, branch);
    const { rows } = await sql<{ version: string }>`select concat_ws('/', (select count(*) || ':' || coalesce(max(updated_at)::text, '') from orders where branch_id = ${branch}),
      (select count(*) || ':' || coalesce(max(greatest(created_at, answered_at))::text, '') from bookings where branch_id = ${branch} and source = 'guest')) as version`.execute(tx);
    const orders = await tx.selectFrom("orders").select(["id", "kind", "channel", "number", "table_name", "created_at"]).where("branch_id", "=", branch).where("status", "=", "new").orderBy("created_at").execute();
    const bookings = await tx.selectFrom("bookings").select(["id", "at", "guests"]).where("branch_id", "=", branch).where("source", "=", "guest").where("status", "in", ["pending", "confirmed"]).where("created_at", ">", sql<Date>`now() - interval '10 minutes'`).orderBy("created_at").execute();
    const pending = await tx.selectFrom("bookings").select((e) => e.fn.countAll().as("n")).where("branch_id", "=", branch).where("status", "=", "pending").where("at", ">", sql<Date>`now()`).executeTakeFirst(), rules = await readOrderRules(tx, branch);
    return { version: rows[0].version, pending: Number(pending?.n ?? 0), now: Date.now(), remind: rules.remind_minutes, sounds: { online: rules.sound_online, table: rules.sound_table, call: rules.sound_call }, orders: orders.map((o) => ({ id: o.id, kind: o.kind as Kind, channel: o.channel as Channel, number: o.number, table: o.table_name, at: o.created_at.getTime() })), bookings: bookings.map((b) => ({ id: b.id, at: b.at.getTime(), guests: b.guests })) };
  });
export type Pulse = Awaited<ReturnType<typeof readPulse>>;

/** For the menu: shops with open orders or calls, and how many of them wait for an answer. */
export const newOrders = (me: string) =>
  asMember(me, async (tx) => {
    const { rows } = await sql<{ branch_id: string; n: string }>`select branch_id, count(*) filter (where status = 'new') as n from orders where status not in (${sql.join(CLOSED)}) group by branch_id`.execute(tx);
    return new Map(rows.map((r) => [r.branch_id, { waiting: Number(r.n) }]));
  });

/** Numbers of today for the first page of a shop. */
export const readToday = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    await closeByTime(tx, branch);
    const rows = await tx.selectFrom("orders").select(COLUMNS).where("branch_id", "=", branch).where((e) => e.or([e("created_at", ">=", todayStart()), e("status", "not in", CLOSED)])).orderBy("created_at").execute();
    const top = await sql<Named & { n: string }>`select max(i.name_bs) as name_bs, max(i.name_en) as name_en, sum(i.qty) as n from order_items i join orders o on o.id = i.order_id
      where o.branch_id = ${branch} and o.status = 'completed' and (o.issue = '' or o.paid_at is not null) and o.created_at > now() - interval '30 days' group by coalesce(i.dish_id::text, i.name_bs) order by sum(i.qty) desc, 1 limit 6`.execute(tx);
    const orders = rows.filter((r) => r.kind === "order"), today = orders.filter((r) => r.created_at >= todayStart()), done = today.filter((r) => r.status === "completed" && (!r.issue || r.paid_at));
    const open = await full(tx, rows.filter((r) => isOpen(r.status)));
    return { orders: today.length, done: done.length, value: done.reduce((n, r) => n + r.total, 0), open, top: top.rows.map((r) => ({ name_bs: r.name_bs, name_en: r.name_en, n: Number(r.n) })) };
  });

// ---------- A new order ----------
export type Ready = { line: Line; dish: Named & { id: string; allergens: string[]; weekdays: number[] | null }; priced: Priced };
/** The lines with the prices of this moment. Null in the place of a line that cannot be ordered any more. */
export async function priceAll(tx: Tx, branch: string, lines: Line[]): Promise<(Ready | null)[]> {
  const { weekday } = localTime(new Date()), groups = await readGroups(tx, branch);
  const dishes = await tx.selectFrom("dishes").select(["id", "name_bs", "name_en", "price", "available", "groups", "parts", "allergens", "weekdays"]).where("branch_id", "=", branch).where("draft", "=", false)
    .where((e) => e.or([e("weekdays", "is", null), sql<boolean>`(${weekday}::integer = any (weekdays) and private.has_function(${branch}, 'daily'))`])).where("id", "in", lines.map((l) => l.dish)).execute();
  return lines.map((line) => {
    const dish = dishes.find((d) => d.id === line.dish), priced = priceLine(line, dish && { ...dish, parts: dish.parts as Part[] }, groups);
    return dish && priced ? { line, dish, priced } : null;
  });
}
export const totalOf = (list: Ready[]) => list.reduce((n, x) => n + x.priced.unit * x.line.qty, 0);
/** All lines, or a refusal when the shop changed something since the guest looked. */
export async function checkedLines(tx: Tx, branch: string, lines: Line[], total: number): Promise<Ready[]> {
  const list = await priceAll(tx, branch, lines), ready = list.filter((x) => x !== null);
  if (ready.length < list.length) throw new Refused("cart.gone");
  if (totalOf(ready) !== total) throw new Refused("cart.newTotal");
  return ready;
}

/** Where a delivery goes, with the zone as it was at the moment of the order. */
export type Drop = { address: string; note: string; at: [number, number]; zone: Zone; fee: number };
type NewOrder = { /** The paid place that brought the customer. */ via?: string; kind: Kind; source: "guest" | "staff"; /** Without a table the order is picked up, or delivered to `drop`. */ table?: { id: string; name: string; area: string }; drop?: Drop; /** The promo code, already checked by `takeCode`. */ deal?: Deal | null; /** The loyalty reward, already checked by `takeReward`. */ reward?: Reward | null; customer?: string; name?: string; phone?: string; scheduled_at?: Date; change_from?: number; note: string; status: Status; prep?: number; due_at?: Date; taken?: { id: string; name: string }; guest_hash?: string; once?: string };
/** Saves an order or a call. The caller already holds the lock of the shop. */
export async function insertOrder(tx: Tx, branch: string, o: NewOrder, list: Ready[]) {
  const id = randomUUID(), now = new Date(), number = o.kind === "order" ? ((await tx.selectFrom("orders").select((e) => e.fn.max("number").as("n")).where("branch_id", "=", branch).executeTakeFirst())?.n ?? 1000) + 1 : null, food = totalOf(list), cut = cutOf(o.deal, food);
  await tx.insertInto("orders").values({
    id, branch_id: branch, number, kind: o.kind, source: o.source, ...(o.table ? { table_id: o.table.id, table_name: o.table.name, area: o.table.area } : { channel: o.drop ? "delivery" : "pickup", phone: o.phone ?? "", phone_key: phoneKey(o.phone ?? ""), ...(o.drop ? { address: o.drop.address, address_note: o.drop.note, lat: o.drop.at[0], lng: o.drop.at[1], zone: o.drop.zone.n, zone_minutes: o.drop.zone.minutes, fee: o.drop.fee } : {}) }), name: o.name ?? "", note: o.note, status: o.status, total: food + (o.drop?.fee ?? 0) - cut - (o.reward?.cut ?? 0), ...(o.reward ? { reward_card: o.reward.card, reward_stamps: o.reward.stamps, reward_cut: o.reward.cut } : {}), ...(o.deal ? { code: o.deal.code, code_cut: cut } : {}), created_at: now,
    prep: o.prep ?? null, due_at: o.due_at ?? null, ...(o.taken ? { taken_at: now, taken_by: o.taken.id, taken_name: o.taken.name } : {}), ...(o.customer ? { customer_id: o.customer } : {}), ...(o.scheduled_at ? { scheduled_at: o.scheduled_at } : {}), ...(o.change_from ? { change_from: o.change_from } : {}), ...(o.guest_hash ? { guest_hash: o.guest_hash } : {}), ...(o.once ? { once: o.once } : {}), ...(o.via ? { via: o.via } : {}),
  }).execute();
  const plain = ({ name_bs, name_en }: Named) => ({ name_bs, name_en });
  if (list.length)
    await tx.insertInto("order_items").values(list.map(({ line, dish, priced }, position) => ({
      order_id: id, branch_id: branch, position, dish_id: dish.id, ...plain(dish), qty: line.qty, unit: priced.unit, options: JSON.stringify(priced.options.map((c) => ({ ...plain(c), price: c.price, extra: c.extra }))), without: JSON.stringify(priced.without.map(plain)), note: line.note, allergens: dish.allergens, choices: JSON.stringify(line.choices), left_out: line.without,
    }))).execute();
  await tx.insertInto("order_log").values({ order_id: id, branch_id: branch, at: now, what: "status", status: o.status, user_id: o.taken?.id ?? null, who: o.taken?.name ?? "" }).execute();
  return number;
}

// ---------- The staff ----------
type Me = { id: string; name: string };
/** One change by the staff after another, with the newest state of the shop. */
const work = <T>(me: string, branch: string, run: (tx: Tx, who: Me) => Promise<T>, /** Drivers may do it too. PostgreSQL shows them only deliveries. */ drivers = false) =>
  asMember(me, async (tx) => {
    if (!(await serves(tx, branch)) && !(drivers && (await drives(tx, branch)))) throw new NotAllowed();
    await oneOrderAtATime(tx, branch);
    await closeByTime(tx, branch);
    const who = await tx.selectFrom("users").select(["id", "name"]).where("id", "=", me).executeTakeFirstOrThrow();
    return run(tx, who);
  });

/** The order, if it is still as the screen showed it. */
async function find(tx: Tx, a: { branch: string; id: string }, fits: (o: Row) => boolean): Promise<Row> {
  const o = await tx.selectFrom("orders").select(COLUMNS).where("id", "=", a.id).where("branch_id", "=", a.branch).executeTakeFirst();
  if (!o || !fits(o)) throw new Refused("board.changed");
  return o;
}
type Change = { status?: Status; reason?: string | null; reason_text?: string; issue?: string; prep?: number; taken_at?: Date; taken_by?: string; taken_name?: string; due_at?: Date | null; closed_at?: Date | null; by_timer?: boolean; missing?: string[]; issue_type?: string | null; paid_at?: Date | null; paid_by?: string | null; driver?: string; failed?: string };
async function change(tx: Tx, who: Me, o: Row, values: Change, note?: { what: "status" | "time" | "fixed" | "note" | "paid" | "unpaid" | "driver" | "failed" | "retry"; text?: string }) {
  await tx.updateTable("orders").set(values).where("id", "=", o.id).execute();
  if (note) await tx.insertInto("order_log").values({ order_id: o.id, branch_id: o.branch_id, at: new Date(), user_id: who.id, who: who.name, what: note.what, status: values.status ?? null, text: note.text ?? "" }).execute();
  if (values.status && note?.what === "status") await tellOrder(o, values.status);
  if (values.status || values.paid_at !== undefined) await asSystem(tx, () => followOrder(tx, o.id)); // stamps and rewards of the customer
}

/** Says yes: to an order with the time that it needs. A call has no steps, so it is finished when somebody takes it. */
export const acceptOrder = (me: string, a: z.output<typeof orderAccept>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.status === "new"), taken = { taken_at: new Date(), taken_by: who.id, taken_name: who.name };
    if (o.kind !== "order") return change(tx, who, o, { ...taken, status: "completed", closed_at: taken.taken_at }, { what: "status" });
    if (!a.minutes) throw new Refused("error.numbers");
    const { workflow } = await readOrderRules(tx, a.branch);
    await change(tx, who, o, { ...taken, status: workflow === "simple" ? "preparing" : "accepted", prep: a.minutes, due_at: new Date(Math.max(Date.now() + a.minutes * MIN, (o.scheduled_at?.getTime() ?? 0) - o.zone_minutes * MIN)) }, { what: "status", text: `${a.minutes} min` });
  });

/** The next step, only from the step that the screen showed. */
export const stepOrder = (me: string, a: z.output<typeof orderStep>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.status === a.status), next = nextStep(o, (await readOrderRules(tx, a.branch)).workflow);
    if (!next || o.failed) throw new Refused("board.changed");
    await change(tx, who, o, { status: next, ...(next === "completed" ? { closed_at: new Date() } : {}) }, { what: "status" });
  }, true);

// ---------- Drivers ----------
const waits = (x: Row) => x.channel === "delivery" && (x.status === "ready" || x.status === "delivering");
/** Who drives. A name and not an account, because the owner or a waiter may also drive. */
export const assignDriver = (me: string, a: z.output<typeof driverName>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, waits);
    await change(tx, who, o, { driver: a.driver }, { what: "driver", text: a.driver });
  }, true);
/** Nobody opened, a wrong address and so on. The order waits until somebody tries again or closes it. */
export const failDelivery = (me: string, a: z.output<typeof failedDelivery>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.status === "delivering" && !x.failed);
    await change(tx, who, o, { failed: a.failed }, { what: "failed", text: a.failed });
  }, true);
export const retryDelivery = (me: string, a: z.output<typeof orderRef>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.status === "delivering" && x.failed !== "");
    await change(tx, who, o, { failed: "" }, { what: "retry" });
  }, true);

export const MORE = 5;
export const moreTime = (me: string, a: z.output<typeof orderRef>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.kind === "order" && (x.status === "accepted" || x.status === "preparing") && x.due_at !== null);
    await change(tx, who, o, { prep: Math.min(600, (o.prep ?? 0) + MORE), due_at: new Date(o.due_at!.getTime() + MORE * MIN) }, { what: "time", text: `+${MORE} min` });
  });

/** The dishes of the order that ran out. They can leave the menu at once. */
async function ranOut(tx: Tx, o: Row, wanted: string[], off: boolean) {
  const items = wanted.length ? await tx.selectFrom("order_items").select(["dish_id", "name_bs"]).where("order_id", "=", o.id).where("dish_id", "in", wanted).orderBy("position").execute() : [], missing = [...new Set(items.map((i) => i.dish_id!))];
  if (!missing.length) throw new Refused("error.missing");
  if (off) for (const id of missing) await sql`select private.set_dish_available(${id}, false)`.execute(tx);
  return { missing, text: [...new Set(items.map((i) => i.name_bs))].join(", ").slice(0, 200) };
}
/** Says no to a new order or call. After the shop accepted, only failOrder can close it without a sale. */
export const rejectOrder = (me: string, a: z.output<typeof orderReject>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, canReject);
    if ((o.kind !== "order" && a.reason !== "other") || (a.reason === "zone" && o.channel !== "delivery")) throw new Refused("error.reason");
    let missing: string[] = [], text = a.reason === "other" ? a.reason_text : "";
    if (a.reason === "missing") ({ missing, text } = await ranOut(tx, o, a.missing, a.off));
    await change(tx, who, o, { status: "rejected", reason: a.reason, reason_text: text, missing, closed_at: new Date() }, { what: "status", text });
    if (o.kind === "order") await logForShop(tx, me, a.branch, "order_rejected", `K-${o.number}`);
  });

const DAY = 24 * 60 * MIN;
/** The clock or a person completed it, but that was not right. */
export const fixOrder = (me: string, a: z.output<typeof orderFix>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.kind === "order" && x.channel === "tables" && (x.status === "completed" || (x.status === "unfulfilled" && a.result === "progress")));
    if (a.result === "issue") await change(tx, who, o, { status: "unfulfilled", reason: "other", reason_text: a.reason_text }, { what: "fixed", text: a.reason_text }); // no sale
    else {
      if (Date.now() - o.created_at.getTime() > DAY) throw new Refused("board.tooOld");
      await change(tx, who, o, { status: "preparing", reason: null, reason_text: "", missing: [], closed_at: null, by_timer: false, due_at: new Date(Date.now() + MORE * MIN) }, { what: "fixed", text: a.reason_text });
    }
    await logForShop(tx, me, a.branch, "order_fixed", `K-${o.number}`);
  });

/** An order that is picked up or delivered: it was completed too early, or the customer did not get it. */
export const fixOutcome = (me: string, a: z.output<typeof outcomeFix>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.channel !== "tables" && x.status === "completed"), issue = { issue: a.reason_text, issue_type: a.issue_type }, note = { what: "fixed" as const, text: a.reason_text };
    if (a.result === "preparing") {
      if (o.paid_at) throw new Refused("cash.paidFirst");
      if (Date.now() - o.created_at.getTime() > DAY) throw new Refused("board.tooOld");
      await change(tx, who, o, { status: "preparing", issue: "", issue_type: null, failed: "", closed_at: null, by_timer: false, due_at: new Date(Date.now() + MORE * MIN) }, note);
    } else await change(tx, who, o, { ...issue, ...(o.paid_at ? {} : { status: "noshow" }) }, note); // paid already: only the problem is written down
    await logForShop(tx, me, a.branch, "order_fixed", `K-${o.number}`);
  });

/** An accepted order will not be completed. When the shop could not do it, nothing counts against the customer. When nobody came, took or paid it, it does. */
export const failOrder = (me: string, a: z.output<typeof orderFail>) =>
  work(me, a.branch, async (tx, who) => {
    const { workflow } = await readOrderRules(tx, a.branch), o = await find(tx, a, canFail), closed_at = new Date();
    if (!faultsFor(o, workflow).includes(a.reason)) throw new Refused("error.reason");
    if (isShopFault(a.reason)) {
      const { missing, text } = a.reason === "missing" ? await ranOut(tx, o, a.missing, a.off) : { missing: [], text: a.reason === "other" ? a.reason_text : "" };
      await change(tx, who, o, { status: "unfulfilled", reason: a.reason, reason_text: text, missing, closed_at }, { what: "status", text });
      return logForShop(tx, me, a.branch, "order_unfulfilled", `K-${o.number}`);
    }
    await change(tx, who, o, { status: "noshow", issue_type: a.reason, issue: o.failed, closed_at }, { what: "status" });
    await logForShop(tx, me, a.branch, "order_noshow", `K-${o.number}`);
  });

const due = (x: Row) => cashDue({ ...x, paidAt: x.paid_at?.getTime() ?? null });
/** The staff or the driver has the money of an order that was picked up or delivered. */
export const collectCash = (me: string, a: z.output<typeof orderRef>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, due);
    await change(tx, who, o, { paid_at: new Date(), paid_by: who.id }, { what: "paid" });
  }, true);
/** Takes it back, with a reason. Not after the day of the payment was closed. Who and why stays in the history. */
export const uncollectCash = (me: string, a: z.output<typeof unpaid>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.paid_at !== null);
    if (await tx.selectFrom("cash_days").select("day").where("branch_id", "=", a.branch).where("day", "=", sql<string>`${localTime(o.paid_at!).day}::date`).executeTakeFirst()) throw new Refused("mix.uncollectClosed");
    await change(tx, who, o, { paid_at: null, paid_by: null }, { what: "unpaid", text: [a.why, a.reason_text].filter(Boolean).join(": ") });
    await logForShop(tx, me, a.branch, "order_unpaid", `K-${o.number}`);
  });

/** Only the staff sees it. */
export const addOrderNote = (me: string, a: z.output<typeof orderNote>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, () => true);
    await tx.insertInto("order_log").values({ order_id: o.id, branch_id: o.branch_id, at: new Date(), user_id: who.id, who: who.name, what: "note", text: a.text }).execute();
  });

/** A guest without a phone, or one who called for pickup or delivery. The staff already knows about the order, so it is never "new". */
export const orderByStaff = (me: string, d: z.output<typeof staffOrder>) =>
  work(me, d.branch, async (tx, who) => {
    const old = await tx.selectFrom("orders").select("number").where("once", "=", d.once).where("branch_id", "=", d.branch).executeTakeFirst();
    if (old) return old.number; // sent already, only the answer got lost
    const shop = await tx.selectFrom("branches").select(["accepting", "paused", "prep_minutes"]).where("id", "=", d.branch).executeTakeFirstOrThrow();
    if (!(await servicesOf(tx, d.branch)).includes(d.type) || !shop.accepting || shop.paused.includes(d.type)) throw new Refused("order.paused");
    const table = d.type !== "tables" ? undefined : await tx.selectFrom("shop_tables").select(["id", "name", "area"]).where("branch_id", "=", d.branch).where("id", "=", d.table).where("removed", "=", false).executeTakeFirst();
    if (!table && d.type === "tables") throw new Refused("error.choose");
    const list = await checkedLines(tx, d.branch, d.lines, d.total), { workflow } = await readOrderRules(tx, d.branch), deal = await takeCode(tx, d.branch, d, d.type, { phoneKey: phoneKey(d.type === "tables" ? "" : d.phone) });
    let drop: Drop | undefined;
    if (d.type === "delivery") {
      const zone = zoneAt(await readArea(tx, d.branch), d.pin); // below the minimum the staff may still say yes
      if (!zone) throw new Refused("error.zone");
      drop = { address: d.street, note: d.addressNote, at: d.pin!, zone, fee: feeWith(deal, zone, d.total) };
      if (drop.fee !== d.fee) throw new Refused("cart.newTotal");
    }
    return insertOrder(tx, d.branch, { kind: "order", source: "staff", table, drop, deal, name: d.name, phone: d.phone, note: d.note, status: workflow === "simple" ? "preparing" : "accepted", prep: shop.prep_minutes, due_at: new Date(Date.now() + shop.prep_minutes * MIN), taken: who, once: d.once }, list);
  });

// ---------- Rules, by the owner or manager ----------
async function saveOrderRules(tx: Tx, me: string, branch: string, values: Partial<OrderRules>) {
  const next = { ...(await readOrderRules(tx, branch)), ...values };
  await tx.insertInto("order_rules").values({ branch_id: branch, ...next }).onConflict((c) => c.column("branch_id").doUpdateSet(next)).execute();
  await logForShop(tx, me, branch, "order_rules", "");
}
export const setAccepting = (me: string, a: z.output<typeof accepting>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("branches").set({ accepting: a.on }).where("id", "=", a.branch).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await logForShop(tx, me, a.branch, a.on ? "orders_on" : "orders_off", "");
  });
const needsSteps = (screens: string[]) => screens.includes("kitchen") || screens.includes("driver");
export const setWorkflow = (me: string, a: z.output<typeof workflow>) =>
  asMember(me, async (tx) => {
    if (a.workflow === "simple" && needsSteps((await readOrderRules(tx, a.branch)).screens)) throw new Refused("flow.kitchen");
    await saveOrderRules(tx, me, a.branch, { workflow: a.workflow });
  });
/** The screens of the kitchen and the driver need all steps. */
export const saveScreens = (me: string, a: z.output<typeof screens>) => asMember(me, (tx) => saveOrderRules(tx, me, a.branch, { screens: a.screens, ...(needsSteps(a.screens) ? { workflow: "full" } : {}) }));
export const saveSound = (me: string, a: z.output<typeof sound>) => asMember(me, (tx) => saveOrderRules(tx, me, a.branch, { [`sound_${a.what}`]: a.sound }));
export const saveLate = (me: string, a: z.output<typeof lateLimit>) => asMember(me, (tx) => saveOrderRules(tx, me, a.branch, { ...(a.late_order ? { late_minutes: a.late_order } : {}), ...(a.late_pickup ? { pickup_minutes: a.late_pickup } : {}) }));
export const saveTimed = (me: string, a: z.output<typeof timedSwitch>) => asMember(me, (tx) => saveOrderRules(tx, me, a.branch, { timed: a.on }));
export const saveQrRules = (me: string, { branch, ...rules }: z.output<typeof qrRules>) => asMember(me, (tx) => saveOrderRules(tx, me, branch, rules));

// ---------- All orders, of one shop or for Admin of all shops ----------
const words = (x: ReturnType<typeof sql>) => sql`translate(lower(${x}), 'čćšžđČĆŠŽĐ', 'ccszdccszd')`;
/** `q` without marks, see `plain` in src/core/menu.ts. A search looks through all days, unless exact dates were chosen. */
export const searchOrders = (me: string, branch: string | null, f: OrderSearch, q: string) =>
  asMember(me, async (tx) => {
    if (branch && !(await serves(tx, branch))) return null;
    await closeByTime(tx, branch);
    const today = localTime(new Date()).day, from = f.from ? moment(f.from, 0) : q || !f.days || f.to ? null : moment(dayPlus(today, 1 - f.days), 0), to = f.to ? moment(dayPlus(f.to, 1), 0) : null;
    let list = tx.selectFrom("orders as o").innerJoin("branches as b", "b.id", "o.branch_id").innerJoin("cities as c", "c.id", "b.city_id").where("o.kind", "=", "order");
    if (branch) list = list.where("o.branch_id", "=", branch);
    if (f.shop) list = list.where("b.slug", "=", f.shop);
    if (f.city) list = list.where("b.city_id", "=", f.city);
    if (from !== null) list = list.where("o.created_at", ">=", new Date(from));
    if (to !== null) list = list.where("o.created_at", "<", new Date(to));
    if (f.status) list = f.status === "live" ? list.where("o.status", "not in", CLOSED) : list.where("o.status", "=", f.status);
    if (f.type) list = list.where("o.channel", "=", f.type);
    const digits = f.q.replace(/\D/g, ""), called = digits.length >= 5 ? sql`or strpos(o.phone_key, ${phoneKey(f.q)}) > 0` : sql``;
    if (q) list = list.where(sql<boolean>`(strpos(${words(sql`concat_ws(' ', 'K-' || o.number, o.name, o.address, 'sto ' || o.table_name, b.name, o.code)`)}, ${q}) > 0 ${called}
      or exists (select 1 from order_items i where i.order_id = o.id and strpos(${words(sql`i.name_bs || ' ' || i.name_en`)}, ${q}) > 0))`);
    const sums = await list.select([sql<string>`count(*)`.as("n"), sql<string>`coalesce(sum(o.total) filter (where o.status = 'completed' and (o.issue = '' or o.paid_at is not null)), 0)`.as("value")]).executeTakeFirstOrThrow();
    const n = Number(sums.n), pages = Math.max(1, Math.ceil(n / PAGE)), page = Math.min(f.page, pages);
    const rows = await list.select(COLUMNS.map((k) => `o.${k}` as const)).select(["b.name as shop", "b.slug", "c.name as city"]).orderBy("o.created_at", "desc").orderBy("o.id").limit(PAGE).offset((page - 1) * PAGE).execute();
    const orders = await full(tx, rows), keys = [...new Set(rows.map((r) => r.phone_key).filter(Boolean))], people = [...new Set(rows.flatMap((r) => r.customer_id ?? []))];
    // The last orders of the same people in the same shop, to answer "what did they have before?".
    let others = tx.selectFrom("orders").select(["id", "branch_id", "number", "status", "total", "created_at", "customer_id", "phone_key"]).where("kind", "=", "order");
    if (branch) others = others.where("branch_id", "=", branch);
    const before = keys.length || people.length ? await others.where((e) => e.or([...(keys.length ? [e("phone_key", "in", keys)] : []), ...(people.length ? [e("customer_id", "in", people)] : [])])).orderBy("created_at", "desc").limit(500).execute() : [];
    const sameOf = (r: Row) => before.filter((b) => b.id !== r.id && b.branch_id === r.branch_id && ((r.phone_key && b.phone_key === r.phone_key) || (r.customer_id && b.customer_id === r.customer_id)));
    return { n, value: Number(sums.value), page, pages, orders: orders.map((o, i) => ({ ...o, branch: rows[i].branch_id, same: sameOf(rows[i]).length, before: sameOf(rows[i]).slice(0, 4).map((b) => ({ id: b.id, number: b.number, status: b.status, total: b.total, at: b.created_at.getTime() })), shop: rows[i].shop, slug: rows[i].slug, city: rows[i].city })) };
  });
export type FoundOrders = NonNullable<Awaited<ReturnType<typeof searchOrders>>>;

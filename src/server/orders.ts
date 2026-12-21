import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import type { z } from "zod";
import { dayPlus, localTime, MIN, moment } from "@/core/hours";
import type { Allergen } from "@/core/menu";
import type { accepting, lateLimit, orderAccept, orderFix, orderNote, orderRef, orderReject, orderStep, qrRules, screens, sound, staffOrder, workflow } from "@/core/order-input";
import {
  canReject, DEFAULT_ORDER_RULES, isOpen, nextStep, PAGE, priceLine,
  type Kind, type Line, type Named, type OrderRules, type OrderSearch, type Part, type Priced, type Status,
} from "@/core/orders";
import { asMember } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { logForShop, readGroups, type Tx } from "./menu";

/* Orders and the calls of a table, as the staff works with them. Guests order in guest-orders.ts. */

/** New orders and changes of one shop go one after another, so numbers and steps never get mixed up. */
export const oneOrderAtATime = (tx: Tx, branch: string) => sql`select pg_advisory_xact_lock(hashtextextended(${`orders:${branch}`}, 0))`.execute(tx);
/** Closes what the clock closes. Without a shop: in all shops. */
export const closeByTime = (tx: Tx, branch: string | null) => sql`select private.close_by_time(${branch}::uuid, ${new Date()})`.execute(tx);

const RULES = ["workflow", "screens", "late_minutes", "session_minutes", "call_pause", "order_pause", "remind_minutes", "escalate_minutes", "close_minutes", "sound_online", "sound_table", "sound_call"] as const;
export const readOrderRules = async (tx: Tx, branch: string): Promise<OrderRules> => (await tx.selectFrom("order_rules").select(RULES).where("branch_id", "=", branch).executeTakeFirst()) ?? DEFAULT_ORDER_RULES;
export const getOrderRules = (me: string, branch: string) => asMember(me, (db) => readOrderRules(db, branch));

// ---------- Reading ----------
const COLUMNS = ["id", "branch_id", "number", "kind", "source", "table_name", "area", "name", "note", "status", "reason", "reason_text", "issue", "total", "prep", "created_at", "taken_at", "taken_name", "due_at", "closed_at", "by_timer"] as const;
type Row = { id: string; branch_id: string; number: number | null; kind: string; source: string; table_name: string; area: string; name: string; note: string; status: string; reason: string | null; reason_text: string; issue: string; total: number; prep: number | null; created_at: Date; taken_at: Date | null; taken_name: string; due_at: Date | null; closed_at: Date | null; by_timer: boolean };

/** Orders with what was ordered and what happened, ready for the page. */
async function full(tx: Tx, rows: Row[]) {
  const ids = rows.map((r) => r.id);
  const items = ids.length ? await tx.selectFrom("order_items").select(["order_id", "dish_id", "name_bs", "name_en", "qty", "unit", "options", "without", "note", "allergens"]).where("order_id", "in", ids).orderBy("position").execute() : [];
  const log = ids.length ? await tx.selectFrom("order_log").select(["order_id", "id", "at", "who", "what", "status", "text"]).where("order_id", "in", ids).orderBy("id").execute() : [];
  const itemsOf = Map.groupBy(items, (i) => i.order_id), logOf = Map.groupBy(log, (l) => l.order_id);
  return rows.map((r) => ({
    id: r.id, number: r.number, kind: r.kind as Kind, source: r.source, table: r.table_name, area: r.area, name: r.name, note: r.note, status: r.status as Status, reason: r.reason, reasonText: r.reason_text, issue: r.issue, total: r.total, prep: r.prep,
    createdAt: r.created_at.getTime(), takenAt: r.taken_at?.getTime() ?? null, takenName: r.taken_name, dueAt: r.due_at?.getTime() ?? null, closedAt: r.closed_at?.getTime() ?? null, byTimer: r.by_timer,
    items: (itemsOf.get(r.id) ?? []).map((i) => ({ dish: i.dish_id, name_bs: i.name_bs, name_en: i.name_en, qty: i.qty, unit: i.unit, options: i.options as (Named & { extra?: boolean })[], without: i.without as Named[], note: i.note, allergens: i.allergens as Allergen[] })),
    log: (logOf.get(r.id) ?? []).map((l) => ({ id: l.id, at: l.at.getTime(), who: l.who, what: l.what, status: l.status as Status | null, text: l.text })),
  }));
}
export type OrderView = Awaited<ReturnType<typeof full>>[number];

const serves = async (tx: Tx, branch: string) => (await sql<{ ok: boolean }>`select private.serves_branch(${branch}) as ok`.execute(tx)).rows[0]?.ok ?? false;
const todayStart = () => new Date(moment(localTime(new Date()).day, 0));

/** The board: everything that is open, and what was finished today. */
export const readBoard = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    if (!(await serves(tx, branch))) return null; // drivers
    await closeByTime(tx, branch);
    const open = await tx.selectFrom("orders").select(COLUMNS).where("branch_id", "=", branch).where("status", "not in", ["completed", "rejected"]).orderBy("created_at").execute();
    const closed = await tx.selectFrom("orders").select(COLUMNS).where("branch_id", "=", branch).where("status", "in", ["completed", "rejected"]).where("closed_at", ">=", todayStart()).orderBy("closed_at", "desc").limit(40).execute();
    const shop = await tx.selectFrom("branches").select(["accepting", "paused", "prep_minutes"]).where("id", "=", branch).executeTakeFirstOrThrow();
    const off = (await tx.selectFrom("dishes").select("id").where("branch_id", "=", branch).where("draft", "=", false).where("available", "=", false).execute()).map((d) => d.id);
    return { now: Date.now(), orders: await full(tx, [...open, ...closed]), rules: await readOrderRules(tx, branch), accepting: shop.accepting, paused: shop.paused.includes("tables"), prep: shop.prep_minutes, off };
  });
export type BoardData = NonNullable<Awaited<ReturnType<typeof readBoard>>>;

/** Small and quick: every open page asks for this again and again. `version` changes with every change that the staff should see. */
export const readPulse = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    if (!(await serves(tx, branch))) return { version: "", orders: [], bookings: [], pending: 0, now: Date.now(), remind: 60, sounds: { online: "", table: "", call: "" } };
    await closeByTime(tx, branch);
    const { rows } = await sql<{ version: string }>`select concat_ws('/', (select count(*) || ':' || coalesce(max(updated_at)::text, '') from orders where branch_id = ${branch}),
      (select count(*) || ':' || coalesce(max(greatest(created_at, answered_at))::text, '') from bookings where branch_id = ${branch} and source = 'guest')) as version`.execute(tx);
    const orders = await tx.selectFrom("orders").select(["id", "kind", "table_name", "created_at"]).where("branch_id", "=", branch).where("status", "=", "new").orderBy("created_at").execute();
    const bookings = await tx.selectFrom("bookings").select(["id", "at", "guests"]).where("branch_id", "=", branch).where("source", "=", "guest").where("status", "in", ["pending", "confirmed"]).where("created_at", ">", sql<Date>`now() - interval '10 minutes'`).orderBy("created_at").execute();
    const pending = await tx.selectFrom("bookings").select((e) => e.fn.countAll().as("n")).where("branch_id", "=", branch).where("status", "=", "pending").where("at", ">", sql<Date>`now()`).executeTakeFirst(), rules = await readOrderRules(tx, branch);
    return { version: rows[0].version, pending: Number(pending?.n ?? 0), now: Date.now(), remind: rules.remind_minutes, sounds: { online: rules.sound_online, table: rules.sound_table, call: rules.sound_call }, orders: orders.map((o) => ({ id: o.id, kind: o.kind as Kind, table: o.table_name, at: o.created_at.getTime() })), bookings: bookings.map((b) => ({ id: b.id, at: b.at.getTime(), guests: b.guests })) };
  });
export type Pulse = Awaited<ReturnType<typeof readPulse>>;

/** For the menu: shops with open orders or calls, and how many of them wait for an answer. */
export const newOrders = (me: string) =>
  asMember(me, async (tx) => {
    const { rows } = await sql<{ branch_id: string; n: string }>`select branch_id, count(*) filter (where status = 'new') as n from orders where status not in ('completed', 'rejected') group by branch_id`.execute(tx);
    return new Map(rows.map((r) => [r.branch_id, { waiting: Number(r.n) }]));
  });

/** Numbers of today for the first page of a shop. */
export const readToday = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    await closeByTime(tx, branch);
    const rows = await tx.selectFrom("orders").select(COLUMNS).where("branch_id", "=", branch).where((e) => e.or([e("created_at", ">=", todayStart()), e("status", "not in", ["completed", "rejected"])])).orderBy("created_at").execute();
    const top = await sql<Named & { n: string }>`select max(i.name_bs) as name_bs, max(i.name_en) as name_en, sum(i.qty) as n from order_items i join orders o on o.id = i.order_id
      where o.branch_id = ${branch} and o.status = 'completed' and o.issue = '' and o.created_at > now() - interval '30 days' group by coalesce(i.dish_id::text, i.name_bs) order by sum(i.qty) desc, 1 limit 6`.execute(tx);
    const orders = rows.filter((r) => r.kind === "order"), today = orders.filter((r) => r.created_at >= todayStart()), done = today.filter((r) => r.status === "completed" && !r.issue);
    const open = await full(tx, rows.filter((r) => isOpen(r.status)));
    return { orders: today.length, done: done.length, value: done.reduce((n, r) => n + r.total, 0), open, top: top.rows.map((r) => ({ name_bs: r.name_bs, name_en: r.name_en, n: Number(r.n) })) };
  });

// ---------- A new order ----------
export type Ready = { line: Line; dish: Named & { id: string; allergens: string[] }; priced: Priced };
/** The lines with the prices of this moment. Null in the place of a line that cannot be ordered any more. */
export async function priceAll(tx: Tx, branch: string, lines: Line[]): Promise<(Ready | null)[]> {
  const { weekday } = localTime(new Date()), groups = await readGroups(tx, branch);
  const dishes = await tx.selectFrom("dishes").select(["id", "name_bs", "name_en", "price", "available", "groups", "parts", "allergens"]).where("branch_id", "=", branch).where("draft", "=", false)
    .where((e) => e.or([e("weekdays", "is", null), sql<boolean>`${weekday}::integer = any (weekdays)`])).where("id", "in", lines.map((l) => l.dish)).execute();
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

type NewOrder = { kind: Kind; source: "guest" | "staff"; table: { id: string; name: string; area: string }; name?: string; note: string; status: Status; prep?: number; due_at?: Date; taken?: { id: string; name: string }; guest_hash?: string; once?: string };
/** Saves an order or a call. The caller already holds the lock of the shop. */
export async function insertOrder(tx: Tx, branch: string, o: NewOrder, list: Ready[]) {
  const id = randomUUID(), now = new Date(), number = o.kind === "order" ? ((await tx.selectFrom("orders").select((e) => e.fn.max("number").as("n")).where("branch_id", "=", branch).executeTakeFirst())?.n ?? 1000) + 1 : null;
  await tx.insertInto("orders").values({
    id, branch_id: branch, number, kind: o.kind, source: o.source, table_id: o.table.id, table_name: o.table.name, area: o.table.area, name: o.name ?? "", note: o.note, status: o.status, total: totalOf(list), created_at: now,
    prep: o.prep ?? null, due_at: o.due_at ?? null, ...(o.taken ? { taken_at: now, taken_by: o.taken.id, taken_name: o.taken.name } : {}), ...(o.guest_hash ? { guest_hash: o.guest_hash } : {}), ...(o.once ? { once: o.once } : {}),
  }).execute();
  const plain = ({ name_bs, name_en }: Named) => ({ name_bs, name_en });
  if (list.length)
    await tx.insertInto("order_items").values(list.map(({ line, dish, priced }, position) => ({
      order_id: id, branch_id: branch, position, dish_id: dish.id, ...plain(dish), qty: line.qty, unit: priced.unit, options: JSON.stringify(priced.options.map((c) => ({ ...plain(c), price: c.price, extra: c.extra }))), without: JSON.stringify(priced.without.map(plain)), note: line.note, allergens: dish.allergens,
    }))).execute();
  await tx.insertInto("order_log").values({ order_id: id, branch_id: branch, at: now, what: "status", status: o.status, user_id: o.taken?.id ?? null, who: o.taken?.name ?? "" }).execute();
  return number;
}

// ---------- The staff ----------
type Me = { id: string; name: string };
/** One change by the staff after another, with the newest state of the shop. */
const work = <T>(me: string, branch: string, run: (tx: Tx, who: Me) => Promise<T>) =>
  asMember(me, async (tx) => {
    if (!(await serves(tx, branch))) throw new NotAllowed();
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
type Change = { status?: Status; reason?: string | null; reason_text?: string; issue?: string; prep?: number; taken_at?: Date; taken_by?: string; taken_name?: string; due_at?: Date | null; closed_at?: Date | null; by_timer?: boolean };
async function change(tx: Tx, who: Me, o: Row, values: Change, note?: { what: "status" | "time" | "fixed"; text?: string }) {
  await tx.updateTable("orders").set(values).where("id", "=", o.id).execute();
  if (note) await tx.insertInto("order_log").values({ order_id: o.id, branch_id: o.branch_id, at: new Date(), user_id: who.id, who: who.name, what: note.what, status: values.status ?? null, text: note.text ?? "" }).execute();
}

/** Says yes: to an order with the time that it needs, to a call without. */
export const acceptOrder = (me: string, a: z.output<typeof orderAccept>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.status === "new"), taken = { taken_at: new Date(), taken_by: who.id, taken_name: who.name };
    if (o.kind !== "order") return change(tx, who, o, { ...taken, status: "preparing" }, { what: "status" });
    if (!a.minutes) throw new Refused("error.numbers");
    const { workflow } = await readOrderRules(tx, a.branch);
    await change(tx, who, o, { ...taken, status: workflow === "simple" ? "preparing" : "accepted", prep: a.minutes, due_at: new Date(Date.now() + a.minutes * MIN) }, { what: "status", text: `${a.minutes} min` });
  });

/** The next step, only from the step that the screen showed. */
export const stepOrder = (me: string, a: z.output<typeof orderStep>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.status === a.status), next = nextStep(o, (await readOrderRules(tx, a.branch)).workflow);
    if (!next) throw new Refused("board.changed");
    await change(tx, who, o, { status: next, ...(next === "completed" ? { closed_at: new Date() } : {}) }, { what: "status" });
  });

export const MORE = 5;
export const moreTime = (me: string, a: z.output<typeof orderRef>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.kind === "order" && (x.status === "accepted" || x.status === "preparing") && x.due_at !== null);
    await change(tx, who, o, { prep: Math.min(600, (o.prep ?? 0) + MORE), due_at: new Date(o.due_at!.getTime() + MORE * MIN) }, { what: "time", text: `+${MORE} min` });
  });

/** Says no. Dishes that ran out can leave the menu at once. */
export const rejectOrder = (me: string, a: z.output<typeof orderReject>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, canReject);
    if (o.kind !== "order" && a.reason !== "other") throw new Refused("error.reason");
    let text = a.reason === "other" ? a.reason_text : "";
    if (a.reason === "missing") {
      const items = await tx.selectFrom("order_items").select(["dish_id", "name_bs"]).where("order_id", "=", o.id).where("dish_id", "in", a.missing).orderBy("position").execute();
      if (!items.length) throw new Refused("error.missing");
      text = [...new Set(items.map((i) => i.name_bs))].join(", ").slice(0, 200);
      if (a.off) for (const id of new Set(items.map((i) => i.dish_id))) await sql`select private.set_dish_available(${id}, false)`.execute(tx);
    }
    await change(tx, who, o, { status: "rejected", reason: a.reason, reason_text: text, closed_at: new Date() }, { what: "status", text });
    if (o.kind === "order") await logForShop(tx, me, a.branch, "order_rejected", `K-${o.number}`);
  });

const DAY = 24 * 60 * MIN;
/** The clock or a person completed it, but that was not right. */
export const fixOrder = (me: string, a: z.output<typeof orderFix>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, (x) => x.kind === "order" && x.status === "completed");
    if (a.result === "issue") await change(tx, who, o, { issue: a.reason_text }, { what: "fixed", text: a.reason_text });
    else {
      if (Date.now() - o.created_at.getTime() > DAY) throw new Refused("board.tooOld");
      await change(tx, who, o, { status: "preparing", issue: "", closed_at: null, by_timer: false, due_at: new Date(Date.now() + MORE * MIN) }, { what: "fixed", text: a.reason_text });
    }
    await logForShop(tx, me, a.branch, "order_fixed", `K-${o.number}`);
  });

/** Only the staff sees it. */
export const addOrderNote = (me: string, a: z.output<typeof orderNote>) =>
  work(me, a.branch, async (tx, who) => {
    const o = await find(tx, a, () => true);
    await tx.insertInto("order_log").values({ order_id: o.id, branch_id: o.branch_id, at: new Date(), user_id: who.id, who: who.name, what: "note", text: a.text }).execute();
  });

/** A guest without a phone. The staff already knows about the order, so it is never "new". */
export const orderByStaff = (me: string, d: z.output<typeof staffOrder>) =>
  work(me, d.branch, async (tx, who) => {
    const old = await tx.selectFrom("orders").select("number").where("once", "=", d.once).where("branch_id", "=", d.branch).executeTakeFirst();
    if (old) return old.number; // sent already, only the answer got lost
    const shop = await tx.selectFrom("branches").select(["accepting", "paused", "prep_minutes"]).where("id", "=", d.branch).executeTakeFirstOrThrow();
    const service = await tx.selectFrom("branch_services").select("service").where("branch_id", "=", d.branch).where("service", "=", "tables").executeTakeFirst();
    if (!service || !shop.accepting || shop.paused.includes("tables")) throw new Refused("order.paused");
    const table = await tx.selectFrom("shop_tables").select(["id", "name", "area"]).where("branch_id", "=", d.branch).where("id", "=", d.table).where("removed", "=", false).executeTakeFirst();
    if (!table) throw new Refused("error.choose");
    const list = await checkedLines(tx, d.branch, d.lines, d.total), { workflow } = await readOrderRules(tx, d.branch);
    return insertOrder(tx, d.branch, { kind: "order", source: "staff", table, name: d.name, note: d.note, status: workflow === "simple" ? "preparing" : "accepted", prep: shop.prep_minutes, due_at: new Date(Date.now() + shop.prep_minutes * MIN), taken: who, once: d.once }, list);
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
export const setWorkflow = (me: string, a: z.output<typeof workflow>) =>
  asMember(me, async (tx) => {
    if (a.workflow === "simple" && (await readOrderRules(tx, a.branch)).screens.includes("kitchen")) throw new Refused("flow.kitchen");
    await saveOrderRules(tx, me, a.branch, { workflow: a.workflow });
  });
/** The screen of the kitchen needs all steps. */
export const saveScreens = (me: string, a: z.output<typeof screens>) => asMember(me, (tx) => saveOrderRules(tx, me, a.branch, { screens: a.screens, ...(a.screens.includes("kitchen") ? { workflow: "full" } : {}) }));
export const saveSound = (me: string, a: z.output<typeof sound>) => asMember(me, (tx) => saveOrderRules(tx, me, a.branch, { [`sound_${a.what}`]: a.sound }));
export const saveLate = (me: string, a: z.output<typeof lateLimit>) => asMember(me, (tx) => saveOrderRules(tx, me, a.branch, { late_minutes: a.late_order }));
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
    if (f.status) list = f.status === "live" ? list.where("o.status", "not in", ["completed", "rejected"]) : list.where("o.status", "=", f.status);
    if (q) list = list.where(sql<boolean>`(strpos(${words(sql`concat_ws(' ', 'K-' || o.number, o.name, 'sto ' || o.table_name, b.name)`)}, ${q}) > 0
      or exists (select 1 from order_items i where i.order_id = o.id and strpos(${words(sql`i.name_bs || ' ' || i.name_en`)}, ${q}) > 0))`);
    const sums = await list.select([sql<string>`count(*)`.as("n"), sql<string>`coalesce(sum(o.total) filter (where o.status = 'completed' and o.issue = ''), 0)`.as("value")]).executeTakeFirstOrThrow();
    const n = Number(sums.n), pages = Math.max(1, Math.ceil(n / PAGE)), page = Math.min(f.page, pages);
    const rows = await list.select(COLUMNS.map((k) => `o.${k}` as const)).select(["b.name as shop", "b.slug", "c.name as city"]).orderBy("o.created_at", "desc").orderBy("o.id").limit(PAGE).offset((page - 1) * PAGE).execute();
    const orders = await full(tx, rows);
    return { n, value: Number(sums.value), page, pages, orders: orders.map((o, i) => ({ ...o, branch: rows[i].branch_id, shop: rows[i].shop, slug: rows[i].slug, city: rows[i].city })) };
  });
export type FoundOrders = NonNullable<Awaited<ReturnType<typeof searchOrders>>>;

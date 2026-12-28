import "server-only";
import { randomUUID } from "node:crypto";
import { sql, type Transaction } from "kysely";
import type { z } from "zod";
import {
  DAYS_AHEAD, DEFAULT_RULES, endOf, fits, holds, isBlocked, occupied, phoneKey, problem, SEAT_EARLY, shownStatus, slots, STAFF_STEP, tablesFit,
  type approval, type bookingRef, type bookingRules, type BookShop, type blockedTime, type chosenTables, type pause, type phoneBlock, type refusal, type Rules, type staffBooking, type visit,
} from "@/core/bookings";
import type { DayBooking } from "@/core/floor";
import { dayPlus, localTime, MIN, moment, toMinutes } from "@/core/hours";
import type { TextKey } from "@/i18n/texts";
import { asMember } from "@/db";
import type { Database } from "@/db/types";
import { NotAllowed, Refused } from "./accounts";
import { tellBooking } from "./guest-mail";
import { logForShop } from "./menu";

export type Tx = Transaction<Database>;
export type Booking = DayBooking & { phoneKey: string; area: string; source: string; reason: string | null; createdAt: number };
type Log = (action: string, at: number) => Promise<void>;

/**
 * Everybody who changes the reservations of a shop waits here for the one before. So two guests can never get the same table,
 * and each of them sees what the other one has just taken. It ends by itself with the transaction.
 */
export const oneAtATime = (tx: Tx, branch: string) => sql`select pg_advisory_xact_lock(hashtextextended(${`bookings:${branch}`}, 0))`.execute(tx);

const COLUMNS = ["id", "at", "duration", "guests", "name", "phone", "phone_key", "note", "area", "status", "source", "reason", "seated_at", "completed_at", "created_at"] as const;

/** Reservations between two moments, the earliest first. */
export async function readBookings(tx: Tx, branch: string, from: number, to: number): Promise<Booking[]> {
  const rows = await tx.selectFrom("bookings").select(COLUMNS).where("branch_id", "=", branch).where("at", ">=", new Date(from)).where("at", "<", new Date(to)).orderBy("at").orderBy("created_at").execute();
  const chosen = rows.length ? await tx.selectFrom("booking_tables").select(["booking_id", "table_id"]).where("booking_id", "in", rows.map((r) => r.id)).orderBy("position").execute() : [];
  const tables = Map.groupBy(chosen, (c) => c.booking_id);
  return rows.map((r) => ({
    id: r.id, at: r.at.getTime(), duration: r.duration, guests: r.guests, name: r.name, phone: r.phone, phoneKey: r.phone_key, note: r.note, area: r.area, status: r.status as Booking["status"], source: r.source, reason: r.reason,
    seatedAt: r.seated_at?.getTime() ?? null, completedAt: r.completed_at?.getTime() ?? null, createdAt: r.created_at.getTime(), tableIds: (tables.get(r.id) ?? []).map((c) => c.table_id),
  }));
}

export const readRules = async (tx: Tx, branch: string): Promise<Rules> =>
  (await tx.selectFrom("booking_rules").select(["auto", "seats", "hold_minutes", "max_guests", "lead_minutes", "soon_minutes", "grid_size"]).where("branch_id", "=", branch).executeTakeFirst()) ?? DEFAULT_RULES;

/** Everything that the rules in src/core/bookings.ts need. `day` is a day outside the next 30 that also counts. */
export async function loadShop(tx: Tx, branch: string, now: number, day?: string) {
  const today = localTime(new Date(now)).day, wanted = [...new Set([...Array.from({ length: DAYS_AHEAD }, (_, i) => dayPlus(today, i)), ...(day ? [day] : [])])];
  const first = day && day < today ? day : today, last = day && day > dayPlus(today, DAYS_AHEAD) ? day : dayPlus(today, DAYS_AHEAD);
  const { paused } = await tx.selectFrom("branches").select("paused").where("id", "=", branch).executeTakeFirstOrThrow();
  const service = await tx.selectFrom("branch_services").select("service").where("branch_id", "=", branch).where("service", "=", "reservations").executeTakeFirst();
  const rules = await readRules(tx, branch);
  const tables = await tx.selectFrom("shop_tables").select(["id", "name", "seats", "area", "reservable"]).where("branch_id", "=", branch).where("removed", "=", false).orderBy("position").execute();
  const blocks = (await tx.selectFrom("booking_blocks").select(["id", "starts_at", "ends_at"]).where("branch_id", "=", branch).where("ends_at", ">", new Date(moment(dayPlus(first, -1), 0))).orderBy("starts_at").execute())
    .map((b) => ({ id: b.id, start: b.starts_at.getTime(), end: b.ends_at.getTime() }));
  const hours = await tx.selectFrom("opening_hours").select(["weekday", sql<string>`to_char(opens, 'HH24:MI')`.as("opens"), sql<string>`to_char(closes, 'HH24:MI')`.as("closes")]).where("branch_id", "=", branch).execute();
  const closed = (await tx.selectFrom("closed_days").select(sql<string>`day::text`.as("day")).where("branch_id", "=", branch).execute()).map((c) => c.day);
  const bookings = await readBookings(tx, branch, moment(dayPlus(first, -1), 0), moment(dayPlus(last, 2), 0));
  const hoursOn = (d: string) => (closed.includes(d) ? undefined : hours.find((h) => h.weekday === new Date(`${d}T00:00Z`).getUTCDay()));
  const shop: BookShop = {
    on: Boolean(service) && !paused.includes("reservations"), rules, tables, blocks: blocks.map(({ start, end }) => ({ start, end })),
    busy: bookings.filter((b) => holds(b, now)).map((b) => ({ id: b.id, ...occupied(b, now), guests: b.guests, tableIds: b.tableIds })),
    // A shop that closes after midnight takes reservations until midnight, as in the prototype.
    days: wanted.flatMap((d) => {
      const h = hoursOn(d);
      return h ? [{ day: d, opens: moment(d, toMinutes(h.opens)), closes: moment(d, h.closes > h.opens ? toMinutes(h.closes) : 1440) }] : [];
    }),
  };
  return { now, today, shop, bookings, blocks, hoursOn, service: Boolean(service) };
}
export type Loaded = Awaited<ReturnType<typeof loadShop>>;

const dayOf = (at: number) => localTime(new Date(at)).day;

/** One phone number has at most one reservation in a shop on one day. */
export const hasAlready = (l: Loaded, phone: string, day: string, skip?: string) =>
  phone !== "" && l.bookings.some((b) => b.id !== skip && b.phoneKey === phone && holds(b, l.now) && dayOf(b.at) === day);

export async function setTables(tx: Tx, branch: string, id: string, tables: string[], isNew = false) {
  if (!isNew) await tx.deleteFrom("booking_tables").where("booking_id", "=", id).execute();
  if (tables.length) await tx.insertInto("booking_tables").values(tables.map((table_id, position) => ({ booking_id: id, branch_id: branch, table_id, position }))).execute();
}

// ---------- By the staff ----------
/** For the activity: when the reservation is, never who comes. */
const about = (at: number) => {
  const { day, time } = localTime(new Date(at));
  return `${Number(day.slice(8))}.${Number(day.slice(5, 7))}. ${time}`;
};

const mayHost = async (tx: Tx, branch: string) => (await sql<{ ok: boolean }>`select private.hosts_branch(${branch}) as ok`.execute(tx)).rows[0]?.ok ?? false;

/** One change by the staff, one after another, with the newest state of the shop. */
export const hostWork = <T>(me: string, branch: string, work: (tx: Tx, l: Loaded, log: Log) => Promise<T>, day?: string) =>
  asMember(me, async (tx) => {
    if (!(await mayHost(tx, branch))) throw new NotAllowed();
    await oneAtATime(tx, branch);
    return work(tx, await loadShop(tx, branch, Date.now(), day), async (action, at) => { await logForShop(tx, me, branch, action, about(at)); });
  });

/** The reservation, if it is still in one of these states. */
export function find(l: Loaded, id: string, states: string[]): Booking {
  const b = l.bookings.find((x) => x.id === id);
  if (!b || !states.includes(shownStatus(b, l.now))) throw new Refused("book.changed");
  return b;
}
const refuse = (key: TextKey | null) => { if (key) throw new Refused(key); };

type Change = { at?: number; duration?: number; guests?: number; name?: string; phone?: string; note?: string; status?: Booking["status"]; reason?: string; closed_by?: string; seated_at?: Date; completed_at?: Date; answered_at?: Date };
async function change(tx: Tx, id: string, { at, phone, ...v }: Change) {
  const done = await tx.updateTable("bookings").set({ ...v, ...(at === undefined ? {} : { at: new Date(at) }), ...(phone === undefined ? {} : { phone, phone_key: phoneKey(phone) }) }).where("id", "=", id).executeTakeFirst();
  if (!done.numUpdatedRows) throw new NotAllowed();
  if (v.status) await tellBooking(id, v.status);
}

type New = { at: number; duration: number; guests: number; name: string; phone: string; note: string };
async function add(tx: Tx, l: Loaded, branch: string, { at, ...v }: New, tables: string[], seated?: number) {
  const id = randomUUID();
  await tx.insertInto("bookings").values({
    id, branch_id: branch, at: new Date(at), duration: v.duration, guests: v.guests, name: v.name, phone: v.phone, note: v.note, phone_key: phoneKey(v.phone),
    status: seated ? "seated" : "confirmed", source: "staff", seated_at: seated ? new Date(seated) : null, answered_at: new Date(l.now),
  }).execute();
  await setTables(tx, branch, id, tables, true);
}

/** A guest who calls. */
export const addByStaff = (me: string, d: z.output<typeof staffBooking>) =>
  hostWork(me, d.branch, async (tx, l, log) => {
    const day = dayOf(d.at), a = { at: d.at, guests: d.guests, duration: l.shop.rules.hold_minutes };
    if (!l.service) throw new Refused("book.off");
    refuse(problem(l.shop, { day, ...a }, { now: l.now, staff: true }));
    if (hasAlready(l, phoneKey(d.phone), day)) throw new Refused("book.already");
    if (!tablesFit(l.shop, a, d.tables)) throw new Refused("book.fitTables");
    await add(tx, l, d.branch, { ...a, name: d.name, phone: d.phone, note: d.note }, d.tables);
    await log("booking_added", d.at);
  });

/** Chooses the tables, and with `confirm` also says yes to the guest. */
export const chooseTables = (me: string, d: z.output<typeof chosenTables>) =>
  hostWork(me, d.branch, async (tx, l, log) => {
    const b = find(l, d.id, d.confirm ? ["pending"] : ["pending", "confirmed", "seated"]);
    const from = b.status === "seated" ? l.now : b.at, a = { at: from, guests: b.guests, duration: Math.max(1, Math.ceil((endOf(b) - from) / MIN)), skip: b.id };
    if (!tablesFit(l.shop, a, d.tables)) throw new Refused("book.fitTables");
    if (d.confirm && !slots(l.shop, dayOf(b.at), b.guests, { now: l.now, staff: true, skip: b.id, duration: b.duration, keep: b.at }).some((s) => s.at === b.at && s.free)) throw new Refused("book.conflict");
    await setTables(tx, d.branch, b.id, d.tables);
    if (!d.confirm) return;
    await change(tx, b.id, { status: "confirmed", answered_at: new Date(l.now) });
    await log("booking_confirmed", b.at);
  });

export const refuseBooking = (me: string, d: z.output<typeof refusal>) =>
  hostWork(me, d.branch, async (tx, l, log) => {
    const b = find(l, d.id, ["pending", "confirmed"]), status = b.status === "pending" ? "declined" : "cancelled";
    await change(tx, b.id, { status, reason: d.reason, closed_by: "shop", answered_at: new Date(l.now) });
    await log(`booking_${status}`, b.at);
  });

/** Guests came, left or did not come. */
export async function changeVisit(tx: Tx, l: Loaded, log: Log, id: string, step: z.output<typeof visit>["step"]) {
  const b = l.bookings.find((x) => x.id === id), shown = b && shownStatus(b, l.now), now = l.now;
  if (b && step === "finish" && shown === "seated") return change(tx, id, { status: "done", completed_at: new Date(now) });
  if (b && step === "noshow" && b.status === "confirmed" && b.at <= now) {
    await change(tx, id, { status: "noshow", answered_at: new Date(now) });
    return log("booking_noshow", b.at);
  }
  if (b && step === "seat" && shown === "confirmed" && dayOf(b.at) === l.today && b.at - now <= SEAT_EARLY * MIN) {
    const at = Math.min(b.at, now), a = { at, guests: b.guests, duration: Math.max(1, Math.ceil((endOf(b) - at) / MIN)), skip: id };
    if (!tablesFit(l.shop, a, b.tableIds) || !fits(l.shop, a) || isBlocked(l.shop, at, endOf(b))) throw new Refused("book.conflict");
    return change(tx, id, { status: "seated", seated_at: new Date(now) });
  }
  throw new Refused("book.changed");
}
export const visitStep = (me: string, d: z.output<typeof visit>) => hostWork(me, d.branch, (tx, l, log) => changeVisit(tx, l, log, d.id, d.step));

// ---------- The same, from the floor plan and the calendar ----------
type Edit = { day: string; start: number; duration: number; guests: number; name: string; phone: string; note: string; tableIds: string[]; confirm: boolean };
export async function saveOnPlan(tx: Tx, l: Loaded, log: Log, branch: string, e: Edit, old?: Booking) {
  const at = moment(e.day, e.start);
  if (!l.service && !old) throw new Refused("book.off");
  if (e.name.length < 2) throw new Refused("error.name");
  if (e.phone && !/^\+?[0-9][0-9 /-]{5,18}$/.test(e.phone)) throw new Refused("error.phone");
  if (old?.at !== at && (e.day < l.today || e.day >= dayPlus(l.today, DAYS_AHEAD))) throw new Refused("book.conflict");
  const a = { at, guests: e.guests, duration: e.duration, skip: old?.id };
  refuse(problem(l.shop, { day: e.day, at, guests: e.guests, already: old?.guests }, { now: l.now, staff: true, skip: old?.id, duration: e.duration, keep: old?.at }));
  if (hasAlready(l, phoneKey(e.phone), e.day, old?.id)) throw new Refused("book.already");
  if (!tablesFit(l.shop, a, e.tableIds)) throw new Refused("book.fitTables");
  const values = { at, duration: e.duration, guests: e.guests, name: e.name, phone: e.phone, note: e.note };
  if (!old) {
    await add(tx, l, branch, values, e.tableIds);
    return log("booking_added", at);
  }
  const confirm = old.status === "pending" && e.confirm;
  await change(tx, old.id, { ...values, ...(confirm ? { status: "confirmed" as const, answered_at: new Date(l.now) } : {}) });
  await setTables(tx, branch, old.id, e.tableIds);
  await log(confirm ? "booking_confirmed" : "booking_moved", at);
}

/** Guests go to another table. Those who already sit need it only for the rest of the visit. */
export async function moveToTable(tx: Tx, l: Loaded, branch: string, b: Booking, tables: string[]) {
  const at = b.status === "seated" ? l.now : b.at;
  if (tables.length !== b.tableIds.length || !tablesFit(l.shop, { at, guests: b.guests, duration: Math.max(1, Math.ceil((endOf(b) - at) / MIN)), skip: b.id }, tables)) throw new Refused("book.fitTables");
  await setTables(tx, branch, b.id, tables);
}

/** Guests without a reservation sit down now, until the next reservation of that table at the latest. */
export async function walkIn(tx: Tx, l: Loaded, branch: string, table: string, guests: number, name: string) {
  const at = Math.floor(l.now / MIN) * MIN, open = l.shop.days.find((d) => d.day === l.today), t = l.shop.tables.find((x) => x.id === table);
  if (!l.service || !open || !t || guests > t.seats || at < open.opens) throw new Refused("book.conflict");
  const next = l.shop.busy.filter((b) => b.start > at && b.tableIds.includes(table)).map((b) => b.start), blocks = l.shop.blocks.filter((b) => b.end > at).map((b) => b.start);
  const duration = Math.floor((Math.min(at + l.shop.rules.hold_minutes * MIN, open.closes, ...next, ...blocks) - at) / MIN), a = { at, guests, duration };
  if (duration < STAFF_STEP * 2 || !tablesFit(l.shop, a, [table]) || !fits(l.shop, a)) throw new Refused("book.conflict");
  await add(tx, l, branch, { ...a, name, phone: "", note: "" }, [table], at);
}
export async function cancelOnPlan(tx: Tx, l: Loaded, log: Log, id: string) {
  const b = find(l, id, ["pending", "confirmed"]), status = b.status === "pending" ? "declined" : "cancelled";
  await change(tx, id, { status, closed_by: "shop", answered_at: new Date(l.now) });
  await log(`booking_${status}`, b.at);
}

// ---------- Rules, blocked times and numbers: only the owner or manager ----------
export const saveRules = (me: string, { branch, ...rules }: z.output<typeof bookingRules>) =>
  asMember(me, async (tx) => {
    await tx.insertInto("booking_rules").values({ branch_id: branch, ...rules }).onConflict((c) => c.column("branch_id").doUpdateSet(rules)).execute();
    await logForShop(tx, me, branch, "booking_rules", "");
  });
/** Only the choice between "I confirm" and "automatically". */
export const saveApproval = (me: string, { branch, auto }: z.output<typeof approval>) =>
  asMember(me, async (tx) => {
    await tx.insertInto("booking_rules").values({ branch_id: branch, auto }).onConflict((c) => c.column("branch_id").doUpdateSet({ auto })).execute();
    await logForShop(tx, me, branch, "booking_rules", "");
  });
export const blockTime = (me: string, d: z.output<typeof blockedTime>) =>
  hostWork(me, d.branch, async (tx, l, log) => {
    const at = (x: string) => moment(x.slice(0, 10), toMinutes(x.slice(11, 16))), start = at(d.from), end = at(d.until);
    if (!(start < end && end > l.now)) throw new Refused("book.badBlock");
    const later = await readBookings(tx, d.branch, start - 1440 * MIN, end); // also beyond the next 30 days
    if (later.some((b) => holds(b, l.now) && occupied(b, l.now).start < end && occupied(b, l.now).end > start)) throw new Refused("book.blockBusy");
    await tx.insertInto("booking_blocks").values({ branch_id: d.branch, starts_at: new Date(start), ends_at: new Date(end) }).execute();
    await log("booking_block", start);
  });
export const freeTime = (me: string, d: z.output<typeof bookingRef>) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("booking_blocks").where("branch_id", "=", d.branch).where("id", "=", d.id).returning("starts_at").executeTakeFirst();
    if (!done) throw new NotAllowed();
    await logForShop(tx, me, d.branch, "booking_unblock", about(done.starts_at.getTime()));
  });
/** Stops one service for now, or starts it again. */
export const pauseService = (me: string, d: z.output<typeof pause>) =>
  asMember(me, async (tx) => {
    const without = sql<string[]>`array_remove(paused, ${d.service}::text)`;
    const done = await tx.updateTable("branches").set({ paused: d.on ? without : sql<string[]>`array_append(${without}, ${d.service}::text)` }).where("id", "=", d.branch).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await logForShop(tx, me, d.branch, d.on ? "service_resumed" : "service_paused", "");
  });

export const blockPhone = (me: string, d: z.output<typeof phoneBlock>) =>
  asMember(me, async (tx) => {
    await tx.insertInto("phone_blocks").values({ branch_id: d.branch, phone_key: phoneKey(d.phone), name: d.name, note: d.blockNote, reported_at: d.report ? new Date() : null, user_id: me }).execute();
    await logForShop(tx, me, d.branch, "phone_blocked", "");
  });
export const reportPhone = (me: string, d: z.output<typeof bookingRef>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("phone_blocks").set({ reported_at: new Date() }).where("branch_id", "=", d.branch).where("id", "=", d.id).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
  });
export const unblockPhone = (me: string, d: z.output<typeof bookingRef>) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("phone_blocks").where("branch_id", "=", d.branch).where("id", "=", d.id).executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
    await logForShop(tx, me, d.branch, "phone_unblocked", "");
  });

// ---------- What the page shows ----------
export const readReservations = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    const now = Date.now(), l = await loadShop(tx, branch, now);
    const old = await readBookings(tx, branch, moment(dayPlus(l.today, -60), 0), moment(dayPlus(l.today, -1), 0));
    const missed = await tx.selectFrom("bookings").select(["phone_key", (e) => e.fn.countAll<string>().as("n")]).where("branch_id", "=", branch).where("status", "=", "noshow").where("phone_key", "<>", "").groupBy("phone_key").execute();
    return {
      now, today: l.today, shop: l.shop, service: l.service, blocks: l.blocks.filter((b) => b.end > now), hosts: await mayHost(tx, branch),
      bookings: [...old, ...l.bookings].map((b) => ({ ...b, shown: shownStatus(b, now), day: dayOf(b.at), end: endOf(b), missed: Number(missed.find((m) => m.phone_key === b.phoneKey)?.n ?? 0) })),
      phones: await tx.selectFrom("phone_blocks").select(["id", "phone_key", "name", "note", "reported_at"]).where("branch_id", "=", branch).orderBy("at", "desc").execute(), // empty for waiters
    };
  });
export type Reservations = Awaited<ReturnType<typeof readReservations>>;
export type ListedBooking = Reservations["bookings"][number];

/** For the menu on the left and the dashboard. Kitchen and drivers get nothing, because PostgreSQL shows them no reservations. */
export const bookingsAhead = (me: string, only?: string[]) =>
  asMember(me, async (tx) => {
    const rows = await tx.selectFrom("bookings").select(["branch_id", "status", "at", "guests"]).where("status", "in", ["pending", "confirmed"]).where("at", ">", sql<Date>`now()`).$if(Boolean(only), (q) => q.where("branch_id", "in", only!)).execute();
    const today = dayOf(Date.now());
    return rows.map((r) => ({ branch: r.branch_id, waiting: r.status === "pending", today: dayOf(r.at.getTime()) === today, guests: r.guests }));
  });

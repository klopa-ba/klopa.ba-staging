import { z } from "zod";
import { MIN } from "./hours";

/* The rules of reservations, the same as in the prototype (js/core/modules.js). No database and no page here: the form of the guest and the server use the same rules.
   Every moment is a number of milliseconds, so it does not depend on the clock of the phone. */

export const DAYS_AHEAD = 30, GUEST_STEP = 30, STAFF_STEP = 15, STAFF_MOST = 60, SEAT_EARLY = 60;
/** Guests who were marked as seated and never finished: after 12 hours the visit is over. */
const FORGOTTEN = 12 * 60 * MIN;
export const REASONS = ["full", "closed", "other"] as const;
export type Reason = (typeof REASONS)[number];
export const HOLDS = [60, 90, 120, 150, 180, 240] as const, LEADS = [30, 60, 120, 240, 1440] as const, SOONS = [0, 15, 30, 45, 60, 90, 120] as const, GRIDS = [5, 10, 20, 25] as const;

export type Rules = { auto: boolean; seats: number; hold_minutes: number; max_guests: number; lead_minutes: number; soon_minutes: number; grid_size: number };
export const DEFAULT_RULES: Rules = { auto: false, seats: 20, hold_minutes: 120, max_guests: 8, lead_minutes: 60, soon_minutes: 60, grid_size: 10 };
export type Table = { id: string; name: string; seats: number; area: string; reservable: boolean };
export type Saved = "pending" | "confirmed" | "seated" | "done" | "declined" | "cancelled" | "noshow";
export type Shown = Saved | "expired";
export type Times = { status: Saved; at: number; duration: number; seatedAt: number | null; completedAt: number | null };
export type Busy = { /** Missing for guests, who only learn that a table is taken. */ id?: string; start: number; end: number; guests: number; tableIds: string[] };
export type OpenDay = { day: string; opens: number; closes: number };
/** Everything that decides whether a time is free. */
export type BookShop = { on: boolean; rules: Rules; tables: Table[]; blocks: { start: number; end: number }[]; busy: Busy[]; days: OpenDay[] };

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

// ---------- One reservation ----------
export const endOf = (b: Times) => b.completedAt ?? b.at + b.duration * MIN;
const forgotten = (b: Times, now: number) => b.status === "seated" && endOf(b) + FORGOTTEN <= now;
/** The status to show. A reservation that nobody touched is simply over. */
export function shownStatus(b: Times, now: number): Shown {
  if (b.status === "pending" && b.at < now) return "expired";
  return (b.status === "confirmed" && endOf(b) <= now) || forgotten(b, now) ? "done" : b.status;
}
export const isAhead = (b: Times, now: number) => ["pending", "confirmed"].includes(shownStatus(b, now));
/** Takes up a table: waiting for an answer, confirmed or already here. */
export const holds = (b: Times, now: number) => isAhead(b, now) || shownStatus(b, now) === "seated";
/** From when until when the table is taken. Guests who stay longer keep it until staff free it. */
export const occupied = (b: Times, now: number) => ({ start: Math.min(b.at, b.seatedAt ?? b.at), end: Math.max(endOf(b), b.status === "seated" && !forgotten(b, now) ? now + MIN : 0) });

// ---------- Free times and tables ----------
type Ask = { at: number; guests: number; duration: number; /** The reservation that is being changed. */ skip?: string };
const around = (s: BookShop, a: Omit<Ask, "guests">) => s.busy.filter((b) => (!a.skip || b.id !== a.skip) && b.start < a.at + a.duration * MIN && b.end > a.at);

/** Is there room for these guests under the rule "most guests at the same time"? */
export function fits(s: BookShop, a: Ask): boolean {
  const others = around(s, a);
  // The number rises only when somebody comes, so it is enough to look at these moments.
  return [a.at, ...others.map((b) => b.start).filter((t) => t > a.at)].every((t) => a.guests + sum(others.filter((b) => b.start <= t && t < b.end).map((b) => b.guests)) <= s.rules.seats);
}
export function freeTables(s: BookShop, a: Omit<Ask, "guests">): Table[] {
  const used = new Set(around(s, a).flatMap((b) => b.tableIds));
  return s.tables.filter((t) => t.reservable && !used.has(t.id));
}
/** The smallest free table that is big enough. */
export const pickTable = (s: BookShop, a: Ask): string | null =>
  freeTables(s, a).filter((t) => t.seats >= a.guests).sort((x, y) => x.seats - y.seats)[0]?.id ?? null;
/** One table, or for a large group several of the biggest ones. */
export function suggestTables(s: BookShop, a: Ask): string[] {
  const one = pickTable(s, a);
  if (one) return [one];
  const ids: string[] = [];
  let seats = 0;
  for (const t of freeTables(s, a).sort((x, y) => y.seats - x.seats)) {
    ids.push(t.id);
    seats += t.seats;
    if (seats >= a.guests) return ids;
  }
  return [];
}
export function tablesFit(s: BookShop, a: Ask, ids: string[]): boolean {
  const chosen = freeTables(s, a).filter((t) => ids.includes(t.id));
  return ids.length > 0 && chosen.length === ids.length && sum(chosen.map((t) => t.seats)) >= a.guests;
}
export const isBlocked = (s: BookShop, start: number, end: number) => s.blocks.some((b) => start < b.end && end > b.start);

type How = { now: number; staff?: boolean; skip?: string; duration?: number; /** Keep this time, although it has passed. */ keep?: number };
/** Starting times of a day that leave enough time for the whole visit. */
export function slots(s: BookShop, day: string, guests: number, { now, staff, skip, duration = s.rules.hold_minutes, keep }: How) {
  const open = s.days.find((d) => d.day === day), step = (staff ? STAFF_STEP : GUEST_STEP) * MIN, first = now + (staff ? 0 : s.rules.lead_minutes) * MIN;
  const out: { at: number; free: boolean }[] = [];
  if (!open) return out;
  for (let at = Math.ceil(open.opens / step) * step; at <= open.closes - duration * MIN; at += step) {
    if (at < first && at !== keep) continue;
    const a = { at, guests, duration, skip };
    out.push({ at, free: fits(s, a) && sum(freeTables(s, a).map((t) => t.seats)) >= guests && !isBlocked(s, at, at + duration * MIN) });
  }
  return out;
}
/** Days on which at least one time is left. */
export const freeDays = (s: BookShop, how: How) => s.days.filter((d) => slots(s, d.day, 1, how).some((x) => x.free)).map((d) => d.day);
/** Most guests in one reservation. */
export const mostGuests = (s: BookShop, staff = false, already = 0) =>
  Math.min(staff ? STAFF_MOST : Math.max(s.rules.max_guests, already), s.rules.seats, sum(s.tables.map((t) => t.seats)));
/** Why this reservation is not possible, as the key of a text, or null. */
export function problem(s: BookShop, a: { day: string; at: number; guests: number; already?: number }, how: How) {
  if (!s.on && !how.staff) return "book.off" as const;
  if (!Number.isInteger(a.guests) || a.guests < 1 || a.guests > mostGuests(s, how.staff, a.already)) return "book.badGuests" as const;
  return slots(s, a.day, a.guests, how).some((x) => x.at === a.at && x.free) ? null : ("book.taken" as const);
}

// ---------- Phone numbers ----------
/** The same number is always written in the same way: 061 234 567, +387 61 234 567 and 0038761234567 are one guest. */
export function phoneKey(phone: string): string {
  const digits = phone.replace(/\D/g, ""), abroad = phone.trim().startsWith("+") ? digits : digits.startsWith("00") ? digits.slice(2) : null;
  if (abroad === null) return digits;
  return abroad.startsWith("387") ? `0${abroad.slice(3).replace(/^0/, "")}` : `00${abroad}`;
}

/** Is this number, or a part of it, in the text that somebody searches for? */
export function hasNumber(phone: string, text: string): boolean {
  const digits = text.replace(/\D/g, "");
  return digits !== "" && (phoneKey(phone).includes(phoneKey(text)) || phone.replace(/\D/g, "").includes(digits));
}

// ---------- What the forms send ----------
export const PHONE = /^\+?[0-9][0-9 /-]{5,18}$/;
export const email = z.string().trim().toLowerCase().max(120).regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/).refine((x) => !x.endsWith(".invalid")); // ".invalid" belongs to the accounts of shops
const phone = z.string().trim().regex(PHONE), number = (list: readonly number[]) => z.coerce.number().refine((x) => list.includes(x));
const contact = { name: z.string().trim().min(2).max(60), note: z.string().trim().max(120).default("") };
const when = { at: z.coerce.number().int().positive().max(8e12), guests: z.coerce.number().int().min(1).max(STAFF_MOST) };
const tables = z.array(z.string().min(1).max(80)).max(20).transform((x) => [...new Set(x)]);

export const guestBooking = z.object({ slug: z.string().max(80), id: z.uuid().optional(), ...when, ...contact, phone, email: z.union([z.string().trim().length(0), email]).default(""), area: z.string().max(80).default(""), tables, website: z.string().optional() });
export const staffBooking = z.object({ branch: z.uuid(), ...when, ...contact, phone, tables });
export const bookingRef = z.object({ branch: z.uuid(), id: z.uuid() });
export const chosenTables = bookingRef.extend({ tables, confirm: z.string().optional().transform(Boolean) });
export const refusal = bookingRef.extend({ reason: z.enum(REASONS) });
export const visit = bookingRef.extend({ step: z.enum(["seat", "finish", "noshow"]) });
export const approval = z.object({ branch: z.uuid(), auto: z.enum(["true", "false"]).transform((x) => x === "true") });
export const bookingRules = approval.extend({
  seats: z.coerce.number().int().min(1).max(500), max_guests: z.coerce.number().int().min(1).max(50), hold_minutes: number(HOLDS), lead_minutes: number(LEADS),
}).refine((r) => r.max_guests <= r.seats, { path: ["seats"] });
const localMoment = z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d/);
export const blockedTime = z.object({ branch: z.uuid(), from: localMoment, until: localMoment });
export const pause = z.object({ branch: z.uuid(), service: z.enum(["reservations", "tables", "pickup", "delivery"]), on: z.enum(["true", "false"]).transform((x) => x === "true") });
export const phoneBlock = z.object({ branch: z.uuid(), phone, name: z.string().trim().max(60).default(""), blockNote: z.string().trim().max(160).default(""), report: z.string().optional().transform(Boolean) });

import { z } from "zod";
import { parseMoney } from "./menu";
import { PHONE, phoneKey } from "./bookings";
import { codeName } from "./codes";
import { pin } from "./delivery-input";
import { AD_KINDS } from "./marketing";
import { FAULTS, ISSUES, UNPAID_WHY } from "./pickup";
import { CHANNELS, DAYS, LOST, MOST, REASONS, SCREENS, SOUND_NAMES, STATUS_IDS } from "./orders";

/* What the server accepts for orders, their rules and tables. Kept apart from orders.ts, so the pages of guests stay small. */

const line = (most: number) => z.object({
  dish: z.uuid(), qty: z.number().int().min(1).max(most), choices: z.record(z.uuid(), z.array(z.uuid()).max(30)).default({}), without: z.array(z.uuid()).max(30).default([]), note: z.string().trim().max(140).default(""),
});
/** The lines come as text, because a form can only send text. */
export const cart = (most: number) => z.string().max(100_000).transform((x, ctx) => {
  try { return JSON.parse(x) as unknown; } catch { ctx.addIssue({ code: "custom", message: "cart" }); return z.NEVER; }
}).pipe(z.array(line(most)).min(1).max(MOST.lines));

const number = (min: number, max: number) => z.string().regex(/^\d{1,4}$/).transform(Number).pipe(z.number().min(min).max(max));
const yes = z.enum(["true", "false"]).transform((x) => x === "true"), money = z.string().regex(/^\d{1,8}$/).transform(Number), text = (max: number) => z.string().trim().max(max);
/** A promo code and the discount that the page showed. Empty: none. */
const promo = { code: z.string().max(40).default("").transform(codeName), cut: money.default(0) };
export const guestOrder = z.object({ slug: z.string().max(60), once: z.uuid(), lines: cart(MOST.guest), note: text(300).default(""), total: money, ...promo });
/** What a person types as an amount of cash, in feninga. */
const typed = (digits: number) => z.string().trim().max(12).transform((x, ctx) => { const n = parseMoney(x, digits); if (n === null) { ctx.addIssue({ code: "custom", message: "money" }); return z.NEVER; } return n; });
/** For pickup or delivery. `total` is the food and `fee` the delivery, as the page showed them. An empty `change`: no change is needed. */
export const onlineOrder = guestOrder.extend({ /** The paid place that brought the customer to this shop. */ via: z.union([z.enum(AD_KINDS), z.literal("")]).default("").transform((x) => x || null), /** The customer ticked the loyalty reward, and what the page said it is worth. */ reward: yes.default(false), rewardCut: money.default(0), type: z.enum(["pickup", "delivery"]).default("pickup"), address: z.union([z.uuid(), z.literal("")]).default(""), fee: money.default(0), note: text(200).default(""), at: z.string().regex(/^\d{0,13}$/).default("").transform((x) => (x ? Number(x) : null)), change: z.union([z.literal("").transform(() => null), typed(3)]).default(null) })
  .refine((o) => o.type === "pickup" || o.address !== "", { path: ["pickAddress"] });
export const myOrder = z.object({ id: z.uuid() });
export const guestCall = z.object({ slug: z.string().max(60), kind: z.enum(["waiter", "bill"]) });
export const staffOrder = z.object({ branch: z.uuid(), once: z.uuid(), lines: cart(MOST.staff), type: z.enum(CHANNELS).default("tables"), table: text(80).default(""), name: text(60).default(""), phone: text(20).default(""), note: text(200).default(""), total: money, ...promo,
  street: text(100).default(""), addressNote: text(160).default(""), fee: money.default(0), pin: z.union([z.literal("").transform(() => null), pin]).default(null) })
  .refine((o) => o.type !== "tables" || o.table !== "", { path: ["table"] }).refine((o) => o.type === "tables" || o.name.length >= 2, { path: ["name"] }).refine((o) => o.type === "tables" || (PHONE.test(o.phone) && phoneKey(o.phone).length >= 6), { path: ["phone"] })
  .refine((o) => o.type !== "delivery" || o.pin !== null, { path: ["pin"] }).refine((o) => o.type !== "delivery" || o.street.length >= 4, { path: ["address"] });

const one = z.object({ branch: z.uuid(), id: z.uuid() });
export const orderRef = one;
/** `status` is what the screen showed. An older screen cannot skip a step. */
export const orderAccept = one.extend({ minutes: number(1, 120).optional() });
export const orderStep = one.extend({ status: z.enum(STATUS_IDS) });
export const orderReject = one.extend({ reason: z.enum(REASONS), reason_text: text(200).default(""), missing: z.array(z.uuid()), off: z.string().optional().transform(Boolean) })
  .refine((r) => r.reason !== "other" || r.reason_text.length >= 3, { path: ["reason_text"] }).refine((r) => r.reason !== "missing" || r.missing.length > 0, { path: ["missing"] });
/** An accepted order that failed. `reason` says also whose side it was. */
export const orderFail = one.extend({ reason: z.enum(FAULTS), reason_text: text(200).default(""), missing: z.array(z.uuid()), off: z.string().optional().transform(Boolean) })
  .refine((r) => r.reason !== "other" || r.reason_text.length >= 3, { path: ["reason_text"] }).refine((r) => r.reason !== "missing" || r.missing.length > 0, { path: ["missing"] });
export const orderFix = one.extend({ result: z.enum(["progress", "issue"]), reason_text: text(200).pipe(z.string().min(3)) });
/** For orders that are picked up: back to work, or the customer did not get it. */
export const outcomeFix = one.extend({ result: z.enum(["preparing", "noshow"]), issue_type: z.enum(ISSUES), reason_text: text(200).pipe(z.string().min(3)) });
export const unpaid = one.extend({ why: z.enum(UNPAID_WHY), reason_text: text(150).default("") }).refine((r) => r.why !== "other" || r.reason_text.length >= 3, { path: ["reason_text"] });
export const cashDay = z.object({ branch: z.uuid(), day: z.iso.date() });
export const cashClose = cashDay.extend({ counted: typed(6), cashNote: text(200).default("") });
export const orderNote = one.extend({ text: z.string().trim().min(1).max(200) });

const branch = z.uuid();
export const accepting = z.object({ branch, on: yes });
export const workflow = z.object({ branch, workflow: z.enum(["simple", "full"]) });
export const screens = z.object({ branch, screens: z.array(z.enum(SCREENS)) });
export const sound = z.object({ branch, what: z.enum(["online", "table", "call"]), sound: z.enum(SOUND_NAMES) });
export const lateLimit = z.object({ branch, late_order: number(6, 120).optional(), late_pickup: number(6, 120).optional() });
export const timedSwitch = z.object({ branch, on: yes });
export const qrRules = z.object({ branch, session_minutes: number(5, 720), call_pause: number(0, 600), order_pause: number(0, 600), remind_minutes: number(1, 120), escalate_minutes: number(1, 120), close_minutes: number(1, 240) })
  .refine((r) => r.escalate_minutes >= r.remind_minutes && r.close_minutes >= r.escalate_minutes, { path: ["close_minutes"] });

const tableName = z.string().trim().min(1).max(8).regex(/^[^<>&"]*$/), area = z.string().trim().min(1).max(30), seats = number(1, 30);
export const newTables = z.object({ branch, first: number(1, 999), count: number(1, 60), seats, area });
export const changedTable = z.object({ branch, id: z.string().min(1).max(80), number: tableName, seats, area });
export const tableRef = z.object({ branch, id: z.string().min(1).max(80) });

// ---------- Search in all orders ----------
const day = z.iso.date().catch("");
export const orderSearch = z.object({
  q: z.string().trim().max(60).catch(""), days: z.coerce.number().pipe(z.literal(DAYS)).catch(30), from: day, to: day, status: z.enum(["", "live", "completed", ...LOST]).catch(""), type: z.enum(["", ...CHANNELS]).catch(""),
  city: z.string().max(40).catch(""), shop: z.string().max(60).catch(""), page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

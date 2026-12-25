import { MIN } from "./hours";

/* Rules of orders from a table. The browser uses them to show a price at once, the server uses them again before it saves. */

export type Named = { name_bs: string; name_en: string; translations?: unknown };
export type Choice = Named & { id: string; price: number };
/** `extra` is an addition such as cheese, and not a size. */
type Chosen = Choice & { extra: boolean };
export type Part = Named & { id: string };
export type Group = Named & { id: string; kind: "single" | "multi"; choices: Choice[] };

// ---------- What a guest chooses ----------
export const MOST = { guest: 20, staff: 50, lines: 40 } as const;
export type Line = { dish: string; qty: number; choices: Record<string, string[]>; without: string[]; note: string };
export type Sellable = Named & { id: string; price: number; available: boolean; groups: string[]; parts: Part[] };
export type Priced = { unit: number; options: Chosen[]; without: Part[] };
/** The groups of a dish that still exist, in the order that the shop chose. */
export const groupsOf = (d: { groups: string[] }, groups: Group[]) => d.groups.flatMap((id) => groups.find((g) => g.id === id) ?? []);

/** The price of one piece with everything chosen. Null: the shop changed the dish, so the guest has to choose again. */
export function priceLine(l: Pick<Line, "choices" | "without">, d: Sellable | undefined, groups: Group[]): Priced | null {
  if (!d?.available) return null;
  const mine = groupsOf(d, groups), options: Chosen[] = [];
  if (Object.entries(l.choices).some(([id, chosen]) => chosen.length && !mine.some((g) => g.id === id))) return null;
  for (const g of mine) {
    const wanted = [...new Set(l.choices[g.id] ?? [])], chosen = g.choices.filter((c) => wanted.includes(c.id));
    if (chosen.length !== wanted.length || (g.kind === "single" && chosen.length !== 1)) return null;
    options.push(...chosen.map((c) => ({ ...c, extra: g.kind === "multi" })));
  }
  const without = d.parts.filter((p) => l.without.includes(p.id));
  if (without.length !== new Set(l.without).size) return null;
  return { unit: d.price + options.reduce((n, c) => n + c.price, 0), options, without };
}
/** Two lines with the same choices become one. */
export const sameLine = (a: Line, b: Line) => {
  const key = (l: Line) => JSON.stringify([l.dish, l.note, [...l.without].sort(), Object.entries(l.choices).filter(([, c]) => c.length).map(([g, c]) => [g, [...c].sort()]).sort()]);
  return key(a) === key(b);
};
/** Puts a line into a list. `at` is its old place when a line was changed. */
export function putLine(lines: Line[], l: Line, most: number, at?: number): Line[] {
  const rest = lines.filter((_, i) => i !== at), same = rest.findIndex((x) => sameLine(x, l));
  if (same >= 0) return rest.map((x, i) => (i === same ? { ...x, qty: Math.min(most, x.qty + l.qty) } : x));
  return at === undefined ? [...rest, l] : [...rest.slice(0, at), l, ...rest.slice(at)];
}

export const isAllergy = (...texts: string[]) => texts.some((x) => /alerg|allerg/i.test(x));

// ---------- Rules of a shop ----------
export const SCREENS = ["waiter", "kitchen", "driver"] as const;
export type Screen = (typeof SCREENS)[number];
export const SOUND_NAMES = ["chime", "bell", "knock", "marimba", "horn"] as const;
export type SoundName = (typeof SOUND_NAMES)[number];
export const DEFAULT_ORDER_RULES = {
  workflow: "simple", screens: [] as string[], late_minutes: 20, session_minutes: 180, call_pause: 60, order_pause: 30, remind_minutes: 2, escalate_minutes: 4, close_minutes: 30,
  pickup_minutes: 20, timed: false, sound_online: "chime", sound_table: "bell", sound_call: "knock",
};
export type OrderRules = typeof DEFAULT_ORDER_RULES;

// ---------- Steps ----------
export type Status = "new" | "accepted" | "preparing" | "ready" | "delivering" | "completed" | "rejected" | "unfulfilled" | "cancelled" | "noshow";
export type Kind = "order" | "waiter" | "bill";
export const STATUS_IDS = ["new", "accepted", "preparing", "ready", "delivering", "completed", "rejected", "unfulfilled", "cancelled", "noshow"] as const;
/** Nothing happens with these any more. The index "orders_open" in the database knows the same list. */
/** Finished without a sale: the shop said no, the shop accepted but could not do it, the customer cancelled, the customer did not take or pay it. */
export const LOST = ["rejected", "unfulfilled", "cancelled", "noshow"] as const satisfies Status[];
export const CLOSED: Status[] = ["completed", ...LOST];
export const isOpen = (s: string) => !(CLOSED as string[]).includes(s);
/** How an order reaches the guest. */
export const CHANNELS = ["tables", "pickup", "delivery"] as const;
export type Channel = (typeof CHANNELS)[number];
/** Only while nobody accepted it. An accepted order that fails gets an outcome with a reason, see canFail in pickup.ts. */
export const canReject = (o: { status: string }) => o.status === "new";
/** The step after this one. A new order needs a time first, so it is accepted in its own way. */
export function nextStep(o: { kind: string; status: string; channel?: string }, workflow: string): Status | null {
  if (!isOpen(o.status) || o.status === "new") return null;
  if (o.kind !== "order" || workflow === "simple") return "completed";
  return ({ accepted: "preparing", preparing: "ready", ready: o.channel === "delivery" ? "delivering" : "completed", delivering: "completed" } as Record<string, Status>)[o.status];
}
export const PREP_TIMES = [5, 10, 15, 20, 30, 45, 60, 90];
/** '' = fine, 'warn' = soon too late, 'late' = too late. */
export type Wait = "" | "warn" | "late";
type Waiting = { status: string; createdAt: number; channel?: string; scheduledAt?: number | null; prep?: number | null; zoneMinutes?: number };
/** Nobody answered yet: first a reminder, then the stronger alert. */
export function unanswered(o: Waiting, rules: Pick<OrderRules, "remind_minutes" | "escalate_minutes">, now: number): Wait {
  if (o.status !== "new") return "";
  const waited = (now - o.createdAt) / MIN;
  return waited >= rules.escalate_minutes ? "late" : waited >= rules.remind_minutes ? "warn" : "";
}
/** An accepted order that takes longer than the shop allows. For a delivery that is the preparation and the drive. An order for a chosen time is not waiting. */
export function waiting(o: Waiting, rules: Pick<OrderRules, "late_minutes" | "pickup_minutes">, now: number): Wait {
  if (!isOpen(o.status) || o.scheduledAt) return "";
  const left = (o.channel === "delivery" ? (o.prep ?? rules.pickup_minutes) + (o.zoneMinutes ?? 0) : o.channel === "pickup" ? rules.pickup_minutes : rules.late_minutes) - Math.floor((now - o.createdAt) / MIN);
  return left <= 0 ? "late" : left <= 5 ? "warn" : "";
}

// ---------- The visit at a table ----------
/** Cookie of the guest's device: code of the table, time of the scan and a secret, so that the device finds its own orders. */
export const TABLE_COOKIE = "table";
const CODE = /^[A-Za-z0-9]{8,64}$/;
export const isTableCode = (x: string | undefined): x is string => x !== undefined && CODE.test(x);
export function readVisit(cookie: string | undefined) {
  const [code, at, secret] = (cookie ?? "").split(".");
  return isTableCode(code) && /^\d{13}$/.test(at ?? "") && /^[A-Za-z0-9_-]{32}$/.test(secret ?? "") ? { code, at: Number(at), secret } : null;
}

export const REASONS = ["missing", "zone", "busy", "closing", "other"] as const;
/** "Outside our zone" makes sense only for a delivery. */
export const reasonsFor = (channel: string) => REASONS.filter((r) => r !== "zone" || channel === "delivery");
export const DAYS = [1, 7, 30, 0] as const;
/** Orders on one page of the history. */
export const PAGE = 25;
export type OrderSearch = { q: string; days: number; from: string; to: string; status: string; type: string; city: string; shop: string; page: number };
export const orderNo = (n: number | null) => (n === null ? "" : `K-${n}`);

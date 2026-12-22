import { worksFor, type Place } from "./codes";
import { localTime } from "./hours";
import { plain } from "./menu";
import type { Named } from "./orders";

/* Loyalty cards: the rules of a shop, card numbers, the value of a reward and what looks unusual. No database here.
   Against abuse: one bill gives one stamp, the phone of the guest shows a code that changes every minute, a worker has a daily limit,
   and everything, also what was refused, is written in a log that nobody can change. */

export const REWARD_KINDS = ["amount", "percent", "dish"] as const;
export type RewardKind = (typeof REWARD_KINDS)[number];
/** `value` is feninga or hundredths of a percent. `dish` is the free dish; null when it was deleted. */
export type Program = { earnIn: Place; useIn: Place; goal: number; minSpend: number; kind: RewardKind; value: number; dish: (Named & { id: string; price: number }) | null };
export type Rules = Program & { needCode: boolean; needBill: boolean; dayLimit: number };
/** What the form offers before the owner has saved anything. */
export const DEFAULT_RULES: Rules = { earnIn: "both", useIn: "both", goal: 8, minSpend: 1000, kind: "amount", value: 1000, dish: null, needCode: true, needBill: true, dayLimit: 10 };

export const CARD_STATUS = ["active", "blocked", "removed"] as const;
export type CardStatus = (typeof CARD_STATUS)[number];
export const CARD_FILTERS = ["all", "ready", "print", "blocked", "removed"] as const;
export type CardFilter = (typeof CARD_FILTERS)[number];
export const LOG_KINDS = ["stamp", "manual", "plus", "minus", "reward", "back", "new", "block", "open", "swap", "remove", "undo", "rules", "refused"] as const;
export type LogKind = (typeof LOG_KINDS)[number];
export const MOST_STAMPS = 50, BILL_DAYS = 60, ALERT_DAYS = 14, STAFF_DAYS = 30;

// ---------- Numbers of cards ----------
/** The last digit of a card number. A wrong digit or two digits in the wrong order give another one. */
export function checkDigit(digits: string): number {
  const sum = [...digits].reverse().reduce((s, d, i) => { const n = i % 2 ? Number(d) : Number(d) * 2; return s + (n > 9 ? n - 9 : n); }, 0);
  return (10 - (sum % 10)) % 10;
}
export const cardNo = (seven: number) => `${seven}${checkDigit(String(seven))}`;
export const showNo = (no: string) => (no ? `KL-${no.slice(0, 4)}-${no.slice(4)}` : "–");
/** Reads "KL-4821-7731" or "48217731". Empty when it cannot be the number of a card. */
export function readNo(text: string): string {
  const d = text.replace(/\D/g, "");
  return d.length === 8 && checkDigit(d.slice(0, 7)) === Number(d[7]) ? d : "";
}
/** The same bill, however it was typed: "R-2188" and "r 2188". */
export const billKey = (bill: string) => plain(bill).replace(/[^a-z0-9]/g, "");
/** Enough to recognise a guest, but not the whole number. */
export const maskPhone = (phone: string) => (phone ? `${phone.slice(0, 3)} ••• ${phone.slice(-3)}` : "");

// ---------- Where it works ----------
/** `channel` is "tables", "pickup" or "delivery". In the venue the staff gives stamps by hand, so ordering at the table is not needed. */
const offers = (services: readonly string[], channel: string) => channel === "tables" || services.includes(channel);
export const earns = (p: Program | null | undefined, services: readonly string[], channel: string) => Boolean(p && offers(services, channel) && worksFor(p.earnIn, channel));
export const uses = (p: Program | null | undefined, services: readonly string[], channel: string) => Boolean(p && offers(services, channel) && worksFor(p.useIn, channel));
/** A stamp or a reward is possible in the venue, so the card is worth showing at the table. */
export const inVenue = (p: Program | null | undefined) => Boolean(p && (p.earnIn !== "online" || p.useIn !== "online"));
/** Guests can collect stamps somewhere. */
export const isOn = (p: Program | null | undefined, services: readonly string[]) => ["tables", "pickup", "delivery"].some((c) => earns(p, services, c));

/** The value of the reward on this food, after a promo code. Zero when the free dish is not among it. Delivery is never part of it. */
export function worth(p: Pick<Program, "kind" | "value" | "dish">, food: number, items: { dish: string; unit: number }[]): number {
  if (p.kind === "percent") return Math.round((food * p.value) / 10_000);
  if (p.kind === "amount") return Math.min(food, p.value);
  return Math.min(food, Math.max(0, ...items.filter((i) => i.dish === p.dish?.id).map((i) => i.unit)));
}
export const isFull = (c: { status: string; stamps: number } | null | undefined, goal: number) => c?.status === "active" && c.stamps >= goal;
export const sameDay = (a: Date | null, b: Date) => a !== null && localTime(a).day === localTime(b).day;

// ---------- What the owner should look at ----------
export type LogLine = { id: string; at: number; card: string | null; what: LogKind; role: string; /** The person: an account, or the name in old invented lines. */ by: string; who: string; why: string; late: boolean; undone: boolean };
export const ALERT_KINDS = ["same", "refused", "late", "own", "reward"] as const;
export type Alert = { id: string; kind: (typeof ALERT_KINDS)[number]; at: number; by: string; who: string; card: string | null; n: number };

/** Unusual lines since `from`. `lines` begins with the oldest. For rewards it also needs the earlier stamps of the same card. */
export function findAlerts(lines: LogLine[], goal: number, from: number, checked: readonly string[] = []): Alert[] {
  const list = lines.filter((l) => l.at > from && !l.undone && l.role === "staff"), out: Alert[] = [];
  const add = (kind: Alert["kind"], l: LogLine, n = 1) => out.push({ id: `${kind}:${l.id}`, kind, at: l.at, by: l.by, who: l.who, card: l.card, n });
  const groups = (what: LogKind, key: (l: LogLine) => string) => Map.groupBy(list.filter((l) => l.what === what), key).values();
  for (const g of groups("manual", (l) => `${l.by} ${l.card}`)) if (g.length >= 3) add("same", g.at(-1)!, g.length);
  for (const g of groups("refused", (l) => l.by)) if (g.length >= 3) add("refused", g.at(-1)!, g.length);
  for (const l of list) {
    if (l.what === "manual" && l.late) add("late", l);
    if (l.what === "refused" && l.why === "loy.no.own") add("own", l);
    if (l.what === "reward") {
      const n = lines.filter((x) => x.card === l.card && x.at < l.at && !x.undone && (x.what === "stamp" || x.what === "manual")).slice(-goal).filter((x) => x.what === "manual" && x.by === l.by).length;
      if (n >= goal / 2) add("reward", l, n);
    }
  }
  return out.filter((a) => !checked.includes(a.id)).sort((a, b) => b.at - a.at);
}

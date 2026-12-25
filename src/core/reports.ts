import { dayPlus, WEEK } from "./hours";
import { CHANNELS, LOST, type Channel, type Named } from "./orders";

/* The numbers of the reports. No database and no texts here. Money is in feninga, days are "YYYY-MM-DD" in Sarajevo.
   A period ends yesterday, so a half-finished day never makes a comparison wrong. */

export const REPORT_DAYS = [1, 7, 14, 30] as const;
export type ReportDays = (typeof REPORT_DAYS)[number];
/** `to` is the first day that is not included. Yesterday is compared with the same weekday a week earlier. */
export type Period = { days: ReportDays; from: string; to: string; shift: number; beforeFrom: string; beforeTo: string };
export function periodOf(today: string, days: ReportDays): Period {
  const from = dayPlus(today, -days), shift = days === 1 ? 7 : days;
  return { days, from, to: today, shift, beforeFrom: dayPlus(from, -shift), beforeTo: dayPlus(today, -shift) };
}

/** One order, with only what the reports need. The minutes are null when they were not measured. */
export type Row = {
  day: string; hour: number; channel: Channel; status: string; staff: boolean; customer: string | null; reason: string | null; table: string; zone: number | null;
  total: number; fee: number; codeCut: number; rewardCut: number; code: string;
  /** From the order until somebody accepted it. */ accept: number | null; /** From accepted until ready. */ kitchen: number | null; /** From accepted until the end. */ whole: number | null;
  /** From the order until the food was with the guest. */ ride: number | null; onTime: boolean;
};
/** Pieces of one dish in the period and in the one before. */
export type Sold = Named & { dish: string | null; qty: number; value: number; was: number };
export type Dish = Named & { id: string; category: string | null };

export const sum = <T>(list: T[], of: (x: T) => number) => list.reduce((n, x) => n + of(x), 0);
export const mean = (list: number[]) => (list.length ? sum(list, (x) => x) / list.length : null);
export const money = (list: Row[]) => sum(list, (o) => o.total);
export const weekdayOf = (day: string) => new Date(`${day}T00:00Z`).getUTCDay();
/** The change in percent. Null when there was nothing before. */
export const change = (now: number, before: number) => (before ? ((now - before) / before) * 100 : null);
/** A round end for an axis: 1, 2, 2.5 or 5 times a power of ten. */
export function niceMax(x: number) {
  const p = 10 ** Math.floor(Math.log10(x || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= x) ?? x;
}
const known = (list: (number | null)[]) => list.filter((x): x is number => x !== null);

function pick(rows: Row[], from: string, to: string) {
  const list = rows.filter((o) => o.day >= from && o.day < to), done = list.filter((o) => o.status === "completed"), lost = list.filter((o) => (LOST as readonly string[]).includes(o.status)), revenue = money(done);
  return { list, done, lost, revenue, n: done.length, average: done.length ? Math.round(revenue / done.length) : 0 };
}
export type Slot = { day?: string; hour?: number; n: number; value: number; was: number; /** In the order of CHANNELS. */ by: number[]; discounts: number };

/** Everything on the page, from the orders of both periods. */
export function report(rows: Row[], sold: Sold[], p: Period) {
  const now = pick(rows, p.from, p.to), before = pick(rows, p.beforeFrom, p.beforeTo);
  const slot = (list: Row[], was: Row[]) => ({ n: list.length, value: money(list), was: money(was), by: CHANNELS.map((c) => money(list.filter((o) => o.channel === c))), discounts: sum(list, (o) => o.codeCut + o.rewardCut) });
  const hours = [...now.done, ...before.done].map((o) => o.hour), first = Math.min(...hours), last = Math.max(...hours);
  const slots: Slot[] = p.days > 1
    ? Array.from({ length: p.days }, (_, i) => { const day = dayPlus(p.from, i), old = dayPlus(day, -p.shift); return { day, ...slot(now.done.filter((o) => o.day === day), before.done.filter((o) => o.day === old)) }; })
    : hours.length ? Array.from({ length: last - first + 1 }, (_, i) => { const hour = first + i; return { hour, ...slot(now.done.filter((o) => o.hour === hour), before.done.filter((o) => o.hour === hour)) }; }) : [];

  const channels = CHANNELS.map((channel) => { const list = now.done.filter((o) => o.channel === channel); return { channel, n: list.length, value: money(list), was: money(before.done.filter((o) => o.channel === channel)) }; }).filter((c) => c.value || c.was);
  const dishes = sold.filter((d) => d.qty > 0).sort((a, b) => b.value - a.value || b.qty - a.qty);

  // Guests with a profile. Others cannot be recognised.
  const visits = new Map<string, number>();
  for (const o of now.done) if (o.customer) visits.set(o.customer, (visits.get(o.customer) ?? 0) + 1);
  const times = [...visits.values()], guests = { n: visits.size, once: times.filter((x) => x === 1).length, twice: times.filter((x) => x === 2 || x === 3).length, often: times.filter((x) => x > 3).length };

  // How long things took. Shops with short steps never say "ready", so there the time until the end counts.
  const kitchen = now.done.filter((o) => o.kitchen !== null), measured = kitchen.length > 0, prep = (measured ? kitchen : now.done).map((o) => ({ hour: o.hour, m: measured ? o.kitchen : o.whole })).filter((x): x is { hour: number; m: number } => x.m !== null).sort((a, b) => a.m - b.m);
  const between = (a: number, b: number) => mean(prep.filter((x) => x.hour >= a && x.hour < b).map((x) => x.m));
  const speed = { measured, accept: mean(known(now.done.map((o) => o.accept))), prep: mean(prep.map((x) => x.m)), most: prep.length ? prep[Math.ceil(prep.length * 0.9) - 1].m : null, lunch: between(11, 15), dinner: between(17, 22) };

  const rides = now.done.filter((o) => o.channel === "delivery" && o.zone !== null && o.ride !== null);
  const zones = [...new Set(rides.map((o) => o.zone!))].sort().map((zone) => { const list = rides.filter((o) => o.zone === zone); return { zone, n: list.length, minutes: mean(known(list.map((o) => o.ride)))!, onTime: list.filter((o) => o.onTime).length }; });
  const seated = now.done.filter((o) => o.channel === "tables"), tables = [...new Set(seated.map((o) => o.table))].map((table) => { const list = seated.filter((o) => o.table === table); return { table, n: list.length, value: money(list) }; }).sort((a, b) => b.value - a.value);

  const reasons = new Map<string, { status: string; reason: string | null; n: number; value: number }>();
  for (const o of now.lost) {
    const reason = o.status === "rejected" || o.status === "unfulfilled" ? o.reason ?? "other" : null, key = `${o.status} ${reason ?? ""}`, x = reasons.get(key) ?? { status: o.status, reason, n: 0, value: 0 };
    reasons.set(key, { ...x, n: x.n + 1, value: x.value + o.total });
  }
  const coded = now.done.filter((o) => o.code), fees = sum(now.done, (o) => o.fee), codes = sum(now.done, (o) => o.codeCut), rewards = sum(now.done, (o) => o.rewardCut);
  return {
    now: { n: now.n, revenue: now.revenue, average: now.average, all: now.list.length, lost: now.lost.length, lostValue: money(now.lost), byGuests: now.list.filter((o) => !o.staff).length },
    before: { n: before.n, revenue: before.revenue, average: before.average },
    slots, channels, dishes, guests, speed, zones, tables, atTables: { n: seated.length, value: money(seated) }, heat: heatOf(now.done), lost: [...reasons.values()].sort((a, b) => b.n - a.n),
    money: { food: now.revenue - fees + codes + rewards, fees, codes, rewards }, promo: { n: coded.length, cost: codes, value: money(coded) }, findings: findings(now.done, slots, channels, sold, p, before.n > 0),
  };
}
export type Report = ReturnType<typeof report>;

/** Completed orders for each weekday and hour. */
function heatOf(done: Row[]) {
  const count = new Map<string, number>();
  for (const o of done) { const key = `${weekdayOf(o.day)}-${o.hour}`; count.set(key, (count.get(key) ?? 0) + 1); }
  const hours = done.map((o) => o.hour), first = Math.min(...hours), last = Math.max(...hours), cols = done.length ? Array.from({ length: last - first + 1 }, (_, i) => first + i) : [];
  return { hours: cols, max: Math.max(1, ...count.values()), days: WEEK.map((weekday) => ({ weekday, n: cols.map((h) => count.get(`${weekday}-${h}`) ?? 0) })) };
}

export type Finding = { kind: "peak"; from: number; to: number; share: number } | { kind: "days"; best: number; bestValue: number; worst: number; worstValue: number } | { kind: "channel"; channel: Channel; diff: number } | { kind: "dish"; dish: Named; more: number };
/** The few sentences that say what the numbers mean. */
function findings(done: Row[], slots: Slot[], channels: { channel: Channel; value: number; was: number }[], sold: Sold[], p: Period, compared: boolean): Finding[] {
  const out: Finding[] = [];
  if (done.length) {
    const at = (h: number) => done.filter((o) => o.hour === h || o.hour === h + 1).length, peak = [...new Set(done.map((o) => o.hour))].sort((a, b) => at(b) - at(a) || a - b)[0];
    out.push({ kind: "peak", from: peak, to: peak + 2, share: at(peak) / done.length });
  }
  if (p.days > 1) {
    const per = WEEK.map((weekday) => ({ weekday, v: mean(slots.filter((s) => weekdayOf(s.day!) === weekday).map((s) => s.value)) ?? 0 })).sort((a, b) => b.v - a.v), worst = per.at(-1)!;
    if (per[0].v > worst.v) out.push({ kind: "days", best: per[0].weekday, bestValue: Math.round(per[0].v), worst: worst.weekday, worstValue: Math.round(worst.v) });
  }
  if (compared && channels.length > 1) {
    const most = channels.map((c) => ({ channel: c.channel, diff: c.value - c.was })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
    if (Math.abs(most.diff) >= 100) out.push({ kind: "channel", ...most });
  }
  const rise = sold.map((d) => ({ dish: d, more: d.qty - d.was })).sort((a, b) => b.more - a.more)[0];
  if (p.days > 1 && compared && rise?.more > 1) out.push({ kind: "dish", dish: rise.dish, more: rise.more });
  return out;
}

/** Every shop has its own menu. For several shops together, dishes with the same name count as one. */
export function sameDish(sold: Sold[]): Sold[] {
  const one = new Map<string, Sold>();
  for (const s of sold) { const key = s.name_bs.trim().toLowerCase(), x = one.get(key); one.set(key, x ? { ...x, qty: x.qty + s.qty, value: x.value + s.value, was: x.was + s.was } : s); }
  return [...one.values()];
}
/** The dishes on the menu that sell worst, for a new price or for taking them off. */
export const slowest = (menu: Dish[], sold: Sold[], n = 5) => menu.map((d) => ({ ...d, qty: sold.find((s) => s.dish === d.id)?.qty ?? 0 })).sort((a, b) => a.qty - b.qty).slice(0, n);
/** Sales of each category of today's menu. Dishes that were deleted belong to none. */
export const byCategory = (menu: Dish[], sold: Sold[]) => {
  const value = new Map<string, number>();
  for (const s of sold) { const c = menu.find((d) => d.id === s.dish)?.category; if (c && s.value) value.set(c, (value.get(c) ?? 0) + s.value); }
  return [...value].map(([category, v]) => ({ category, value: v })).sort((a, b) => b.value - a.value);
};

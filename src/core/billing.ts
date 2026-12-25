import { dayPlus } from "./hours";

/* What a shop pays to Klopa: packages, single services, free months and invoices. No database and no texts here.
   Money is in feninga without VAT, days are "YYYY-MM-DD" in Sarajevo. */

export const PAID_SERVICES = ["menu", "languages", "orders", "tables", "reservations", "loyalty", "campaigns", "reviews", "reports"] as const;
export type PaidService = (typeof PAID_SERVICES)[number];
/** Part of the packages, but not built yet. Nobody can buy them alone. Empty since the reports are built. */
export const COMING: readonly PaidService[] = [];
/** These change only together with the services of the shop, on the page "Services". */
export const BY_SETUP: readonly PaidService[] = ["menu", "orders", "tables", "reservations"];
/** What Admin can switch off for one shop, and the paid service that it belongs to. Cash, messages and marketing belong to none. */
export const FUNCTIONS = { daily: "menu", languages: "languages", google: "reviews", promotions: "campaigns", loyalty: "loyalty", reports: "reports", messages: null, marketing: null, cash: null } as const;
export type FunctionName = keyof typeof FUNCTIONS;
export const FUNCTION_NAMES = Object.keys(FUNCTIONS) as FunctionName[];

export type Package = { id: string; name_bs: string; name_en: string; price: number; services: PaidService[] };
export type Prices = { packages: Package[]; services: Record<PaidService, number> };
/** `id` is empty for a line that is not saved yet. `to` is the first day that is not paid any more. */
export type Line = { id: string; kind: "package" | "service"; ref: string; price: number; from: string; to: string | null; stopped: boolean };

// ---------- Days and months ----------
export const monthOf = (day: string) => day.slice(0, 7);
export const firstDay = (month: string) => `${month}-01`;
/** Another month: ("2026-11", 2) is "2027-01". */
export function monthPlus(month: string, n: number) {
  const all = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + n;
  return `${Math.floor(all / 12)}-${String((all % 12) + 1).padStart(2, "0")}`;
}
/** The same day some months later. The 30th of November and three months is the last day of February. */
export function addMonths(day: string, n: number) {
  const month = monthPlus(monthOf(day), n), last = dayPlus(firstDay(monthPlus(month, 1)), -1), same = `${month}-${day.slice(8)}`;
  return same < last ? same : last;
}
export const nextMonth = (day: string) => firstDay(monthPlus(monthOf(day), 1));
export const daysBetween = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000));

// ---------- The subscription ----------
export const isPaid = (l: Line, day: string) => l.from <= day && (!l.to || l.to > day);
/** Lines that go on next month. */
export const openLines = (lines: Line[]) => lines.filter((l) => !l.to);
export const covers = (l: Pick<Line, "kind" | "ref">, p: Prices): PaidService[] => (l.kind === "package" ? p.packages.find((x) => x.id === l.ref)?.services ?? [] : [l.ref as PaidService]);
/** What works on this day. */
export const paidServices = (lines: Line[], p: Prices, day: string) => new Set(lines.filter((l) => isPaid(l, day)).flatMap((l) => covers(l, p)));
export const packageOf = (lines: Line[]) => openLines(lines).find((l) => l.kind === "package")?.ref ?? "";
/** Single services on top of the package. The menu is not one of them. */
export const extrasOf = (lines: Line[]) => openLines(lines).filter((l) => l.kind === "service" && l.ref !== "menu").map((l) => l.ref as PaidService);
export const monthly = (lines: Line[]) => openLines(lines).reduce((n, l) => n + l.price, 0);
/** The first day without a service that still works but ends. Null when it does not work or goes on. */
export function endOf(lines: Line[], p: Prices, service: PaidService, day: string) {
  const now = lines.filter((l) => isPaid(l, day) && covers(l, p).includes(service));
  return now.length && now.every((l) => l.to) ? now.map((l) => l.to!).sort().at(-1)! : null;
}
/** The paid services that the services of a shop need: pickup and delivery are both "orders". Everything except reservations needs the menu. */
export function neededFor(services: readonly string[]): PaidService[] {
  const need = new Set(services.map((s) => (s === "pickup" || s === "delivery" ? "orders" : s) as PaidService));
  if (services.some((s) => s !== "reservations")) need.add("menu");
  return PAID_SERVICES.filter((s) => need.has(s));
}

type Want = readonly ["package" | "service", string];
const same = (l: Line, [kind, ref]: Want) => l.kind === kind && l.ref === ref;
const priceOf = ([kind, ref]: Want, p: Prices) => (kind === "package" ? p.packages.find((x) => x.id === ref)!.price : p.services[ref as PaidService]);
const fresh = (w: Want, p: Prices, today: string): Line => ({ id: "", kind: w[0], ref: w[1], price: priceOf(w, p), from: today, to: null, stopped: false });

/**
 * Another package or other single services. The new line counts from today, the old one works and is charged until the end of the month.
 * A line that began today just goes away, and going back to an old line continues it, so nobody pays twice by mistake.
 */
export function changePlan(lines: Line[], p: Prices, today: string, pack: string, extras: readonly PaidService[], needsMenu: boolean): Line[] {
  const inside = p.packages.find((x) => x.id === pack)?.services ?? ["menu"];
  const want: Want[] = [...(pack ? [["package", pack] as const] : needsMenu ? [["service", "menu"] as const] : []), ...extras.filter((x) => !inside.includes(x)).map((x) => ["service", x] as const)];
  const next = lines.filter((l) => l.to || l.from < today || want.some((w) => same(l, w))).map((l) => (!l.to && !want.some((w) => same(l, w)) ? { ...l, to: nextMonth(today) } : l));
  for (const w of want) {
    const at = next.findIndex((l) => isPaid(l, today) && same(l, w));
    if (at >= 0) next[at] = { ...next[at], to: null, stopped: false };
    else next.push(fresh(w, p, today));
  }
  return next;
}

/** Admin publishes the services of a shop, and with them the price. Everything that is replaced ends today, so nothing is charged twice. Other single services stay. */
export function publishPlan(lines: Line[], p: Prices, today: string, services: readonly string[], pack: string): Line[] {
  const inside = p.packages.find((x) => x.id === pack)?.services ?? [], single = new Set([...neededFor(services), ...extrasOf(lines).filter((x) => !BY_SETUP.includes(x))]);
  const want: Want[] = [...(pack ? [["package", pack] as const] : []), ...PAID_SERVICES.filter((s) => single.has(s) && !inside.includes(s)).map((s) => ["service", s] as const)];
  const kept = want.map((w) => openLines(lines).find((l) => same(l, w)) ?? fresh(w, p, today));
  const past = lines.filter((l) => !kept.includes(l) && l.from < today).map((l) => (!l.to || l.to > today ? { ...l, to: today, stopped: false } : l));
  return [...past, ...kept];
}

/** An agreed price counts from the first of this month. A month before it keeps the old price, also when it has no invoice yet. */
export function agreePrice(lines: Line[], today: string, prices: Record<string, number>): Line[] {
  const start = firstDay(monthOf(today));
  return lines.flatMap((l) => {
    const price = prices[l.id];
    if (l.to || price === undefined || price === l.price) return [l];
    return l.from >= start ? [{ ...l, price }] : [{ ...l, to: start }, { ...l, id: "", price, from: start }];
  });
}

/** A suspended shop pays until the end of the month. */
export const stopPlan = (lines: Line[], today: string) => lines.map((l) => (l.to ? l : { ...l, to: nextMonth(today), stopped: true }));
/** It is active again: the same lines go on with the same prices. */
export const resumePlan = (lines: Line[], today: string) =>
  lines.flatMap((l) => (!l.stopped ? [l] : l.to! > today ? [{ ...l, to: null, stopped: false }] : [{ ...l, stopped: false }, { ...l, id: "", from: today, to: null, stopped: false }]));
/** The first approval: everything begins today, however long the shop waited. */
export const startPlan = (lines: Line[], today: string) => lines.map((l) => (l.to ? l : { ...l, from: today }));

// ---------- The free period ----------
/** Messages that the shop bought on one day. The price is for all of them. */
export type Bought = { day: string; count: number; price: number };
/** A place on the home page, approved on this day. The price is for all its days together. */
export type BoughtAd = { day: string; place: string; days: number; price: number };
export type Shop = { status: string; freeUntil: string | null; bought?: Bought[]; ads?: BoughtAd[] };
export const isFree = (s: Shop, today: string) => Boolean(s.freeUntil && s.freeUntil >= today);
/** The last free day of a shop that is approved today. Null when Klopa gives no free months. */
export const freeFrom = (today: string, months: number) => (months ? addMonths(today, months) : null);
/** A shop that waits for approval pays nothing. */
const paysFrom = (s: Shop) => (s.status === "pending" || s.status === "rejected" ? "9999-12-31" : s.freeUntil ? dayPlus(s.freeUntil, 1) : "");

// ---------- One month ----------
/** What an invoice keeps about one line. The names are copies, so a later change of the price list does not change an invoice. */
/** `shop` is only on the shared invoice of a company: the shop that this line is for. Without it, the line is for the whole company. */
export type BillLine = { shop?: string } & (
  | { kind: "package" | "service"; ref: string; name_bs: string; name_en: string; price: number; /** What the package contained in that month. Missing on older invoices. */ inside?: PaidService[]; from: string; /** The last day. */ until: string; days: number; paid: number; of: number; amount: number }
  | { kind: "messages"; count: number; amount: number }
  | { kind: "ad"; place: string; count: number; on: string; amount: number }
  | { kind: "manual"; text: string; amount: number });

/** price × paid days / days of the month, rounded to whole feninga. Messages and places on the home page are paid as bought, also in the free months. Gifts are left out. */
export function billLines(shop: Shop, lines: Line[], p: Prices, month: string): BillLine[] {
  const start = firstDay(month), next = firstDay(monthPlus(month, 1)), of = daysBetween(start, next), pays = paysFrom(shop), later = (a: string, b: string) => (a > b ? a : b);
  const bought = (shop.bought ?? []).filter((b) => monthOf(b.day) === month), count = bought.reduce((n, b) => n + b.count, 0);
  const plan = [...lines].sort((a, b) => a.from.localeCompare(b.from)).flatMap((l): BillLine[] => {
    const from = later(l.from, start), to = l.to && l.to < next ? l.to : next, days = daysBetween(from, to), paid = daysBetween(later(from, pays), to), pack = l.kind === "package" ? p.packages.find((x) => x.id === l.ref) : undefined;
    return days ? [{ kind: l.kind, ref: l.ref, name_bs: pack?.name_bs ?? "", name_en: pack?.name_en ?? "", price: l.price, ...(pack && { inside: pack.services }), from, until: dayPlus(to, -1), days, paid, of, amount: Math.round((l.price * paid) / of) }] : [];
  });
  plan.push(...(shop.ads ?? []).filter((a) => monthOf(a.day) === month && a.price > 0).map((a): BillLine => ({ kind: "ad", place: a.place, count: a.days, on: a.day, amount: a.price })));
  return count ? [...plan, { kind: "messages", count, amount: bought.reduce((n, b) => n + b.price, 0) }] : plan;
}
export function totals(lines: { amount: number }[], rate: number) {
  const net = lines.reduce((n, l) => n + l.amount, 0), vat = Math.round((net * rate) / 100);
  return { net, rate, vat, total: net + vat };
}

// ---------- Invoices ----------
/** The lines of a shared invoice, shop by shop, and at the end those for the whole company. `n` is the place of the line on the invoice. */
export function byShop<S extends { id: string }>(lines: BillLine[], shops: S[]) {
  const all = lines.map((line, n) => ({ line, n })), of = (rows: typeof all) => ({ rows, net: totals(rows.map((r) => r.line), 0).net });
  return { shops: shops.map((shop) => ({ shop, ...of(all.filter((r) => r.line.shop === shop.id)) })), whole: of(all.filter((r) => !shops.some((s) => s.id === r.line.shop))) };
}
/** The same lines by what they are for: each package and service, messages, places on the home page, and everything added by hand. */
export function byService(lines: BillLine[]) {
  const all = new Map<string, { line: BillLine; net: number }>();
  for (const line of lines) {
    const key = "ref" in line ? `${line.kind}:${line.ref}` : line.kind, had = all.get(key);
    all.set(key, { line: had?.line ?? line, net: (had?.net ?? 0) + line.amount });
  }
  return [...all].map(([key, x]) => ({ key, ...x }));
}
/** What one shop costs on an invoice, with VAT. On its own invoice that is the total. */
export const shareOf = (i: { lines: BillLine[]; sum: { rate: number; total: number }; together: unknown }, shop: string) => (i.together ? totals(i.lines.filter((l) => l.shop === shop), i.sum.rate).total : i.sum.total);
export const INVOICE_MONTHS = 6;
export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue";
export const invoiceStatus = (i: { status: string; due: string | null }, today: string): InvoiceStatus => (i.status === "sent" && i.due! < today ? "overdue" : (i.status as InvoiceStatus));
export const invoiceNo = (number: number | null, year: number | null) => (number ? `${String(number).padStart(3, "0")}/${year}` : "");

/** A file that Excel opens. Text that begins like a formula gets an apostrophe, so Excel does not run it. */
export const csvText = (rows: (string | number)[][]) =>
  `\uFEFF${rows.map((r) => r.map((x) => `"${String(x).replace(/^(?=[=@\t\r]|[+-](?![\d., ]+$))/, "'").replaceAll('"', '""')}"`).join(";")).join("\r\n")}`;

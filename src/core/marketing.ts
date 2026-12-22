import { dayPlus, localTime, minuteOf, moment } from "./hours";

/* Paid places on the home page. No database and no texts here, so the browser and the server use the same rules. Times are milliseconds, money is feninga without VAT.
   In one town, one position of a row belongs to one shop at a time, and a shop has a row only once at a time. */

/** Rows that slide sideways. A banner is the premium place above them. */
export const AD_ROWS = ["brand", "featured", "delivery", "deals"] as const;
export const AD_KINDS = ["banner", ...AD_ROWS] as const;
export type AdRow = (typeof AD_ROWS)[number];
export type AdKind = (typeof AD_KINDS)[number];
export const BANNER_COLORS = ["#f6c66a", "#c5d6a4", "#f3c2cf", "#a8d5d3", "#e9a27c", "#d6c6ea"] as const;
export const BANNER_PHOTO = { side: 360, bytes: 60_000 } as const;
export const MOST_DAYS = 365;
/** Results of a shop, and the warning that a campaign ends soon. */
export const RESULT_DAYS = 30, ENDING_DAYS = 7;

export type Triple = [number, number, number];
export type AdPlace = { selling: boolean; slots: number; prices: Triple };
export type AdList = { days: Triple; places: Record<AdKind, AdPlace>; /** Prices of a banner in towns that have their own. */ banners: Record<string, Triple> };
/** The price of the length number `n`. Every town can have its own price for a banner. */
export const priceOf = (list: AdList, kind: AdKind, n: number, town: string) => (kind === "banner" ? list.banners[town] : undefined)?.[n] ?? list.places[kind].prices[n];

/** An approved campaign. `branch` is empty when somebody asks who may not know the other shops. */
export type Campaign = { id: string; branch: string; town: string; kind: AdKind; pos: number; from: number; to: number; pausedAt: number | null; stopped: boolean };
export type CampaignState = "active" | "scheduled" | "paused" | "ended" | "stopped";
export const stateOf = (c: Pick<Campaign, "from" | "to" | "pausedAt" | "stopped">, now: number): CampaignState =>
  c.stopped ? "stopped" : c.pausedAt !== null ? "paused" : c.from > now ? "scheduled" : c.to > now ? "active" : "ended";
export const isLive = (c: Campaign, now: number) => !["ended", "stopped"].includes(stateOf(c, now));
/** A pause moves the end, so a paused campaign keeps its position longer. */
export const endOf = (c: Pick<Campaign, "to" | "pausedAt">, now: number) => (c.pausedAt === null ? c.to : c.to + now - c.pausedAt);

export const dayOf = (at: number) => localTime(new Date(at)).day;
/** The same time some days later, also when the clock changes in between. */
export const plusDays = (at: number, n: number) => { const day = dayOf(at); return moment(dayPlus(day, n), minuteOf(at, day)) + (at % 60_000); };
export const wholeDays = (from: number, to: number) => Math.round((to - from) / 86_400_000);
/** A chosen day begins at midnight, today begins now. */
export const startFrom = (day: string, now: number) => Math.max(now, moment(day, 0));

/** What somebody wants: `to` is set for a campaign that already runs, `skip` are campaigns that do not count. */
export type Wish = { town: string; branch: string; kind: AdKind; days: number; want: number; to?: number; skip?: string[] };

/** The campaign in the way: another shop on this position, or the same shop anywhere in this row. */
export const clash = (all: Campaign[], x: Wish, pos: number, from: number, to: number, now: number) =>
  all.find((c) => c.kind === x.kind && !x.skip?.includes(c.id) && isLive(c, now) && c.from < to && endOf(c, now) > from && ((x.branch !== "" && c.branch === x.branch) || (c.pos === pos && c.town === x.town)));

/** The first moment from `want` on when the position is free for all days. Infinity when a running campaign cannot get it. */
export function freeAt(all: Campaign[], x: Wish, pos: number, now: number): number {
  if (x.to !== undefined) return clash(all, x, pos, x.want, x.to, now) ? Infinity : x.want;
  const ends = all.filter((c) => c.kind === x.kind && isLive(c, now)).map((c) => endOf(c, now)).filter((at) => at > x.want);
  return [x.want, ...ends].sort((a, b) => a - b).find((at) => !clash(all, x, pos, at, plusDays(at, x.days), now)) ?? Infinity;
}

export type Position = { pos: number; at: number; free: boolean; /** Who is in the way on the wanted day. */ by: Campaign | null };
/** All positions of a row in one town. */
export function positions(all: Campaign[], x: Wish, slots: number, now: number): Position[] {
  const most = Math.max(slots, ...all.filter((c) => x.skip?.includes(c.id)).map((c) => c.pos));
  return Array.from({ length: most }, (_, i) => {
    const pos = i + 1, at = freeAt(all, x, pos, now), free = at !== Infinity && dayOf(at) <= dayOf(x.want), to = x.to ?? plusDays(x.want, x.days);
    return { pos, at, free, by: free ? null : clash(all, { ...x, branch: "" }, pos, x.want, to, now) ?? clash(all, x, pos, x.want, to, now) ?? null };
  });
}
/** The position that is free first, the lowest number when there are more. */
export const bestOf = (list: Position[]) => [...list].sort((a, b) => (a.free ? 0 : 1) - (b.free ? 0 : 1) || (a.free ? 0 : a.at === b.at ? 0 : a.at < b.at ? -1 : 1) || a.pos - b.pos)[0];

/** Who holds a position at one moment, and who comes after. */
export const holderOf = (all: Campaign[], town: string, kind: AdKind, pos: number, at: number, now: number) =>
  all.find((c) => c.kind === kind && c.town === town && c.pos === pos && isLive(c, now) && c.from <= at && endOf(c, now) > at);
export const nextOn = (all: Campaign[], town: string, kind: AdKind, pos: number, at: number, now: number) =>
  all.filter((c) => c.kind === kind && c.town === town && c.pos === pos && isLive(c, now) && c.from > at).sort((a, b) => a.from - b.from)[0] as Campaign | undefined;
export const takenIn = (all: Campaign[], town: string, kind: AdKind, slots: number, at: number, now: number) =>
  Array.from({ length: slots }, (_, i) => holderOf(all, town, kind, i + 1, at, now)).filter(Boolean).length;

/** Moves a campaign to another position. A shop that is there comes to the old one. Says who is in the way, or what changes. */
export function moveTo(all: Campaign[], c: Campaign, pos: number, at: number, now: number): { bad: Campaign } | { changes: { id: string; pos: number }[] } {
  const other = holderOf(all, c.town, c.kind, pos, at, now), skip = [c.id, ...(other ? [other.id] : [])];
  const inWay = (y: Campaign, p: number) => clash(all, { town: c.town, branch: y.branch, kind: y.kind, days: 1, want: now, skip }, p, Math.max(now, y.from), endOf(y, now), now);
  const bad = inWay(c, pos) ?? (other && inWay(other, c.pos));
  return bad ? { bad } : { changes: [{ id: c.id, pos }, ...(other ? [{ id: other.id, pos: c.pos }] : [])] };
}
/** After a pause: the days that were left, on the same position or on another free one. Null when all are promised to others. */
export function resumeAt(all: Campaign[], c: Campaign, slots: number, now: number): { pos: number; to: number } | null {
  const x: Wish = { town: c.town, branch: c.branch, kind: c.kind, days: 1, want: now, to: endOf(c, now), skip: [c.id] };
  const free = clash(all, x, c.pos, now, x.to!, now) ? positions(all, x, slots, now).find((p) => p.free)?.pos : c.pos;
  return free ? { pos: free, to: x.to! } : null;
}
/** The end of everything that this shop has in a row. 0 when nothing runs or is planned. */
export const untilOf = (all: Campaign[], branch: string, kind: AdKind, now: number) => Math.max(0, ...all.filter((c) => c.branch === branch && c.kind === kind && isLive(c, now)).map((c) => endOf(c, now)));

/** The order of the rows under the banners. */
export const rowOrder = (rows: readonly string[]): AdRow[] => [...rows.filter((r): r is AdRow => AD_ROWS.includes(r as AdRow)), ...AD_ROWS.filter((r) => !rows.includes(r))];
export function moveRow(rows: readonly string[], kind: AdRow, to: number): AdRow[] { const list = rowOrder(rows).filter((r) => r !== kind); list.splice(to - 1, 0, kind); return list; }

/** What a shop really offers for online orders. A place can be bought only for an offer that exists. */
export type Offers = { free: number | null; deals: { id: string; price: number; old_price: number }[]; codes: number };
export const fits = (o: Offers | undefined, kind: AdKind) => (kind === "delivery" ? (o?.free ?? null) !== null : kind === "deals" ? Boolean(o && (o.deals.length || o.codes)) : true);
/** The biggest reduction first. */
export const bestDeals = <D extends { price: number; old_price: number | null }>(dishes: D[]) =>
  dishes.filter((d): d is D & { old_price: number } => d.old_price !== null && d.old_price > d.price).sort((a, b) => b.old_price / b.price - a.old_price / a.price);

/** The part of a price that falls into a period, for reports. */
export const costIn = (c: { price: number; from: number; to: number }, from: number, to: number) => (c.price * Math.max(0, Math.min(to, c.to) - Math.max(from, c.from))) / Math.max(1, c.to - c.from);

/** The news for favourites: free delivery that was not there before, or a new discount that is big enough. */
export function freshOffer(before: Offers, now: Offers, cut: number): { kind: "delivery" | "sale"; dishes: string[] } | null {
  if (now.free !== null && before.free === null) return { kind: "delivery", dishes: [] };
  const big = (o: Offers) => o.deals.filter((d) => 1 - d.price / d.old_price >= cut / 100 - 1e-6).map((d) => d.id), old = big(before), dishes = big(now).filter((id) => !old.includes(id));
  return dishes.length ? { kind: "sale", dishes } : null;
}

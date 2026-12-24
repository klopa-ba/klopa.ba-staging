import { CHANNELS, type Channel } from "./orders";
import { REPORT_DAYS, sum, type ReportDays } from "./reports";

/* The numbers of several shops together, on "Moji objekti". No database and no texts here. Money is in feninga. */

/** One kind of order in one shop. `today` counts like the first page of the shop, `now` and `was` like its reports. */
export type Part = { channel: Channel; today: Count; now: Count; was: Count };
export type Count = { n: number; value: number };
export type ShopNumbers = { id: string; parts: Part[]; /** Orders in progress. */ live: number; /** Money of pickup and delivery that the staff confirmed. */ paid: { today: number; now: number }; /** The shop has the service "reports", so its past days may be shown. */ reports: boolean };

const add = (list: Count[]): Count => ({ n: sum(list, (x) => x.n), value: sum(list, (x) => x.value) });
/** One shop, or all chosen ones. Past days count only for shops with reports. */
export function together(shops: ShopNumbers[]) {
  const past = shops.filter((s) => s.reports), of = (list: ShopNumbers[], key: "today" | "now" | "was", channel?: Channel) => add(list.flatMap((s) => s.parts.filter((p) => !channel || p.channel === channel).map((p) => p[key])));
  return {
    live: sum(shops, (s) => s.live), today: of(shops, "today"), todayRides: of(shops, "today", "delivery").n, paidToday: sum(shops, (s) => s.paid.today),
    now: of(past, "now"), was: of(past, "was"), rides: of(past, "now", "delivery").n, paid: sum(past, (s) => s.paid.now),
    channels: CHANNELS.map((channel) => ({ channel, ...of(past, "now", channel) })).filter((c) => c.n > 0),
  };
}

/** Reads the web address. Shops that this person does not manage are left out, and without a choice all of them count. */
export function readChoice<S extends { slug: string }>(mine: S[], query: { shops?: unknown; days?: unknown }) {
  const wanted = typeof query.shops === "string" ? query.shops.split(",") : [], some = mine.filter((s) => wanted.includes(s.slug));
  return { chosen: some.length ? some : mine, all: !some.length || some.length === mine.length, days: REPORT_DAYS.find((d) => String(d) === query.days) ?? (7 as ReportDays) };
}
/** A tap on a shop. From "all" it leaves only that one, and when the last one goes, all are back. */
export function tapShop(chosen: string[], slug: string, all: readonly string[]): string[] {
  const next = chosen.length === 0 ? [slug] : chosen.includes(slug) ? chosen.filter((s) => s !== slug) : all.filter((s) => s === slug || chosen.includes(s));
  return next.length === all.length ? [] : next;
}

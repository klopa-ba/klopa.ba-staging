import { LOST, type Channel } from "./orders";
import { sum } from "./reports";

/* The report of all shops for Admin. No database and no texts here. Money is in feninga.
   It counts like the report of one shop: only completed orders are sales, on the day when they were made. */

export const LOST_KINDS = LOST;
export type Count = { n: number; value: number };
export type Numbers = {
  /** Completed orders. */ done: Count; by: Record<Channel, Count>; /** The period before. */ was: Count; lost: Record<(typeof LOST_KINDS)[number], Count>;
  /** Orders of the period that are not finished yet. */ live: number; /** Pieces of food and drinks in completed orders. */ pieces: number;
  /** What the completed orders are made of. */ fees: number; cuts: number; /** Money of pickup and delivery that the staff confirmed in the period. */ paid: number;
};
export type ShopRow = Numbers & { id: string; slug: string; name: string; city: string; firm: string; firmId: string };

export function addUp(list: Numbers[]): Numbers {
  const add = (of: (x: Numbers) => Count): Count => ({ n: sum(list, (x) => of(x).n), value: sum(list, (x) => of(x).value) }), total = (of: (x: Numbers) => number) => sum(list, of);
  return {
    done: add((x) => x.done), was: add((x) => x.was), by: { tables: add((x) => x.by.tables), pickup: add((x) => x.by.pickup), delivery: add((x) => x.by.delivery) },
    lost: { rejected: add((x) => x.lost.rejected), unfulfilled: add((x) => x.lost.unfulfilled), cancelled: add((x) => x.lost.cancelled), noshow: add((x) => x.lost.noshow) },
    live: total((x) => x.live), pieces: total((x) => x.pieces), fees: total((x) => x.fees), cuts: total((x) => x.cuts), paid: total((x) => x.paid),
  };
}
export const lostOf = (x: Numbers) => sum(LOST_KINDS.map((k) => x.lost[k]), (c) => c.n);
/** Nothing happened in the period, so the row would only be zeros. */
export const isQuiet = (x: Numbers) => !x.done.n && !lostOf(x) && !x.live && !x.paid;
const byValue = (a: Numbers, b: Numbers) => b.done.value - a.done.value || b.done.n - a.done.n;
export const sortShops = (list: ShopRow[]) => [...list].sort((a, b) => byValue(a, b) || a.name.localeCompare(b.name));
/** Shops of one business together. The business is known by its id, because two may have the same name. */
export const byFirm = (list: ShopRow[]) => [...Map.groupBy(list, (s) => s.firmId)].map(([id, shops]) => ({ id, name: shops[0].firm, shops: shops.length, ...addUp(shops) })).sort((a, b) => byValue(a, b) || a.name.localeCompare(b.name));

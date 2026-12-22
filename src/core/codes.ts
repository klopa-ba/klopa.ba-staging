import { feeOf, type Zone } from "./delivery";

/* Promo codes. Each shop makes its own and pays for the discount. The browser uses these rules to show the price at once, the server uses them again before it saves. */

export const CODE_KINDS = ["percent", "amount", "delivery"] as const;
export type CodeKind = (typeof CODE_KINDS)[number];
/** "online": delivery and pickup. "venue": from a table. */
export const PLACES = ["online", "venue", "both"] as const;
export type Place = (typeof PLACES)[number];
export const CODE = /^[A-Z0-9ČĆŠŽĐ]{3,20}$/;
export const codeName = (x: string) => x.trim().toUpperCase();

/** What a guest may know about a code. `value` is feninga or hundredths of a percent, `most` the greatest discount of a percentage. */
export type Deal = { code: string; kind: CodeKind; value: number; min: number; most: number | null; place: Place; until: string | null; once: boolean; /** Only for guests with a loyalty card of the shop. */ loyal: boolean };

/** `channel` is "tables", "pickup" or "delivery". */
export const worksFor = (place: Place, channel: string) => place === "both" || place === (channel === "tables" ? "venue" : "online");
/** Why a code does not work for this cart. The name of a text, or null. */
export function dealProblem(d: Deal, food: number, channel: string) {
  if (!worksFor(d.place, channel)) return d.place === "venue" ? "promo.onlyVenue" as const : "promo.onlyOnline" as const;
  if (d.kind === "delivery" && channel !== "delivery") return "promo.onlyDelivery" as const;
  return food < d.min ? "promo.tooSmall" as const : null;
}
/** The discount in feninga, never more than the food. */
export function cutOf(d: Pick<Deal, "kind" | "value" | "most"> | null | undefined, food: number): number {
  if (!d || d.kind === "delivery") return 0;
  const cut = d.kind === "amount" ? d.value : Math.round((food * d.value) / 10_000);
  return Math.min(food, d.kind === "percent" && d.most !== null ? Math.min(d.most, cut) : cut);
}
/** The delivery with a code. The zone looks at the food before the discount. */
export const feeWith = (d: Pick<Deal, "kind"> | null | undefined, zone: Zone, food: number) => (d?.kind === "delivery" ? 0 : feeOf(zone, food));

export type CodeStatus = "on" | "off" | "ended" | "used";
export const codeStatus = (c: { active: boolean; until: string | null; limit: number | null; uses: number }, today: string): CodeStatus =>
  !c.active ? "off" : c.until !== null && c.until < today ? "ended" : c.limit !== null && c.uses >= c.limit ? "used" : "on";

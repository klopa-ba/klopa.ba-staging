import { type Deal, type Place } from "@/core/codes";
import { formatAmount, formatMoney } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";
import { dateText } from "./billing-text";
import type { IconName } from "./Icon";

/* How a promo code is written, for guests and for the shop. */

export const PLACE_ICON: Record<Place, IconName> = { online: "bike", venue: "table", both: "check" };
/** 1250 is "12,5". */
export const percentText = (value: number) => formatAmount(value).replace(/,?0+$/, "");
/** "10 % popusta" */
export function dealText(lang: Lang, d: Pick<Deal, "kind" | "value">) {
  const t = translator(lang);
  return d.kind === "delivery" ? t("promo.textDelivery") : d.kind === "percent" ? fill(t("promo.textPercent"), { n: percentText(d.value) }) : fill(t("promo.textAmount"), { n: formatMoney(d.value) });
}
/** "od 15,00 KM, najviše 5,00 KM, do 21.1.2027., jednom po kupcu" */
export function dealRules(lang: Lang, d: Deal) {
  const t = translator(lang);
  return [d.min > 0 && fill(t("promo.ruleMin"), { n: formatMoney(d.min) }), d.most !== null && fill(t("promo.ruleMax"), { n: formatMoney(d.most) }), d.until && fill(t("promo.ruleUntil"), { n: dateText(d.until) }), d.once && t("promo.ruleOnce"), d.loyal && t("promo.ruleLoyal")].filter(Boolean).join(", ");
}

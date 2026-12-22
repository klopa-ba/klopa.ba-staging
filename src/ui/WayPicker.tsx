"use client";
import type { Channel } from "@/core/orders";
import { translator, type Lang } from "@/i18n/texts";
import { setWay, useWay } from "./cart";
import { Choice } from "./Segment";

export type Way = Exclude<Channel, "tables">;
/** Delivery or pickup. The page of the shop and the cart remember the same choice. */
export function WayPicker({ lang, ways }: { lang: Lang; ways: Way[] }) {
  const t = translator(lang), way = useWay(ways);
  return ways.length > 1 && <div className="mix-service"><Choice label={t("cart.how")} chosen={way ?? ""} options={ways.map((w) => ({ id: w, text: t(`type.${w}`), icon: w === "delivery" ? "bike" : "bag" }))} onPick={(id) => setWay(id as Way)} /></div>;
}

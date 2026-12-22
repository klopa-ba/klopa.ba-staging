"use client";
import { useState } from "react";
import type { Area, Point } from "@/core/delivery";
import { fill, translator, type Lang } from "@/i18n/texts";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { StreetMap } from "./StreetMap";

/** Opens the map with the zones of a shop, and the address of the customer on it. */
export function ZonesMap({ lang, shop, area, pin }: { lang: Lang; shop: { name: string; city: string }; area: Pick<Area, "shop" | "rings">; pin?: Point | null }) {
  const t = translator(lang), [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn light" onClick={() => setOpen(true)}><Icon name="map" />{t("geo.view")}</button>
      {open && <Modal lang={lang} title={fill(t("map.zonesOf"), { n: shop.name })} wide onClose={() => setOpen(false)}><StreetMap lang={lang} label={t("geo.view")} city={shop.city} shop={area.shop} rings={area.rings} pin={pin} /></Modal>}
    </>
  );
}

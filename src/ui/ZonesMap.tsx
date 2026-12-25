import type { Area, Point } from "@/core/delivery";
import { fill, translator, type Lang } from "@/i18n/texts";
import { StreetMap } from "./StreetMap";

/** Shows the published zones and the customer's address inside the shop page. */
export function ZonesMap({ lang, shop, area, pin }: { lang: Lang; shop: { name: string; city: string }; area: Pick<Area, "shop" | "rings">; pin?: Point | null }) {
  const t = translator(lang);
  return (
    <div className="venue-zones-map">
      <StreetMap lang={lang} label={fill(t("map.zonesOf"), { n: shop.name })} city={shop.city} shop={area.shop} rings={area.rings} pin={pin} />
    </div>
  );
}

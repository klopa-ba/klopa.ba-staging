import { openZones } from "@/core/delivery";
import { pauseServiceAction } from "@/server/actions";
import { getArea } from "@/server/delivery";
import { openShop, type ShopProps } from "@/server/shop-page";
import { WorkTitle } from "@/ui/kit";
import { Toggle } from "@/ui/Toggle";
import { ZoneEditor, ZonePrices } from "@/ui/ZoneEditor";

export const instant = false; // private page: read fresh for each person

/** Where the shop delivers and what it costs. Only owners and managers. */
export default async function DeliveryPage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props, true), area = await getArea(me.id, shop.id), on = shop.services.includes("delivery");
  return (
    <>
      <WorkTitle title={t("biz.delivery")}>{on && <Toggle lang={lang} action={pauseServiceAction} fields={{ branch: shop.id, service: "delivery" }} on={!shop.paused.includes("delivery")} name={t("service.delivery")} yes="dash.running" no="book.paused" />}</WorkTitle>
      {!on ? <p className="notice amber spaced">{t("zone.off")}</p> : !openZones(area).length && <p className="notice amber spaced">{t("zone.noneOpen")}</p>}
      <div className="grid-2 wide-left">
        <ZoneEditor key={area.version} lang={lang} shop={{ id: shop.id, address: shop.address, city: shop.city_id, town: shop.city }} area={area} />
        <ZonePrices lang={lang} branch={shop.id} zones={area.zones} rings={area.rings} priced={area.priced} />
      </div>
    </>
  );
}

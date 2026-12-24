import { readServices } from "@/server/admin-shops";
import { readOffer } from "@/server/billing";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ServicesNowPanel } from "@/ui/ServicesNow";
import { ServiceSetup } from "@/ui/ServiceSetup";

export const instant = false; // private page: read fresh for each person

/** Admin publishes services after talking to the owner, or closes the shop's request. */
export default async function AdminServicesPage(props: ShopProps) {
  const { me, lang, shop } = await openShop(props), [now, offer] = await Promise.all([readServices(me.id, shop.id), readOffer(me.id, shop.id)]);
  return <div className="grid-2"><ServiceSetup lang={lang} branch={shop.id} now={now} offer={offer} admin /><div className="stack"><ServicesNowPanel lang={lang} now={now} offer={offer} people /></div></div>;
}

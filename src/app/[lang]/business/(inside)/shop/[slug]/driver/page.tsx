import { redirect } from "next/navigation";
import { readDeliveries } from "@/server/orders";
import { openShop, type ShopProps } from "@/server/shop-page";
import { DriverScreen } from "@/ui/DriverScreen";
import { Empty, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

export default async function DriverPage(props: ShopProps) {
  const { me, lang, t, shop, role, base } = await openShop(props);
  if (!shop.services.includes("delivery")) redirect(base);
  const data = await readDeliveries(me.id, shop.id);
  if (!data) redirect(base);
  if (!data.rules.screens.includes("driver")) {
    if (role !== "driver") redirect(base);
    return <><WorkTitle title={t("screen.driver")} /><Empty title={t("screen.driverOff")} text={t("screen.driverOffText")} /></>;
  }
  return <DriverScreen lang={lang} shop={{ id: shop.id, name: shop.name }} data={data} />;
}

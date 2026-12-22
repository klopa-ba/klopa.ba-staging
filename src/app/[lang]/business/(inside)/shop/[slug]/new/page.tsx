import Link from "next/link";
import { redirect } from "next/navigation";
import { canServe } from "@/core/accounts";
import { CHANNELS } from "@/core/orders";
import { localTime } from "@/core/hours";
import { readStaffCodes } from "@/server/codes";
import { delivers, getArea } from "@/server/delivery";
import { getDaily, getGroups, getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { readTables } from "@/server/tables";
import { Entry } from "@/ui/Entry";
import { Empty, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

/** The staff enters an order. */
export default async function NewOrderPage(props: ShopProps) {
  const { me, lang, t, shop, role, manages, base } = await openShop(props);
  const services = CHANNELS.filter((c) => shop.services.includes(c));
  if (!canServe(role) || !services.length) redirect(base);
  const [area, menu, daily, groups, tables, codes] = await Promise.all([getArea(me.id, shop.id), getMenu(me.id, shop.id), getDaily(me.id, shop.id), getGroups(me.id, shop.id), readTables(me.id, shop.id), readStaffCodes(me.id, shop.id)]), today = daily.filter((d) => d.weekdays!.includes(localTime(new Date()).weekday));
  const ways = services.filter((c) => (c === "tables" ? tables.length > 0 : c !== "delivery" || delivers(shop.services, area)));
  if (!ways.length || ![...today, ...menu.flatMap((c) => c.dishes)].some((d) => d.available)) return <><WorkTitle title={t("entry.title")} /><Empty title={t("entry.none")} text="">{manages && <Link className="btn" href={`${base}/${ways.length ? "menu" : "tables"}`}>{t(ways.length ? "shop.menu" : "table.title")}</Link>}</Empty></>;
  return <Entry lang={lang} branch={shop.id} menu={menu} daily={today} groups={groups} tables={tables.map(({ id, name, area }) => ({ id, name, area }))} services={ways} codes={codes} area={area} shop={{ name: shop.name, city: shop.city_id }} prep={shop.prep_minutes} orders={`${base}/orders`} />;
}

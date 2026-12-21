import Link from "next/link";
import { redirect } from "next/navigation";
import { canServe } from "@/core/accounts";
import { localTime } from "@/core/hours";
import { getDaily, getGroups, getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { readTables } from "@/server/tables";
import { Entry } from "@/ui/Entry";
import { Empty, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

/** The staff enters an order. */
export default async function NewOrderPage(props: ShopProps) {
  const { me, lang, t, shop, role, manages, base } = await openShop(props);
  if (!canServe(role) || !shop.services.includes("tables")) redirect(base);
  const [menu, daily, groups, tables] = await Promise.all([getMenu(me.id, shop.id), getDaily(me.id, shop.id), getGroups(me.id, shop.id), readTables(me.id, shop.id)]), today = daily.filter((d) => d.weekdays!.includes(localTime(new Date()).weekday));
  if (!tables.length || ![...today, ...menu.flatMap((c) => c.dishes)].some((d) => d.available)) return <><WorkTitle title={t("entry.title")} /><Empty title={t("entry.none")} text="">{manages && <Link className="btn" href={`${base}/${tables.length ? "menu" : "tables"}`}>{t(tables.length ? "shop.menu" : "table.title")}</Link>}</Empty></>;
  return <Entry lang={lang} branch={shop.id} menu={menu} daily={today} groups={groups} tables={tables.map(({ id, name, area }) => ({ id, name, area }))} orders={`${base}/orders`} />;
}

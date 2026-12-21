import { redirect } from "next/navigation";
import { formatMoney, plain } from "@/core/menu";
import { orderSearch } from "@/core/order-input";
import { fill, plural } from "@/i18n/texts";
import { searchOrders } from "@/server/orders";
import { openShop, type ShopProps } from "@/server/shop-page";
import { OrderList } from "@/ui/History";
import { WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

/** Every order ever made, to answer "what about my order from last week?". */
export default async function HistoryPage(props: ShopProps) {
  const { me, lang, t, shop, base } = await openShop(props), find = orderSearch.parse({ ...(await props.searchParams), city: "", shop: "" }), found = await searchOrders(me.id, shop.id, find, plain(find.q));
  if (!found) redirect(base);
  return <><WorkTitle title={t("hist.title")} sub={`${plural(lang, found.n, "orders")}. ${fill(t("hist.value"), { n: formatMoney(found.value) })}`} /><OrderList lang={lang} path={`${base}/history`} find={find} found={found} /></>;
}

import { redirect } from "next/navigation";
import { dayPlus, localTime } from "@/core/hours";
import { orderSearch } from "@/core/order-input";
import { searchOrders } from "@/server/orders";
import { openShop, type ShopProps } from "@/server/shop-page";
import { RecentOrders } from "@/ui/RecentOrders";

export const instant = false; // private page: read fresh for each person

/** The orders of today or yesterday, for a quick look from the phone. Everything older is in the history. */
export default async function RecentPage(props: ShopProps) {
  const { me, lang, shop, base } = await openShop(props), query = (await props.searchParams) ?? {}, today = localTime(new Date()).day, yesterday = query.day === "yesterday", day = yesterday ? dayPlus(today, -1) : today;
  const found = await searchOrders(me.id, shop.id, orderSearch.parse({ from: day, to: day, page: query.page }), "");
  if (!found) redirect(base);
  return <RecentOrders lang={lang} base={base} yesterday={yesterday} found={found} />;
}

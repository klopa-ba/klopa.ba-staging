import { redirect } from "next/navigation";
import { readBoard } from "@/server/orders";
import { openShop, type ShopProps } from "@/server/shop-page";
import { Board } from "@/ui/Board";

export const instant = false; // private page: read fresh for each person

/** Live orders and calls of the tables. Drivers do not see it. */
export default async function OrdersPage(props: ShopProps) {
  const { me, lang, shop, manages, base } = await openShop(props), data = await readBoard(me.id, shop.id);
  if (!data) redirect(base);
  return <Board lang={lang} shop={{ id: shop.id, name: shop.name }} data={data} manages={manages} recent={`${base}/recent`} />;
}

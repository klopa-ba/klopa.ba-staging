import { redirect } from "next/navigation";
import { readBoard } from "@/server/orders";
import { openShop, type ShopProps } from "@/server/shop-page";
import { StaffScreen } from "@/ui/Board";

export const instant = false; // private page: read fresh for each person

export default async function KitchenPage(props: ShopProps) {
  const { me, lang, shop, base } = await openShop(props), data = await readBoard(me.id, shop.id);
  if (!data?.rules.screens.includes("kitchen")) redirect(base);
  return <StaffScreen lang={lang} shop={{ id: shop.id, name: shop.name }} data={data} screen="kitchen" />;
}

import { getEditedMenu, getMenu, listFoods, oldPriceLimits } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { MenuEditor } from "@/ui/MenuEditor";

export const instant = false; // private page: read fresh for each person

export default async function MenuPage(props: ShopProps) {
  const { me, lang, shop, manages } = await openShop(props);
  // Waiters and the kitchen always see the menu that guests see, never the draft.
  if (!manages) return <MenuEditor lang={lang} branch={shop.id} manages={false} draft={false} previous={false} menu={await getMenu(me.id, shop.id)} groups={[]} foods={[]} limits={{}} />;
  const [{ draft, previous, menu, groups }, foods, limits] = await Promise.all([getEditedMenu(me.id, shop.id), listFoods(me.id), oldPriceLimits(me.id, shop.id)]);
  return <MenuEditor lang={lang} branch={shop.id} manages draft={draft} previous={Boolean(previous)} menu={menu} groups={groups} foods={foods} limits={limits} />;
}

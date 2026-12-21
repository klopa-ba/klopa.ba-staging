import Link from "next/link";
import { redirect } from "next/navigation";
import { getEditedMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { MenuView } from "@/ui/MenuView";

export const instant = false; // private page: read fresh for each person

/** The draft, exactly as guests would see it. */
export default async function PreviewPage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props, true), { draft, menu } = await getEditedMenu(me.id, shop.id), back = `/shop/${shop.slug}/menu`;
  if (!draft) redirect(back);
  return (
    <>
      <p><Link href={back} className="link">{t("app.back")}</Link></p>
      <h1>{t("draft.preview")}</h1>
      <p className="message">{t("draft.previewText")}</p>
      <div className="guest"><MenuView lang={lang} menu={menu.filter((c) => c.dishes.length)} /></div>
    </>
  );
}

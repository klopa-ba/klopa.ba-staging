import { guestLink } from "@/server/manage-shops";
import { openShop, type ShopProps } from "@/server/shop-page";
import { QrCard } from "@/ui/QrCard";
import { ShopTabs } from "@/ui/ShopTabs";

export const instant = false; // private page: read fresh for each person

export default async function QrPage(props: ShopProps) {
  const { lang, t, shop, manages } = await openShop(props), link = await guestLink(shop.slug);
  return (
    <>
      <ShopTabs lang={lang} shop={shop} manages={manages} active="/qr" />
      <h1>{t("shop.qr")}</h1>
      {link.includes("//localhost") && <p className="message error">{t("qr.local")}</p>}
      <QrCard lang={lang} name={shop.name} link={link} />
    </>
  );
}

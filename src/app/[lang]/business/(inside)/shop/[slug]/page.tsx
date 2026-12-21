import type { TextKey } from "@/i18n/texts";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ShopTabs } from "@/ui/ShopTabs";

export const instant = false; // private page: read fresh for each person

export default async function ShopPage(props: ShopProps) {
  const { lang, t, shop, role, manages } = await openShop(props);
  return (
    <>
      <ShopTabs lang={lang} shop={shop} manages={manages} active="" />
      <h1>{shop.name}</h1>
      {shop.status !== "active" && <p className="message error">{t("shop.waiting")}</p>}
      <div className="box">
        <p>{shop.address}, {shop.city} · {shop.phone}</p>
        <p>{t(`status.${shop.status}` as TextKey)}{role && ` · ${t("shops.role")}: ${t(`role.${role}`)}`}</p>
        <h2>{t("shops.services")}</h2>
        <ul className="pills">{shop.services.map((s) => <li key={s}>{t(`service.${s}` as TextKey)}</li>)}</ul>
      </div>
    </>
  );
}

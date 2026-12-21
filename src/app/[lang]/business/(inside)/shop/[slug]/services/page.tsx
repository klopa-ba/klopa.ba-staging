import { guestLink } from "@/server/manage-shops";
import { openShop, type ShopProps } from "@/server/shop-page";
import { Icon } from "@/ui/Icon";
import { Pill, SERVICE_ICON, WorkTitle } from "@/ui/kit";
import { QrCard } from "@/ui/QrCard";

export const instant = false; // private page: read fresh for each person

/** What the shop uses, and its link and QR code for guests. */
export default async function ServicesPage(props: ShopProps) {
  const { lang, t, shop } = await openShop(props), link = await guestLink(shop.slug);
  return (
    <>
      <WorkTitle title={t("services.title")} sub={t("services.text")}><a className="btn light" href={link} target="_blank" rel="noopener">{t("services.open")}</a></WorkTitle>
      <div className="grid-2">
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>{t("shops.services")}</h2>
          {shop.services.map((s) => <div key={s} className="list-line"><Icon name={SERVICE_ICON[s]} /><strong className="grow">{t(`service.${s}`)}</strong><Pill tone="green">{t("status.active")}</Pill></div>)}
          <div className="list-line"><Icon name="pin" /><span className="grow">{t("admin.visible")}</span><Pill>{t(shop.listed ? "services.market" : "shops.link")}</Pill></div>
          <p className="notice" style={{ marginTop: 12 }}>{t("services.ask")}</p>
        </section>
        <section className="panel stack"><h2>{t("shop.qr")}</h2><QrCard lang={lang} shop={shop} title={t("shop.menu")} text={t("qr.menuText")} link={link} /></section>
      </div>
    </>
  );
}

import { readServices } from "@/server/admin-shops";
import { guestLink } from "@/server/manage-shops";
import { openShop, type ShopProps } from "@/server/shop-page";
import { WorkTitle } from "@/ui/kit";
import { QrCard } from "@/ui/QrCard";
import { ServicesNowPanel } from "@/ui/ServicesNow";
import { ServiceSetup } from "@/ui/ServiceSetup";

export const instant = false; // private page: read fresh for each person

/** What the shop uses, the request for something else, and its link and QR code for guests. */
export default async function ServicesPage(props: ShopProps) {
  const { me, lang, t, shop, manages } = await openShop(props), [now, link] = await Promise.all([readServices(me.id, shop.id), guestLink(shop.slug)]);
  // Admin who looks as the shop sees the page without the form: a request has to come from the shop.
  return (
    <>
      <WorkTitle title={t("services.title")} sub={t("services.text")}>{shop.status === "active" && <a className="btn light" href={link} target="_blank" rel="noopener">{t("services.open")}</a>}</WorkTitle>
      <div className="grid-2">
        <div className="stack">{manages && !props.as && <ServiceSetup lang={lang} branch={shop.id} now={now} />}<ServicesNowPanel lang={lang} now={now} /></div>
        <section className="panel stack"><h2>{t("shop.qr")}</h2><QrCard lang={lang} shop={shop} title={t("shop.menu")} text={t("qr.menuText")} link={link} /></section>
      </div>
    </>
  );
}

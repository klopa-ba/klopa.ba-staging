import { readServices } from "@/server/admin-shops";
import { takesOrders } from "@/core/find";
import { SCREENS } from "@/core/orders";
import { screensAction } from "@/server/actions";
import { readOffer } from "@/server/billing";
import { guestLink } from "@/server/manage-shops";
import { getOrderRules } from "@/server/orders";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { WorkTitle } from "@/ui/kit";
import { QrCard } from "@/ui/QrCard";
import { ServicesNowPanel } from "@/ui/ServicesNow";
import { ServiceSetup } from "@/ui/ServiceSetup";

export const instant = false; // private page: read fresh for each person

/** What the shop uses, the request for something else, and its link and QR code for guests. */
export default async function ServicesPage(props: ShopProps) {
  const { me, lang, t, shop, manages } = await openShop(props), [now, link, offer] = await Promise.all([readServices(me.id, shop.id), guestLink(shop.slug), readOffer(me.id, shop.id)]);
  const sells = manages && takesOrders(shop), rules = sells ? await getOrderRules(me.id, shop.id) : null;
  // Admin who looks as the shop sees the page without the form: a request has to come from the shop.
  return (
    <>
      <WorkTitle title={t("services.title")} sub={t("services.text")}>{shop.status === "active" && <a className="btn light" href={link} target="_blank" rel="noopener">{t("services.open")}</a>}</WorkTitle>
      <div className="grid-2">
        <div className="stack">{manages && !props.as && <ServiceSetup lang={lang} branch={shop.id} now={now} offer={offer} />}<ServicesNowPanel lang={lang} now={now} offer={offer} people={manages} />
          {rules && (
            <section className="panel stack">
              <div><h2>{t("screen.title")}</h2><p className="sm muted">{t("screen.sub")}</p></div>
              <ActionForm lang={lang} action={screensAction} button="shop.save" keep><input type="hidden" name="branch" value={shop.id} /><Checks label={t("screen.title")} name="screens" chosen={rules.screens} options={SCREENS.filter((s) => s === "kitchen" || shop.services.includes(s === "driver" ? "delivery" : "tables")).map((s) => ({ id: s, text: t(`screen.${s}`) }))} /></ActionForm>
            </section>
          )}
        </div>
        <section className="panel stack"><h2>{t("shop.qr")}</h2><QrCard lang={lang} shop={shop} title={t("shop.menu")} text={t("qr.menuText")} link={link} /></section>
      </div>
    </>
  );
}

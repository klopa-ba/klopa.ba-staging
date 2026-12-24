import { localTime } from "@/core/hours";
import { addClosedDayAction, lateAction, removeClosedDayAction, saveDetailsAction } from "@/server/actions";
import { takesOrders } from "@/core/find";
import { guestLink, readKinds } from "@/server/manage-shops";
import { getCover, getHours } from "@/server/menu";
import { getOrderRules } from "@/server/orders";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { ActionForm } from "@/ui/ActionForm";
import { CoverForm } from "@/ui/CoverForm";
import { DetailFields, Field } from "@/ui/Field";
import { KindsForm } from "@/ui/KindsForm";
import { HoursForm } from "@/ui/HoursForm";
import { WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

export default async function SettingsPage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props, true), [{ hours, closedDays }, cover, link, kinds] = await Promise.all([getHours(me.id, shop.id), getCover(me.id, shop.id), guestLink(shop.slug), readKinds(me.id, shop.id)]);
  const tables = shop.services.includes("tables"), pickup = shop.services.includes("pickup"), delivery = shop.services.includes("delivery"), rules = tables || pickup || delivery ? await getOrderRules(me.id, shop.id) : null;
  const branch = <input type="hidden" name="branch" value={shop.id} />;
  return (
    <>
      <WorkTitle title={t("shop.settings")} sub={t("shop.settingsText")}>{shop.status === "active" && <a className="btn light small" href={link} target="_blank" rel="noopener">{t("services.open")}</a>}</WorkTitle>
      <div className="grid-2 settings">
        <div className="stack">
          <section className="panel stack"><h2>{t("shop.info")}</h2><ActionForm lang={lang} action={saveDetailsAction} button="shop.save" keep>{branch}<DetailFields lang={lang} shop={shop} />{takesOrders(shop) && <Field label={t("shop.prep")} name="prep_minutes" type="number" min={5} max={120} defaultValue={kinds.prep_minutes} />}</ActionForm></section>
          <section className="panel stack"><div><h2>{t("kinds.title")}</h2><p className="sm muted">{t("data.typesText")}</p></div><KindsForm lang={lang} branch={shop.id} kinds={kinds} /></section>
          <section className="panel stack"><h2>{t("photo.cover")}</h2><CoverForm lang={lang} branch={shop.id} photo={cover} /></section>
        </div>
        <div className="stack">
          {rules && (tables || pickup) && <section className="panel stack"><div><h2>{t("wait.title")}</h2><p className="sm muted">{t("wait.sub")}</p></div><ActionForm lang={lang} action={lateAction} button="shop.save" keep>{branch}<div className="field-row">{tables && <Field label={t("wait.table")} name="late_order" type="number" min={6} max={120} defaultValue={rules.late_minutes} />}{pickup && <Field label={t("wait.pickup")} name="late_pickup" type="number" min={6} max={120} defaultValue={rules.pickup_minutes} />}</div>{delivery && <p className="sm muted">{t("wait.delivery")}</p>}</ActionForm></section>}
          <section className="panel stack"><h2>{t("hours.title")}</h2><HoursForm lang={lang} branch={shop.id} hours={hours} /></section>
          <section className="panel stack">
            <h2>{t("hours.closedDays")}</h2>
            <div>
              {closedDays.map((c) => <div key={c.day} className="list-line"><strong className="num">{c.day.split("-").reverse().join(".")}.</strong><span className="grow">{c.label}</span><ActionButton lang={lang} action={removeClosedDayAction} fields={{ branch: shop.id, day: c.day }} label="hours.remove" about={c.day} icon="trash" small /></div>)}
              {!closedDays.length && <p className="muted sm">{t("hours.noDays")}</p>}
            </div>
            <ActionForm lang={lang} action={addClosedDayAction} button="hours.add" look="light">
              {branch}
              <div className="field-row"><Field label={t("hours.day")} type="date" name="day" min={localTime(new Date()).day} /><Field label={t("hours.label")} name="label" maxLength={60} required={false} /></div>
            </ActionForm>
          </section>
        </div>
      </div>
    </>
  );
}

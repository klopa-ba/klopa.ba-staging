import Link from "next/link";
import { fill, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { saveKlopaAction, saveRulesAction, switchSettingAction, switchVatAction } from "@/server/actions";
import { readKlopa } from "@/server/billing";
import { readSettings } from "@/server/settings";
import { ActionForm } from "@/ui/ActionForm";
import { Field } from "@/ui/Field";
import { Icon } from "@/ui/Icon";
import { WorkTitle } from "@/ui/kit";
import { Toggle } from "@/ui/Toggle";

export const instant = false; // private page: read fresh for each person

/** Klopa's company for the invoices, VAT, and rules and switches for the whole platform. */
export default async function SettingsPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), [s, c] = await Promise.all([readSettings(me.id), readKlopa(me.id)]);
  return (
    <>
      <WorkTitle title={t("plat.title")} />
      <div className="grid-2 settings">
        <div className="stack">
        <section className="panel stack">
          <div><h2>{t("plat.company")}</h2><p className="sm muted">{t("plat.companySub")}</p></div>
          <ActionForm lang={lang} action={saveKlopaAction} button="shop.save" keep>
            <Field label={t("crm.company")} name="name" defaultValue={c.name} minLength={2} maxLength={80} />
            <Field label={t("shop.address")} name="address" defaultValue={c.address} maxLength={100} required={false} />
            <div className="field-row"><Field label={t("crm.jib")} name="jib" defaultValue={c.jib} inputMode="numeric" maxLength={20} required={false} /><Field label={t("crm.vatNo")} name="vat_no" defaultValue={c.vat_no} inputMode="numeric" maxLength={20} required={false} /></div>
            <div className="field-row"><Field label={t("inv.account")} name="account" defaultValue={c.account} maxLength={40} required={false} /><Field label={t("plat.bank")} name="bank" defaultValue={c.bank} maxLength={60} required={false} /></div>
            <div className="field-row"><Field label={t("crm.email")} name="email" type="email" defaultValue={c.email} maxLength={120} required={false} /><Field label={t("plat.dueDays")} name="due_days" type="number" min={1} max={90} defaultValue={c.due_days} /></div>
          </ActionForm>
        </section>
        <section className="panel"><h2>{t("plat.vat")}</h2><div className="toggle-line"><div><p>{fill(t("plat.vatOn"), { n: c.vat_rate })}</p><small>{t("plat.vatNote")}</small></div><Toggle lang={lang} action={switchVatAction} fields={{}} on={c.vat_on} name={fill(t("plat.vatOn"), { n: c.vat_rate })} yes="plat.on" no="plat.off" /></div></section>
        </div>
        <div className="stack">
        <section className="panel stack">
          <div><h2>{t("plat.rules")}</h2><p className="sm muted">{t("plat.rulesText")}</p></div>
          <ActionForm lang={lang} action={saveRulesAction} button="shop.save" keep>
            <div className="field-row"><Field label={t("plat.radius")} hint={t("plat.radiusHint")} name="radius_km" type="number" min={1} max={50} defaultValue={s.radius_km} /><Field label={t("plat.late")} name="late_minutes" type="number" min={5} max={120} defaultValue={s.late_minutes} /></div>
            <div className="field-row"><Field label={t("plat.noShow")} name="no_show_limit" type="number" min={1} max={20} defaultValue={s.no_show_limit} /></div>
          </ActionForm>
        </section>
        <section className="panel row between wrap"><div className="grow"><h2>{t("adm.plans")}</h2><p className="sm muted">{t("plans.link")}</p></div><Link className="btn light" href="/plans"><Icon name="percent" />{t("adm.open")}</Link></section>
        <section className="panel">
          <h2>{t("plat.options")}</h2>
          {(["approve_new", "english"] as const).map((name) => <div key={name} className="toggle-line"><div><p>{t(`plat.${name}`)}</p><small>{t(`plat.${name}Text`)}</small></div><Toggle lang={lang} action={switchSettingAction} fields={{ name }} on={s[name]} name={t(`plat.${name}`)} yes="plat.on" no="plat.off" /></div>)}
        </section>
        </div>
      </div>
    </>
  );
}

import { packageOf, PAID_SERVICES, COMING } from "@/core/billing";
import { formatAmount } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { savePriceListAction } from "@/server/actions";
import { readAllPlans } from "@/server/billing";
import { ActionForm } from "@/ui/ActionForm";
import { Field } from "@/ui/Field";
import { WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

/** The price list: three packages, single services and the free months at the start. */
export default async function PlansPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), { plans, prices, settings } = await readAllPlans(me.id);
  const money = { inputMode: "decimal", maxLength: 8, autoComplete: "off" } as const, users = (id: string) => plans.filter((p) => p.status === "active" && packageOf(p.lines) === id).length;
  return (
    <>
      <WorkTitle title={t("adm.plans")} sub={t("plans.sub")} />
      <ActionForm lang={lang} action={savePriceListAction} button="shop.save" className="stack" keep>
        <input type="hidden" name="ids" value={prices.packages.map((p) => p.id).join()} />
        <div className="plans">{prices.packages.map((p) => (
          <section key={p.id} className="plan stack tight">
            <div className="field-row"><Field label={t("cat.nameBs")} name={`${p.id}-name`} defaultValue={p.name_bs} maxLength={40} /><Field label={t("cat.nameEn")} name={`${p.id}-name_en`} defaultValue={p.name_en} maxLength={40} required={false} /></div>
            <Field label={`${t("plans.price")} (KM)`} name={`${p.id}-price`} defaultValue={formatAmount(p.price)} {...money} />
            <fieldset className="stack tight"><legend className="label">{t("plans.inside")}</legend>{PAID_SERVICES.map((s) => <label key={s} className="check"><input type="checkbox" name="inside" value={`${p.id}:${s}`} defaultChecked={p.services.includes(s)} disabled={s === "menu"} />{t(`svc.${s}`)}{COMING.includes(s) && <small className="muted">({t("sub.coming").toLowerCase()})</small>}</label>)}</fieldset>
            <small>{fill(t("plans.users"), { n: plural(lang, users(p.id), "shops") })}</small>
          </section>
        ))}</div>
        <section className="panel stack">
          <div><h2>{t("sub.single")}</h2><p className="sm muted">{t("plans.singleSub")}</p></div>
          <div className="price-grid two">{PAID_SERVICES.map((s) => [<label key={s} htmlFor={`svc-${s}`}>{t(`svc.${s}`)}</label>, <input key={`${s}i`} id={`svc-${s}`} className="input num" name={`svc-${s}`} defaultValue={formatAmount(prices.services[s])} required {...money} />])}</div>
          <Field label={t("plat.freeMonths")} name="free_months" type="number" min={0} max={24} defaultValue={settings.free_months} />
        </section>
        <p className="notice">{t("plans.rule")}</p>
      </ActionForm>
    </>
  );
}

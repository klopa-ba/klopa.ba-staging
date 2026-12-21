import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { saveRulesAction, switchSettingAction } from "@/server/actions";
import { readSettings } from "@/server/settings";
import { ActionForm } from "@/ui/ActionForm";
import { Field } from "@/ui/Field";
import { WorkTitle } from "@/ui/kit";
import { Toggle } from "@/ui/Toggle";

export const instant = false; // private page: read fresh for each person

/** Rules and switches for the whole platform. Prices, VAT and Klopa's company come with the invoices. */
export default async function SettingsPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), s = await readSettings(me.id);
  return (
    <>
      <WorkTitle title={t("plat.title")} />
      <div className="grid-2">
        <section className="panel stack">
          <div><h2>{t("plat.rules")}</h2><p className="sm muted">{t("plat.rulesText")}</p></div>
          <ActionForm lang={lang} action={saveRulesAction} button="shop.save" keep>
            <div className="field-row"><Field label={t("plat.radius")} hint={t("plat.radiusHint")} name="radius_km" type="number" min={1} max={50} defaultValue={s.radius_km} /><Field label={t("plat.late")} name="late_minutes" type="number" min={5} max={120} defaultValue={s.late_minutes} /></div>
            <div className="field-row"><Field label={t("plat.noShow")} name="no_show_limit" type="number" min={1} max={20} defaultValue={s.no_show_limit} /></div>
          </ActionForm>
        </section>
        <section className="panel">
          <h2>{t("plat.options")}</h2>
          {(["approve_new", "english"] as const).map((name) => <div key={name} className="toggle-line"><div><p>{t(`plat.${name}`)}</p><small>{t(`plat.${name}Text`)}</small></div><Toggle lang={lang} action={switchSettingAction} fields={{ name }} on={s[name]} name={t(`plat.${name}`)} yes="plat.on" no="plat.off" /></div>)}
        </section>
      </div>
    </>
  );
}

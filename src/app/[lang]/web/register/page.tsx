import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { formatMoney } from "@/core/menu";
import { SERVICES } from "@/core/shop";
import { fill, translator, type Lang } from "@/i18n/texts";
import { applyAction } from "@/server/actions";
import { applicationChoices } from "@/server/applications";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { Field, Select, TextField } from "@/ui/Field";
import { SiteFrame } from "@/ui/frames";
import { say } from "@/ui/kit";

type Props = { params: Promise<{ lang: Lang }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang)("foot.partner") });

export default async function RegisterPage({ params }: Props) {
  const { lang } = await params, t = translator(lang);
  return (
    <SiteFrame lang={lang}>
      <div className="page narrow">
        <header className="page-title"><h1>{t("apply.title")}</h1><p className="muted">{t("apply.how")}</p></header>
        <p className="notice amber" style={{ marginBottom: 16 }}>{t("apply.test")}</p>
        <Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Form lang={lang} /></Suspense>
      </div>
    </SiteFrame>
  );
}

async function Form({ lang }: { lang: Lang }) {
  await connection();
  const t = translator(lang), { cities, types, from, months } = await applicationChoices();
  return (
    <>
    {from !== null && <p className="notice" style={{ marginBottom: 16 }}>{fill(t("partner.sub"), { m: months, s: formatMoney(from) })}</p>}
    <section className="panel">
      <ActionForm lang={lang} action={applyAction} button="apply.send">
        <div className="field-row">
          <Field label={t("shop.name")} name="name" minLength={2} maxLength={60} />
          <Field label={t("apply.owner")} name="owner" minLength={2} maxLength={60} autoComplete="name" />
          <Field label={t("shop.phone")} name="phone" type="tel" maxLength={20} autoComplete="tel" />
        </div>
        <p className="sm muted">{t("apply.phoneHint")}</p>
        <div className="field-row">
          <Select label={t("admin.city")} name="city">{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Field label={t("shop.address")} name="address" minLength={4} maxLength={100} />
          <Field label={t("apply.company")} name="company" maxLength={80} required={false} />
        </div>
        <Checks label={t("admin.types")} name="types" look="grid" options={types.map((x) => ({ id: x.id, text: say(lang, x) }))} />
        <TextField label={t("apply.description")} name="description" maxLength={300} />
        <Checks label={t("apply.services")} name="services" look="tiles" chosen={["menu"]} options={SERVICES.map((s) => ({ id: s, text: t(`service.${s}`) }))} />
        <Select label={t("admin.visible")} name="listed" defaultValue="on"><option value="on">{t("services.market")}</option><option value="">{t("shops.link")}</option></Select>
        <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
        <p className="sm muted">{t("apply.privacy")}</p>
      </ActionForm>
    </section>
    </>
  );
}

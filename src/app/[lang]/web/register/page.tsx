import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { SERVICES } from "@/core/shop";
import { translator, type Lang } from "@/i18n/texts";
import { applyAction } from "@/server/actions";
import { applicationChoices } from "@/server/applications";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { Field, TextField } from "@/ui/Field";
import { PortalFrame } from "@/ui/PortalFrame";

type Props = { params: Promise<{ lang: Lang }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang)("apply.title") });

export default async function RegisterPage({ params }: Props) {
  const { lang } = await params, t = translator(lang);
  return (
    <PortalFrame lang={lang}>
      <p><Link href="/" className="link">{t("app.back")}</Link></p>
      <h1>{t("apply.title")}</h1>
      <p>{t("apply.how")}</p>
      <p className="message">{t("apply.test")}</p>
      <Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Form lang={lang} /></Suspense>
    </PortalFrame>
  );
}

async function Form({ lang }: { lang: Lang }) {
  await connection();
  const t = translator(lang), { cities, types } = await applicationChoices();
  return (
    <div className="box">
      <ActionForm lang={lang} action={applyAction} button="apply.send">
        <Field label={t("shop.name")} name="name" minLength={2} maxLength={60} />
        <Field label={t("apply.owner")} name="owner" minLength={2} maxLength={60} autoComplete="name" />
        <Field label={t("shop.phone")} hint={t("apply.phoneHint")} name="phone" type="tel" maxLength={20} autoComplete="tel" />
        <label className="field"><span>{t("admin.city")}</span><select name="city">{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <Field label={t("shop.address")} name="address" minLength={4} maxLength={100} />
        <Field label={t("apply.company")} name="company" maxLength={80} required={false} />
        <Checks label={t("admin.types")} name="types" options={types.map((x) => ({ id: x.id, text: lang === "en" ? x.name_en : x.name_bs }))} />
        <Checks label={t("apply.services")} name="services" chosen={["menu"]} options={SERVICES.map((s) => ({ id: s, text: t(`service.${s}`) }))} />
        <TextField label={t("apply.description")} name="description" maxLength={300} />
        <label className="check"><input type="checkbox" name="listed" defaultChecked />{t("admin.listed")}</label>
        <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
        <p className="muted">{t("apply.privacy")}</p>
      </ActionForm>
    </div>
  );
}

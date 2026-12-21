import Link from "next/link";
import { SERVICES } from "@/core/shop";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { createShopAction } from "@/server/actions";
import { newShopChoices } from "@/server/manage-shops";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { DetailFields, Field } from "@/ui/Field";

export const instant = false; // private page: read fresh for each person

export default async function NewShopPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), { cities, types, businesses } = await newShopChoices(me.id);
  return (
    <>
      <p><Link href="/" className="link">{t("app.back")}</Link></p>
      <h1>{t("admin.add")}</h1>
      <div className="box">
        <ActionForm lang={lang} action={createShopAction} button="admin.create">
          <label className="field">
            <span>{t("admin.business")}</span>
            <select name="business"><option value="">{t("admin.newBusiness")}</option>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </label>
          <div className="new-business">
            <Field label={t("admin.company")} name="company" maxLength={80} required={false} />
            <Field label={t("admin.owner")} name="owner" maxLength={60} required={false} />
            <Field label={t("sign.username")} hint={t("accounts.usernameHint")} name="username" maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} required={false} />
            <Field label={t("sign.password")} hint={t("accounts.passwordHint")} name="password" type="password" autoComplete="new-password" required={false} />
            <p className="muted">{t("admin.ownerHint")}</p>
          </div>
          <DetailFields lang={lang} />
          <label className="field"><span>{t("admin.city")}</span><select name="city">{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <Checks label={t("admin.types")} name="types" options={types.map((x) => ({ id: x.id, text: lang === "en" ? x.name_en : x.name_bs }))} />
          <Checks label={t("shops.services")} name="services" chosen={["menu"]} options={SERVICES.map((s) => ({ id: s, text: t(`service.${s}`) }))} />
          <label className="check"><input type="checkbox" name="listed" />{t("admin.listed")}</label>
        </ActionForm>
      </div>
    </>
  );
}

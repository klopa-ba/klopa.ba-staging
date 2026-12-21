import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { SERVICES } from "@/core/shop";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { createShopAction } from "@/server/actions";
import { getApplication, suggestPassword } from "@/server/applications";
import { newShopChoices } from "@/server/manage-shops";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { DetailFields, Field } from "@/ui/Field";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ application?: string }> };

/** An empty form, or one filled in from an application. */
export default async function NewShopPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), { cities, types, businesses } = await newShopChoices(me.id);
  const id = (await searchParams).application, a = id && z.uuid().safeParse(id).success ? await getApplication(me.id, id) : null;
  if (id && !a) notFound(); // unknown, or already decided
  return (
    <>
      <p><Link href={a ? "/applications" : "/"} className="link">{t("app.back")}</Link></p>
      <h1>{a ? `${t("apply.accept")}: ${a.name}` : t("admin.add")}</h1>
      {a && <p>{t("apply.check")}</p>}
      <div className="box">
        <ActionForm lang={lang} action={createShopAction} button="admin.create">
          {a && <input type="hidden" name="application" value={a.id} />}
          <label className="field">
            <span>{t("admin.business")}</span>
            <select name="business"><option value="">{t("admin.newBusiness")}</option>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </label>
          <div className="new-business">
            <Field label={t("admin.company")} name="company" defaultValue={a ? a.company || a.name : undefined} maxLength={80} required={false} />
            <Field label={t("admin.owner")} name="owner" defaultValue={a?.owner} maxLength={60} required={false} />
            <Field label={t("sign.username")} hint={t("accounts.usernameHint")} name="username" defaultValue={a?.username} maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} required={false} />
            <Field label={t("sign.password")} hint={t("accounts.passwordHint")} name="password" defaultValue={suggestPassword()} maxLength={128} autoComplete="off" autoCapitalize="none" spellCheck={false} required={false} />
            <p className="muted">{t("admin.ownerHint")}</p>
          </div>
          <DetailFields lang={lang} shop={a ? { ...a, description_bs: a.description, description_en: "" } : undefined} />
          <label className="field"><span>{t("admin.city")}</span><select name="city" defaultValue={a?.city_id}>{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <Checks label={t("admin.types")} name="types" chosen={a?.types} options={types.map((x) => ({ id: x.id, text: lang === "en" ? x.name_en : x.name_bs }))} />
          <Checks label={t("shops.services")} name="services" chosen={a?.services ?? ["menu"]} options={SERVICES.map((s) => ({ id: s, text: t(`service.${s}`) }))} />
          <label className="check"><input type="checkbox" name="listed" defaultChecked={a?.listed} />{t("admin.listed")}</label>
        </ActionForm>
      </div>
    </>
  );
}

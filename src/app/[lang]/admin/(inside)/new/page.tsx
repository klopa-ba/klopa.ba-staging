import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { formatMoney } from "@/core/menu";
import { SERVICES } from "@/core/shop";
import { fill, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { createShopAction } from "@/server/actions";
import { getApplication, suggestPassword } from "@/server/applications";
import { newShopChoices } from "@/server/manage-shops";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { DetailFields, Field, Select } from "@/ui/Field";
import { Icon } from "@/ui/Icon";
import { say, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ application?: string }> };

/** An empty form, or one filled in from an application. */
export default async function NewShopPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), { cities, types, businesses, packages, months } = await newShopChoices(me.id);
  const id = (await searchParams).application, a = id && z.uuid().safeParse(id).success ? await getApplication(me.id, id) : null;
  if (id && !a) notFound(); // unknown, or already decided
  return (
    <>
      <Link href={a ? "/applications" : "/shops"} className="back"><Icon name="back" />{t(a ? "apply.list" : "shops.objects")}</Link>
      <WorkTitle title={a ? `${t("apply.accept")}: ${a.name}` : t("admin.add")} sub={a ? t("apply.check") : undefined} />
      <section className="panel narrow">
        <ActionForm lang={lang} action={createShopAction} button="admin.create">
          {a && <input type="hidden" name="application" value={a.id} />}
          <Select label={t("admin.business")} name="business"><option value="">{t("admin.newBusiness")}</option>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
          <div className="new-business">
            <div className="field-row">
              <Field label={t("admin.company")} name="company" defaultValue={a ? a.company || a.name : undefined} maxLength={80} required={false} />
              <Field label={t("admin.owner")} name="owner" defaultValue={a?.owner} maxLength={60} required={false} />
            </div>
            <div className="field-row">
              <Field label={t("sign.username")} hint={t("accounts.usernameHint")} name="username" defaultValue={a?.username} maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} required={false} />
              <Field label={t("sign.password")} hint={t("accounts.passwordHint")} name="password" defaultValue={suggestPassword()} maxLength={128} autoComplete="off" autoCapitalize="none" spellCheck={false} required={false} />
            </div>
            <p className="notice amber">{t("admin.ownerHint")}</p>
          </div>
          <Select label={t("admin.city")} name="city" defaultValue={a?.city_id}>{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <DetailFields lang={lang} shop={a ? { ...a, description_bs: a.description, description_en: "" } : undefined} />
          <Checks label={t("admin.types")} name="types" look="grid" chosen={a?.types} options={types.map((x) => ({ id: x.id, text: say(lang, x) }))} />
          <Checks label={t("shops.services")} name="services" look="tiles" chosen={a?.services ?? ["menu"]} options={SERVICES.map((s) => ({ id: s, text: t(`service.${s}`) }))} />
          <Select label={t("setup.price")} name="package" hint={`${t("setup.onlyBookings")} ${fill(t("plan.freeMonths"), { n: months })}.`}><option value="">{t("sub.custom")}</option>{packages.map((p) => <option key={p.id} value={p.id}>{say(lang, p)}, {formatMoney(p.price)}/{t("inv.perMonth")}</option>)}</Select>
          <label className="check"><input type="checkbox" name="listed" defaultChecked={a?.listed} />{t("admin.listed")}</label>
        </ActionForm>
      </section>
    </>
  );
}

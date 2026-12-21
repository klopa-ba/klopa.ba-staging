import Link from "next/link";
import { notFound } from "next/navigation";
import { SERVICES, STATUSES } from "@/core/shop";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { setOwnerPasswordAction, setServicesAction, setStatusAction } from "@/server/actions";
import { guestLink, shopForAdmin } from "@/server/manage-shops";
import { getMyShop } from "@/server/my-shops";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { Field } from "@/ui/Field";
import { QrCard } from "@/ui/QrCard";

export const instant = false; // private page: read fresh for each person

export default async function AdminShopPage({ params }: { params: Promise<{ lang: Lang; slug: string }> }) {
  const me = await requireAdmin(), { lang, slug } = await params, t = translator(lang), shop = await getMyShop(me.id, slug);
  if (!shop) notFound();
  const { owners, hasMenu, hasHours } = await shopForAdmin(me.id, shop.id), link = await guestLink(slug);
  const missing = [!hasMenu && t("shop.menu"), !hasHours && t("hours.title")].filter(Boolean).join(", ");
  const branch = <input type="hidden" name="branch" value={shop.id} />;
  return (
    <>
      <p><Link href="/" className="link">{t("app.back")}</Link></p>
      <h1>{shop.name}</h1>
      <p className="muted">{shop.address}, {shop.city} · {shop.phone}</p>
      <p className={missing ? "message error" : "message"}>{missing ? `${t("admin.missing")}: ${missing}` : t("admin.ready")}</p>
      <section className="box">
        <ActionForm lang={lang} action={setStatusAction} button="admin.saveStatus" keep>
          {branch}
          <label className="field">
            <span>{t("admin.filter")}</span>
            <select name="status" defaultValue={shop.status}>{STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}</select>
          </label>
          <label className="check"><input type="checkbox" name="listed" defaultChecked={shop.listed} />{t("admin.listed")}</label>
        </ActionForm>
      </section>
      <section className="box">
        <ActionForm lang={lang} action={setServicesAction} button="admin.saveServices" keep>
          {branch}
          <Checks label={t("shops.services")} name="services" chosen={shop.services} options={SERVICES.map((s) => ({ id: s, text: t(`service.${s}`) }))} />
        </ActionForm>
      </section>
      <section className="box">
        <h2>{t("admin.owners")}</h2>
        {owners.map((o) => (
          <details key={o.id}>
            <summary>{o.name} ({o.username})</summary>
            <ActionForm lang={lang} action={setOwnerPasswordAction} button="accounts.setPassword" quiet>
              <input type="hidden" name="user" value={o.id} />
              <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
            </ActionForm>
          </details>
        ))}
      </section>
      <h2>{t("shop.qr")}</h2>
      {link.includes("//localhost") && <p className="message error">{t("qr.local")}</p>}
      <QrCard lang={lang} name={shop.name} link={link} />
    </>
  );
}

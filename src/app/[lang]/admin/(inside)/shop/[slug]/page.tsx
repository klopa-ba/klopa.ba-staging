import Link from "next/link";
import { notFound } from "next/navigation";
import { SERVICES } from "@/core/shop";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { setOwnerPasswordAction, setServicesAction, setStatusAction } from "@/server/actions";
import { guestLink, shopForAdmin } from "@/server/manage-shops";
import { getMyShop } from "@/server/my-shops";
import { ActionButton } from "@/ui/ActionButton";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { Field, Select } from "@/ui/Field";
import { Icon } from "@/ui/Icon";
import { Pill, say, STATUS_TONE, VenueLogo } from "@/ui/kit";
import { QrCard } from "@/ui/QrCard";

export const instant = false; // private page: read fresh for each person

/** The next possible status with its button, as in the prototype. */
const NEXT: Record<string, [string, TextKey, string][]> = {
  pending: [["active", "admin.approve", "green"], ["rejected", "admin.reject", "danger"]],
  active: [["suspended", "admin.suspend", "danger"]],
  suspended: [["active", "admin.reactivate", "green"]],
  rejected: [["active", "admin.approve", "green"]],
};

export default async function AdminShopPage({ params }: { params: Promise<{ lang: Lang; slug: string }> }) {
  const me = await requireAdmin(), { lang, slug } = await params, t = translator(lang), shop = await getMyShop(me.id, slug);
  if (!shop) notFound();
  const { owners, hasMenu, hasHours } = await shopForAdmin(me.id, shop.id), link = await guestLink(slug), branch = <input type="hidden" name="branch" value={shop.id} />;
  const steps: [TextKey, boolean][] = [["shop.menu", hasMenu], ["hours.title", hasHours], ["dash.description", Boolean(shop.description_bs)]];
  return (
    <>
      <Link href="/" className="back"><Icon name="back" />{t("shops.objects")}</Link>
      <header className="shop-head">
        <VenueLogo shop={shop} />
        <div className="grow"><h1>{shop.name}</h1><p>{shop.types.map((x) => say(lang, x)).join(", ")}, {shop.city}</p></div>
        <div className="row wrap">
          <Pill tone={STATUS_TONE[shop.status]}>{t(`status.${shop.status}` as TextKey)}</Pill>
          {NEXT[shop.status].map(([status, label, look]) => <ActionButton key={status} lang={lang} action={setStatusAction} fields={{ branch: shop.id, status, ...(shop.listed ? { listed: "on" } : {}) }} label={label} look={`${look} small`} ask={{ title: `${t(label)}: ${shop.name}`, text: t("admin.statusAsk"), look }} />)}
          {shop.status === "active" && <a className="btn light small" href={link} target="_blank" rel="noopener">{t("services.open")}</a>}
        </div>
      </header>
      <div className="grid-2 wide-left">
        <div className="stack">
          <section className="panel">
            <ActionForm lang={lang} action={setServicesAction} button="admin.saveServices" keep>{branch}<Checks label={t("shops.services")} name="services" look="tiles" chosen={shop.services} options={SERVICES.map((s) => ({ id: s, text: t(`service.${s}`) }))} /></ActionForm>
          </section>
          <section className="panel">
            <ActionForm lang={lang} action={setStatusAction} button="shop.save" keep>
              {branch}<input type="hidden" name="status" value={shop.status} />
              <Select label={t("admin.visible")} name="listed" defaultValue={shop.listed ? "on" : ""}><option value="on">{t("services.market")}</option><option value="">{t("shops.link")}</option></Select>
            </ActionForm>
          </section>
          <section className="panel stack">
            <h2>{t("admin.owners")}</h2>
            {owners.map((o) => (
              <details key={o.id}>
                <summary className="link">{o.name} ({o.username})</summary>
                <ActionForm lang={lang} action={setOwnerPasswordAction} button="accounts.setPassword" look="light">
                  <input type="hidden" name="user" value={o.id} />
                  <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
                </ActionForm>
              </details>
            ))}
          </section>
        </div>
        <div className="stack">
          <section className="panel"><div className="panel-head"><h2>{t("admin.contact")}</h2></div><dl className="detail-list"><dt>{t("shop.phone")}</dt><dd>{shop.phone}</dd><dt>{t("shop.address")}</dt><dd>{shop.address}, {shop.city}</dd></dl></section>
          <section className="panel">
            <h2 style={{ marginBottom: 8 }}>{t("dash.ready")} <small>{steps.filter((s) => s[1]).length}/{steps.length}</small></h2>
            {steps.map(([label, ok]) => <div key={label} className="list-line"><span className={`feed-ic ${ok ? "green" : "amber"}`}><Icon name={ok ? "check" : "edit"} /></span><span className="grow">{t(label)}</span></div>)}
          </section>
          <section className="panel stack"><h2>{t("shop.qr")}</h2><QrCard lang={lang} shop={shop} title={t("shop.menu")} text={t("qr.menuText")} link={link} /></section>
        </div>
      </div>
    </>
  );
}

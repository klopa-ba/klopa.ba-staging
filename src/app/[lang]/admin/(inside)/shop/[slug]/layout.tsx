import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { setStatusAction } from "@/server/actions";
import { readServices } from "@/server/admin-shops";
import { readBilling } from "@/server/billing";
import { guestLink } from "@/server/manage-shops";
import { getMyShop } from "@/server/my-shops";
import { ActionButton } from "@/ui/ActionButton";
import { ShopTabs } from "@/ui/AdminParts";
import { Icon } from "@/ui/Icon";
import { Pill, say, STATUS_TONE, VenueLogo } from "@/ui/kit";

/** The next possible status with its button, as in the prototype. */
const NEXT: Record<string, [string, TextKey, string][]> = {
  pending: [["active", "admin.approve", "green"], ["rejected", "admin.reject", "danger"]],
  active: [["suspended", "admin.suspend", "danger"]],
  suspended: [["active", "admin.reactivate", "green"]],
  rejected: [["active", "admin.approve", "green"]],
};

/** Name, status and tabs of one shop. The pages below still check the person themselves. */
export default async function AdminShopLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string; slug: string }> }) {
  const me = await requireAdmin(), { slug, ...p } = await params, lang = p.lang as Lang, t = translator(lang), shop = await getMyShop(me.id, slug);
  if (!shop) notFound();
  const [{ request }, link, { waiting }] = await Promise.all([readServices(me.id, shop.id), guestLink(slug), readBilling(me.id, shop.id)]);
  return (
    <>
      <Link href="/shops" className="back"><Icon name="back" />{t("shops.objects")}</Link>
      <header className="shop-head">
        <VenueLogo shop={shop} />
        <div className="grow"><h1>{shop.name}</h1><p>{shop.types.map((x) => say(lang, x)).join(", ")}, {shop.city} · <Link className="link" href={`/companies/${shop.business_id}`}>{shop.business}</Link></p></div>
        <div className="row wrap">
          <Pill tone={STATUS_TONE[shop.status]}>{t(`status.${shop.status}` as TextKey)}</Pill>
          {NEXT[shop.status].map(([status, label, look]) => <ActionButton key={status} lang={lang} action={setStatusAction} fields={{ branch: shop.id, status, ...(shop.listed ? { listed: "on" } : {}) }} label={label} look={`${look} small`} ask={{ title: `${t(label)}: ${shop.name}`, text: t("admin.statusAsk"), look }} />)}
          {/* A plain link: opening it is written in the activity, so it must not load before the click. */}
          <a className="btn light small" href={`/as/${slug}`}>{t("adm.openAs")}</a>
          {shop.status === "active" && <a className="btn light small" href={link} target="_blank" rel="noopener">{t("services.open")}</a>}
        </div>
      </header>
      <ShopTabs lang={lang} slug={slug} name={shop.name} asked={Boolean(request)} plans={waiting.length} />
      {children}
    </>
  );
}

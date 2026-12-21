import Link from "next/link";
import { notFound } from "next/navigation";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireMember } from "@/server/access";
import { getMyShop } from "@/server/my-shops";

export const instant = false; // private page: read fresh for each person

/** One shop. The shop of somebody else looks the same as a shop that does not exist. */
export default async function ShopPage({ params }: { params: Promise<{ lang: Lang; slug: string }> }) {
  const me = await requireMember(), { lang, slug } = await params, t = translator(lang);
  const shop = await getMyShop(me.id, slug);
  if (!shop) notFound();
  const role = me.roles.find((r) => r.branch_id === shop.id || (!r.branch_id && r.business_id === shop.business_id))?.role;
  return (
    <>
      <p><Link href="/" className="link">{t("app.back")}</Link></p>
      <h1>{shop.name}</h1>
      <div className="box">
        <p>{shop.address}, {shop.city}{shop.phone && ` · ${shop.phone}`}</p>
        <p>{t(`status.${shop.status}` as TextKey)}{role && ` · ${t("shops.role")}: ${t(`role.${role}`)}`}</p>
        <h2>{t("shops.services")}</h2>
        <ul className="pills">{shop.services.map((s) => <li key={s}>{t(`service.${s}` as TextKey)}</li>)}</ul>
        <p className="muted">{t("shops.next")}</p>
      </div>
    </>
  );
}

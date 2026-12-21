import "server-only";
import { notFound, redirect } from "next/navigation";
import { canManage, roleIn } from "@/core/accounts";
import { translator, type Lang } from "@/i18n/texts";
import { requireMember } from "./access";
import { getMyShop } from "./my-shops";

export type ShopProps = { params: Promise<{ lang: Lang; slug: string }> };

/** Start of every page of one shop. The shop of somebody else looks the same as a shop that does not exist. */
export async function openShop({ params }: ShopProps, onlyManagers = false) {
  const me = await requireMember(), { lang, slug } = await params;
  const shop = await getMyShop(me.id, slug);
  if (!shop) notFound();
  const role = roleIn(me.roles, shop), manages = canManage(role);
  if (onlyManagers && !manages) redirect(`/shop/${slug}`);
  return { me, lang, t: translator(lang), shop, role, manages };
}

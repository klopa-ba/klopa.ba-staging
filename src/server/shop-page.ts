import "server-only";
import { notFound, redirect } from "next/navigation";
import { canManage, roleIn, type Role } from "@/core/accounts";
import { translator, type Lang } from "@/i18n/texts";
import { getAdmin, getMember, requireMember } from "./access";
import { getMyShop } from "./my-shops";

export type ShopProps = { params: Promise<{ lang: Lang; slug: string }>; searchParams?: Promise<Record<string, string | string[]>>;
  /** Admin looks at the shop as the shop does. The addresses then begin with "as" and not with "shop". */
  as?: boolean };

/** Start of every page of one shop, also when Admin opens it inside the Admin portal. The shop of somebody else looks the same as a shop that does not exist. */
export async function openShop({ params, as }: ShopProps, onlyManagers = false) {
  const member = await getMember(), me = member ?? (await getAdmin()) ?? (await requireMember());
  const { lang, slug } = await params, base = `/${as ? "as" : "shop"}/${slug}`;
  const shop = await getMyShop(me.id, slug);
  if (!shop) notFound();
  const role: Role | undefined = member ? roleIn(member.roles, shop) : "owner", manages = canManage(role);
  if (onlyManagers && !manages) redirect(base);
  /** Klopa itself, on its own pages about the shop. It may prepare a function that is still off. */
  const klopa = !member && !as;
  return { me, lang, t: translator(lang), shop, role, manages, base, klopa };
}

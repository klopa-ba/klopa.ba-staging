import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { canHost, canManage, roleIn } from "@/core/accounts";
import { translator, type Lang } from "@/i18n/texts";
import { requireMember } from "@/server/access";
import { bookingsAhead } from "@/server/bookings";
import { guestLink } from "@/server/manage-shops";
import { englishIsOn } from "@/server/settings";
import { listMyShops } from "@/server/my-shops";
import { TestBar } from "@/ui/frames";
import { Workspace } from "@/ui/Workspace";

type Props = { children: ReactNode; params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang as Lang)("business.name") });

/** Frame of the Business portal after sign-in. Every page still checks the person itself. */
export default async function BusinessLayout({ children, params }: Props) {
  const lang = (await params).lang as Lang;
  return <><TestBar lang={lang} /><Suspense fallback={<p className="page muted" role="status">{translator(lang)("app.loading")}</p>}><Frame lang={lang}>{children}</Frame></Suspense></>;
}

async function Frame({ lang, children }: { lang: Lang; children: ReactNode }) {
  const me = await requireMember(), t = translator(lang), [list, english, ahead] = await Promise.all([listMyShops(me.id), englishIsOn(), bookingsAhead(me.id)]);
  const shops = await Promise.all(list.map(async (s) => {
    const role = roleIn(me.roles, s), mine = ahead.filter((b) => b.branch === s.id);
    return { slug: s.slug, name: s.name, status: s.status, manages: canManage(role), link: await guestLink(s.slug), books: canHost(role) && (s.services.includes("reservations") || mine.length > 0), waiting: mine.filter((b) => b.waiting).length };
  }));
  return <Workspace lang={lang} portal="business" english={english} person={me.name} role={[...new Set(me.roles.map((r) => t(`role.${r.role}`)))].join(", ")} isOwner={me.isOwner} shops={shops}>{children}</Workspace>;
}

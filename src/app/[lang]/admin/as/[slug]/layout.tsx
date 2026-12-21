import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { logVisit } from "@/server/admin-shops";
import { getMyShop } from "@/server/my-shops";
import { englishIsOn } from "@/server/settings";
import { shopFrames } from "@/server/shop-frame";
import { TestBar } from "@/ui/frames";
import { Workspace } from "@/ui/Workspace";

type Props = { children: ReactNode; params: Promise<{ lang: string; slug: string }> };

/** Admin sees the Business portal of one shop. The visit is written in the activity, where the owner sees it too. */
export default async function AsShopLayout({ children, params }: Props) {
  const lang = (await params).lang as Lang;
  return <><TestBar lang={lang} /><Suspense fallback={<p className="page muted" role="status">{translator(lang)("app.loading")}</p>}><Frame lang={lang} params={params}>{children}</Frame></Suspense></>;
}

async function Frame({ lang, params, children }: Props & { lang: Lang }) {
  const me = await requireAdmin(), { slug } = await params, shop = await getMyShop(me.id, slug);
  if (!shop) notFound();
  await logVisit(me.id, shop.id);
  const [english, shops] = await Promise.all([englishIsOn(), shopFrames(me.id, [{ ...shop, role: "owner" }])]);
  return <Workspace lang={lang} portal="business" asShop english={english} person={me.name} role="Klopa Admin" isOwner={false} shops={shops}>{children}</Workspace>;
}

import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { countCases } from "@/server/cases";
import { countRequests } from "@/server/requests";
import { countReported } from "@/server/customers";
import { readAdWaiting } from "@/server/marketing";
import { readNews } from "@/server/overview";
import { englishIsOn } from "@/server/settings";
import { countNewSuggestions } from "@/server/suggestions";
import { LiveNews } from "@/ui/AdminParts";
import { TestBar } from "@/ui/frames";
import { Workspace } from "@/ui/Workspace";

type Props = { children: ReactNode; params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: translator((await params).lang as Lang)("admin.name") });

/** Frame of the Admin portal after sign-in. Every page still checks the person itself. */
export default async function AdminLayout({ children, params }: Props) {
  const lang = (await params).lang as Lang;
  return <><TestBar lang={lang} /><Suspense fallback={<p className="page muted" role="status">{translator(lang)("app.loading")}</p>}><Frame lang={lang}>{children}</Frame></Suspense></>;
}

async function Frame({ lang, children }: { lang: Lang; children: ReactNode }) {
  const me = await requireAdmin(), [waiting, news, english, reported, cases, ads, suggestions] = await Promise.all([countRequests(me.id), readNews(me.id), englishIsOn(), countReported(me.id), countCases(me.id), readAdWaiting(me.id), countNewSuggestions(me.id)]);
  return <Workspace lang={lang} portal="admin" person={me.name} role="Klopa Admin" english={english} waiting={waiting} reported={reported} cases={cases} ads={ads.asks + ads.tries} suggestions={suggestions} news={{ n: news.filter((x) => x.fresh).length, latest: news[0]?.at.getTime() ?? 0 }}><LiveNews latest={news[0]?.at.getTime() ?? 0} />{children}</Workspace>;
}

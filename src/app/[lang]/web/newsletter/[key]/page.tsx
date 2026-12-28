import { Suspense } from "react";
import { connection } from "next/server";
import { newsKey } from "@/core/newsletter";
import { translator, type Lang } from "@/i18n/texts";
import { newsByKey } from "@/server/newsletter";
import { SiteFrame } from "@/ui/frames";
import { StopNews } from "@/ui/Newsletter";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: string; key: string }> };

/** The link at the end of each newsletter. It only asks: some mail programs open every link by themselves, and that must not stop anything. */
export default async function StopNewsPage({ params }: Props) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return <SiteFrame lang={lang}><title>{t("nl.name")}</title><meta name="referrer" content="no-referrer" /><div className="page narrow"><h1 className="page-title">{t("nl.name")}</h1><Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><Ask params={params} /></Suspense></div></SiteFrame>;
}
async function Ask({ params }: Props) {
  await connection();
  const p = await params, lang = p.lang as Lang, t = translator(lang), input = newsKey.safeParse(p), on = input.success ? await newsByKey(input.data.key) : null;
  return <section className="panel stack">{on ? <StopNews lang={lang} link={p.key} /> : <p>{t(on === null ? "nl.badLink" : "nl.isOff")}</p>}</section>;
}

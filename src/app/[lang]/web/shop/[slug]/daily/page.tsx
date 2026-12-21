import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { localTime } from "@/core/hours";
import { translator, type Lang } from "@/i18n/texts";
import { getPublicShop } from "@/server/menu";
import { Part } from "@/ui/MenuView";
import { PortalFrame } from "@/ui/PortalFrame";

type Props = { params: Promise<{ lang: string; slug: string }> };
export const instant = false; // read on every visit, so guests see the offer of today

/** The daily offer of one shop, today first. The shop shares this link and its QR code. */
export default async function GuestDailyPage({ params }: Props) {
  const lang = (await params).lang as Lang;
  return (
    <PortalFrame lang={lang}>
      <Suspense fallback={<p className="muted" role="status">{translator(lang)("app.loading")}</p>}><Daily lang={lang} params={params} /></Suspense>
    </PortalFrame>
  );
}

async function Daily({ lang, params }: Props & { lang: Lang }) {
  await connection();
  const t = translator(lang), shop = await getPublicShop((await params).slug);
  if (!shop) notFound();
  const today = localTime(new Date()).weekday, on = (day: number) => shop.daily.filter((d) => d.weekdays!.includes(day));
  const days = [1, 2, 3, 4, 5, 6].map((n) => ((today + n) % 7) as 0).filter((d) => on(d).length);
  return (
    <div className="guest">
      <title>{`${t("daily.title")} · ${shop.name}`}</title>
      <h1>{t("daily.title")}</h1>
      <p><Link className="link" href={`/shop/${shop.slug}`}>{shop.name}: {t("daily.whole")}</Link></p>
      {on(today).length ? <Part id="today" title={`${t("daily.today")}: ${t(`day.${today as 0}`)}`} dishes={on(today)} lang={lang} /> : <p className="box">{t("daily.empty")}</p>}
      {/* Sold out is about today, so the next days do not show it. */}
      {days.map((d) => <Part key={d} title={t(`day.${d}`)} dishes={on(d).map((x) => ({ ...x, available: true }))} lang={lang} />)}
      <p className="muted">{t("menu.allergyNote")}</p>
    </div>
  );
}

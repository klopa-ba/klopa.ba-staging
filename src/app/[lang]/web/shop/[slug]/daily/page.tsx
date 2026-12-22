import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { localTime } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { translator, type Lang } from "@/i18n/texts";
import { tableState } from "@/server/guest-orders";
import { delivers } from "@/server/delivery";
import { getGuestShop } from "@/server/guest-shop";
import { CopyLink } from "@/ui/CopyLink";
import { DailyList } from "@/ui/DailyList";
import { LangPick } from "@/ui/LangPick";
import { SiteFrame } from "@/ui/frames";
import { Empty, say, VenueLogo } from "@/ui/kit";
import { TableBar } from "@/ui/TableBar";

type Props = { params: Promise<{ lang: string; slug: string }> };
export const instant = false; // read on every visit, so guests see the offer of today

/** The daily offer of one shop, today first. The shop shares this link and its QR code. */
export default async function GuestDailyPage({ params }: Props) {
  const lang = (await params).lang as Lang;
  return <Suspense fallback={<p className="page muted" role="status">{translator(lang)("app.loading")}</p>}><Daily lang={lang} params={params} /></Suspense>;
}

async function Daily({ lang, params }: Props & { lang: Lang }) {
  await connection();
  const t = translator(lang), shop = await getGuestShop((await params).slug, lang);
  if (!shop) notFound();
  const table = await tableState(shop.slug);
  const { weekday, day } = localTime(new Date()), on = (d: number) => shop.daily.filter((x) => x.weekdays!.includes(d));
  // Sold out is about today, so the next days show every dish.
  const days = [1, 2, 3, 4, 5, 6].map((n) => ((weekday + n) % 7) as 0).filter((d) => on(d).length);
  return (
    <SiteFrame lang={lang} alone={!shop.listed} at="home">
      <title>{`${t("daily.title")} · ${shop.name}`}</title>
      <div className="page narrow">
        <header className="page-title row nowrap"><VenueLogo shop={shop} /><div><h1>{t("daily.title")}</h1><p className="muted">{shop.name}. {t(`day.${weekday as 0}`)}, {day.split("-").reverse().join(".")}.</p></div></header>
        {table && <TableBar lang={lang} state={table} />}
        <LangPick lang={lang} shop={shop} />
        {on(weekday).length ? <DailyList lang={lang} dishes={on(weekday)} all={[...shop.menu.flatMap((c) => c.dishes), ...on(weekday)]} shop={{ slug: shop.slug, name: shop.name, color: shop.cover_color, groups: shop.groups, how: table ? "tables" : shop.services.includes("pickup") || delivers(shop.services, shop.area) ? "online" : "" }} /> : <Empty title={t("daily.empty")} text={t("daily.emptyText")} pic="soup" />}
        {days.length > 0 && (
          <section className="panel" style={{ marginTop: 20 }}>
            <h2 style={{ marginBottom: 8 }}>{t("daily.week")}</h2>
            {days.map((d) => <div key={d} className="list-line"><strong style={{ minWidth: 104 }}>{t(`day.${d}`)}</strong><span className="grow">{on(d).map((x) => <span key={x.id} style={{ display: "block" }}>{say(lang, x)} <span className="num muted">{formatMoney(x.price)}</span></span>)}</span></div>)}
          </section>
        )}
        <p className="muted sm" style={{ marginTop: 16 }}>{t("menu.allergyNote")}</p>
        <div className="row wrap" style={{ marginTop: 20 }}><Link className="btn" href={`/shop/${shop.slug}`}>{t("daily.whole")}</Link><CopyLink lang={lang} link={`/shop/${shop.slug}/daily`} text={t("qr.copy")} look="btn light" /></div>
      </div>
    </SiteFrame>
  );
}

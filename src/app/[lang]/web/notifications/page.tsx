import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { localTime } from "@/core/hours";
import { fill, translator, type Lang } from "@/i18n/texts";
import { dayLabel, timeLabel } from "@/i18n/when";
import { getCustomer } from "@/server/access";
import { readMyNews, type CustomerNews } from "@/server/customer-news";
import { SiteFrame } from "@/ui/frames";
import { MySeen } from "@/ui/HeadParts";
import { Empty } from "@/ui/kit";
import { MuteShop } from "@/ui/Messages";
import { customerLine } from "@/ui/news-lines";
import { NewsRow } from "@/ui/NewsRow";
import { Segment } from "@/ui/Segment";
import { SignInBox } from "@/ui/SignIn";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ show?: string | string[]; n?: string | string[] }> };
const PAGE = 30, KINDS = ["all", "orders", "offers"] as const;

export default async function MyNotificationsPage({ params, searchParams }: Props) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return <SiteFrame lang={lang} at="news"><title>{t("feed.title")}</title><div className="page narrow"><header className="page-title"><h1>{t("feed.title")}</h1><p className="muted">{t("feed.customerSub")}</p></header><Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><News lang={lang} searchParams={searchParams} /></Suspense></div></SiteFrame>;
}

async function News({ lang, searchParams }: { lang: Lang; searchParams: Props["searchParams"] }) {
  await connection();
  const t = translator(lang), query = await searchParams, me = await getCustomer(), show = KINDS.find((k) => k === query.show) ?? "all", most = Math.min(3000, Math.max(PAGE, Number(query.n) || PAGE)), today = localTime(new Date()).day;
  if (!me?.ready) return <section className="panel stack"><div><h2>{t("guest.title")}</h2><p className="muted">{t("guest.text")}</p></div><SignInBox lang={lang} half={me?.half} /></section>;
  const all = (await readMyNews(me)).filter((n) => show === "all" || n.kind === show), list = all.slice(0, most), dayOf = (n: CustomerNews) => localTime(new Date(n.at)).day;
  return (
    <>
      <MySeen />
      <div className="filter-bar"><Segment label={t("feed.title")} chosen={show} options={KINDS.map((k) => ({ id: k, text: t(`feed.cat.${k}`), href: k === "all" ? "/notifications" : `/notifications?show=${k}` }))} /></div>
      {!list.length ? <Empty title={t("feed.none")} text={t(show === "offers" ? "feed.offersNone" : "feed.noneText")} /> : (
        <section className="panel feed">
          {[...new Set(list.map(dayOf))].map((day) => (
            <div key={day}>
              <h2>{dayLabel(lang, day, today)}</h2>
              <ul>{list.filter((n) => dayOf(n) === day).map((n) => (
                <li key={n.id} className={n.fresh ? "new" : ""}><NewsRow lang={lang} n={customerLine(lang, n, today)} time={timeLabel(n.at)} />{n.message && <MuteShop lang={lang} slug={n.message.slug} name={n.shop} muted={n.message.muted} />}{n.alert && <MuteShop lang={lang} slug={n.alert.slug} name={n.shop} muted={false} />}</li>
              ))}</ul>
            </div>
          ))}
        </section>
      )}
      {all.length > most && <p style={{ marginTop: 16 }}><Link className="btn light" scroll={false} href={`/notifications?${new URLSearchParams({ ...(show === "all" ? {} : { show }), n: String(most + PAGE) })}`}>{fill(t("feed.more"), {})}</Link></p>}
    </>
  );
}

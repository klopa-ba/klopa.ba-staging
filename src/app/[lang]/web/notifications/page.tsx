import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { localTime } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { dayLabel, timeLabel, whenLabel } from "@/i18n/when";
import { getCustomer } from "@/server/access";
import { readMyNews, type CustomerNews } from "@/server/customer-news";
import { SiteFrame } from "@/ui/frames";
import { MySeen } from "@/ui/HeadParts";
import { Icon } from "@/ui/Icon";
import { Empty, Pill, say, VenueLogo } from "@/ui/kit";
import { MuteShop } from "@/ui/Messages";
import { rewardText } from "@/ui/loyalty-text";
import { reasonText } from "@/ui/MyOrders";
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
  const text = (n: CustomerNews) => (n.alert ? [`${n.shop}: ${n.alert.dish ? fill(t("alert.saleText"), { n: say(lang, n.alert.dish), a: formatMoney(n.alert.dish.price), b: formatMoney(n.alert.dish.old_price) }) : fill(t("alert.deliveryText"), { n: formatMoney(n.alert.free!) })}`] : n.message ? [`${n.shop}: ${n.text}`] : n.program ? [`${n.shop}: ${rewardText(lang, n.program)}`] : n.textKey ? [t(n.textKey)] : n.text !== undefined ? [n.text] : n.booking ? [`${n.shop}: ${whenLabel(lang, n.booking.at, today)}, ${plural(lang, n.booking.guests, "guests")}`, n.booking.reason && t(`book.reason.${n.booking.reason}` as TextKey)] : [`${n.shop}, ${n.order}`, reasonText(lang, { reason: n.reason ?? null, reasonText: n.reasonText ?? "", issueType: n.issue })]).filter(Boolean).join(". ");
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
                <li key={n.id} className={n.fresh ? "new" : ""}><Link className="feed-main" href={n.href}><span className={`feed-ic ${n.tone}`}>{n.message || n.alert ? <VenueLogo shop={(n.message ?? n.alert)!.logo} /> : <Icon name={n.icon} />}</span><span className="grow"><strong>{n.message ? n.message.title : fill(t(n.title), { n: n.shop })}</strong>{n.fresh && <> <Pill tone="amber">{t("feed.new")}</Pill></>}<span className="feed-text">{text(n)}</span>{n.message?.code && <Pill tone="amber">{t("code.one")}: {n.message.code}</Pill>}</span><time className="num">{timeLabel(n.at)}</time></Link>{n.message && <MuteShop lang={lang} slug={n.message.slug} name={n.shop} muted={n.message.muted} />}{n.alert && <MuteShop lang={lang} slug={n.alert.slug} name={n.shop} muted={false} />}</li>
              ))}</ul>
            </div>
          ))}
        </section>
      )}
      {all.length > most && <p style={{ marginTop: 16 }}><Link className="btn light" scroll={false} href={`/notifications?${new URLSearchParams({ ...(show === "all" ? {} : { show }), n: String(most + PAGE) })}`}>{fill(t("feed.more"), {})}</Link></p>}
    </>
  );
}

import Link from "next/link";
import { localTime } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { orderNo } from "@/core/orders";
import { fill, plural } from "@/i18n/texts";
import { whenLabel } from "@/i18n/when";
import { readShopNews } from "@/server/shop-news";
import { openShop, type ShopProps } from "@/server/shop-page";
import { monthName } from "@/ui/billing-text";
import { Icon } from "@/ui/Icon";
import { Empty, Pill, WorkTitle } from "@/ui/kit";
import { ShopSeen } from "@/ui/ShopSeen";

export const instant = false; // private page: read fresh for each person

/** What guests did, one block for each day. */
export default async function ShopNotificationsPage(props: ShopProps) {
  const { me, lang, t, shop, base } = await openShop(props), news = await readShopNews(me.id, shop.id), today = localTime(new Date()).day, days = [...new Set(news.map((n) => localTime(n.at).day))];
  const format = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { ...o, timeZone: "Europe/Sarajevo" }), date = format({ weekday: "long", day: "numeric", month: "long" }), time = format({ timeStyle: "short" });
  return (
    <>
      <ShopSeen branch={shop.id} />
      <WorkTitle title={t("note.title")} sub={t("note.sub")} />
      {!news.length ? <Empty title={t("feed.none")} text={t("note.none")} /> : (
        <section className="panel feed">
          {days.map((d) => {
            const list = news.filter((n) => localTime(n.at).day === d);
            return (
              <div key={d}>
                <h2>{date.format(list[0].at)}</h2>
                <ul>{list.map((n) => (
                  <li key={n.id} className={n.fresh ? "new" : ""}>
                    <Link className="feed-main" href={`${base}/${n.page}`}>
                      <span className={`feed-ic ${n.kind === "cancelled" || n.kind === "rejected" || n.kind === "complaint" || n.kind === "loyalty" || n.kind === "warned" || (n.kind === "ad" && !n.yes) || (n.kind === "review" && n.stars < 4) ? "red" : ["order", "pickup", "delivery", "booking", "approved", "told", "ad", "helped", "answered"].includes(n.kind) ? "green" : n.kind === "sent" ? "blue" : "amber"}`}><Icon name={n.icon} /></span>
                      <span className="grow"><strong>{n.kind === "ad" ? t(`feed.promo.${n.yes ? "approved" : "rejected"}`) : n.kind === "told" ? t("feed.alert") : n.kind === "warned" ? t(`feed.abuse.${n.answer}`) : n.kind === "booking" ? fill(t("alert.booking"), { n: whenLabel(lang, n.when, today) }) : n.kind === "pickup" || n.kind === "delivery" ? t(`feed.order.${n.kind}`) : n.kind === "cancelled" ? t("feed.cancelled") : n.kind === "invoice" ? fill(t("feed.invoice"), { n: n.no }) : n.kind === "approved" || n.kind === "rejected" ? t(`feed.ask.${n.kind}`) : n.kind === "review" ? fill(t("feed.review"), { n: n.stars }) : n.kind === "sent" ? fill(t("feed.sent"), { n: plural(lang, n.n, "customers") }) : n.kind === "feedback" || n.kind === "complaint" || n.kind === "helped" || n.kind === "answered" || n.kind === "loyalty" ? t(`feed.${n.kind}`) : fill(t(`alert.${n.kind}`), { n: "table" in n ? n.table : "" })}</strong>{n.fresh && <> <Pill tone="amber">{t("feed.new")}</Pill></>}
                        <span className="feed-text">{n.kind === "ad" ? [`${t(`mkt.kind.${n.place}`)}: ${plural(lang, n.days, "days")}`, n.reason].filter(Boolean).join(". ") : n.kind === "told" ? `${t(n.about === "delivery" ? "alert.favDelivery" : "alert.favSale")}: ${plural(lang, n.n, "customers")}` : n.kind === "warned" ? `${t(`guard.kind.${n.why}`)}: „${n.words}“` : n.kind === "booking" ? `${n.name}, ${plural(lang, n.guests, "guests")}` : n.kind === "order" || n.kind === "pickup" || n.kind === "delivery" || n.kind === "cancelled" ? [orderNo(n.number), n.name, formatMoney(n.total)].filter(Boolean).join(", ") : n.kind === "invoice" ? `${monthName(lang, n.month)}, ${formatMoney(n.total)}` : n.kind === "loyalty" ? fill(t(`loy.alert.${n.alert}`), { w: n.who, n: n.n }) : n.kind === "approved" || n.kind === "rejected" ? [t(n.about === "services" ? "setup.title" : "biz.billing"), n.other && t("req.other"), n.reason].filter(Boolean).join(". ") : "text" in n ? n.text : ""}</span></span>
                      <time className="num">{time.format(n.at)}</time>
                    </Link>
                  </li>
                ))}</ul>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}

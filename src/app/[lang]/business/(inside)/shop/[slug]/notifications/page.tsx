import { localTime } from "@/core/hours";
import { timeLabel } from "@/i18n/when";
import { readShopNews } from "@/server/shop-news";
import { openShop, type ShopProps } from "@/server/shop-page";
import { Empty, WorkTitle } from "@/ui/kit";
import { shopLine } from "@/ui/news-lines";
import { NewsRow } from "@/ui/NewsRow";
import { ShopSeen } from "@/ui/ShopSeen";

export const instant = false; // private page: read fresh for each person

/** What guests did, one block for each day. */
export default async function ShopNotificationsPage(props: ShopProps) {
  const { me, lang, t, shop, base } = await openShop(props), news = await readShopNews(me.id, shop.id), today = localTime(new Date()).day, days = [...new Set(news.map((n) => localTime(n.at).day))];
  const format = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { ...o, timeZone: "Europe/Sarajevo" }), date = format({ weekday: "long", day: "numeric", month: "long" });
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
                    <NewsRow lang={lang} n={shopLine(lang, n, base, today)} time={timeLabel(n.at.getTime())} />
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

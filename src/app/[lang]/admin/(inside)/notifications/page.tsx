import { localTime } from "@/core/hours";
import { translator, type Lang } from "@/i18n/texts";
import { timeLabel } from "@/i18n/when";
import { requireAdmin } from "@/server/access";
import { readNews } from "@/server/overview";
import { Seen } from "@/ui/AdminParts";
import { Empty, WorkTitle } from "@/ui/kit";
import { adminLine } from "@/ui/news-lines";
import { NewsRow } from "@/ui/NewsRow";

export const instant = false; // private page: read fresh for each person

/** Requests, new shops and reminders of the last 14 days, one block for each day. */
export default async function NotificationsPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), news = await readNews(me.id), days = [...new Set(news.map((n) => localTime(n.at).day))];
  const format = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { ...o, timeZone: "Europe/Sarajevo" }), date = format({ weekday: "long", day: "numeric", month: "long" });
  return (
    <>
      <Seen />
      <WorkTitle title={t("feed.title")} sub={t("feed.sub")} />
      {!news.length ? <Empty title={t("feed.none")} text={t("feed.noneText")} /> : (
        <section className="panel feed">
          {days.map((d) => {
            const list = news.filter((n) => localTime(n.at).day === d);
            return (
              <div key={d}>
                <h2>{date.format(list[0].at)}</h2>
                <ul>{list.map((n) => (
                  <li key={n.id} className={n.fresh ? "new" : ""}>
                    <NewsRow lang={lang} n={adminLine(lang, n)} time={timeLabel(n.at.getTime())} />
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

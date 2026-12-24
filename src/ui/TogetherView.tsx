import Link from "next/link";
import { formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import type { Together } from "@/server/together";
import { Hbars } from "./charts";
import { channelText, Delta, longDay } from "./Reports";
import { ShopChoice } from "./ShopChoice";

/** The small dashboard on "Moji objekti": today and the chosen days, for all or some of the shops. */
export function TogetherView({ lang, d }: { lang: Lang; d: Together }) {
  const t = translator(lang), { total } = d, without = d.shops.filter((s) => !s.reports), past = d.shops.length > without.length, chosen = d.all ? [] : d.shops.map((s) => s.slug);
  const kpi = (label: string, value: string | number, note: React.ReactNode) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  const choice = { lang, shops: d.mine, chosen, days: d.days };
  return (
    <>
      <ShopChoice {...choice} part="shops" />
      <section aria-label={t("tog.today")}>
        <h2 className="tog-title">{t("tog.today")} <small className="muted">{plural(lang, d.shops.length, "shops")}</small></h2>
        <div className="kpis">
          {kpi(t("tog.value"), formatMoney(total.today.value), t("tog.valueNote"))}
          {kpi(t("tog.done"), total.today.n, fill(t("biz.liveNow"), { n: total.live }))}
          {kpi(t("tog.rides"), total.todayRides, t("tog.ridesNote"))}
          {kpi(t("tog.paid"), formatMoney(total.paidToday), t("tog.paidNote"))}
        </div>
      </section>
      <section className="panel spaced">
        <div className="panel-head wrap"><div><h2>{t("tog.period")}</h2><p>{d.days === 1 ? longDay(d.from) : `${longDay(d.from)} – ${longDay(d.to)}`} {t("tog.noToday")}</p></div><ShopChoice {...choice} part="days" /></div>
        {past && (
          <>
            <div className="kpis tog-kpis">
              {kpi(t("tog.value"), formatMoney(total.now.value), <Delta lang={lang} now={total.now.value} before={total.was.value} />)}
              {kpi(t("tog.done"), total.now.n, <Delta lang={lang} now={total.now.n} before={total.was.n} />)}
              {kpi(t("tog.rides"), total.rides, t("tog.ridesNote"))}
              {kpi(t("tog.paid"), formatMoney(total.paid), t("tog.paidNote"))}
            </div>
            {total.channels.length > 0 ? <><h3 className="tog-title">{t("tog.kinds")}</h3><Hbars label={t("tog.kinds")} list={total.channels.map((c) => ({ label: channelText(lang, c.channel), value: c.n, show: `${c.n} · ${formatMoney(c.value)}` }))} /></> : <p className="muted sm">{t("rep.noneTitle")}.</p>}
          </>
        )}
        {without.length > 0 && <p className="notice more">{t(past ? "tog.without" : "tog.withoutAll")} {without.map((s, i) => <span key={s.id}>{i > 0 && ", "}<Link className="link" href={`/shop/${s.slug}/reports`}>{s.name}</Link></span>)}.</p>}
      </section>
      <section className="panel spaced">
        <h2 className="tog-title">{t("tog.each")}</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>{t("order.shop")}</th><th className="right">{t("tog.todayValue")}</th><th className="right">{t("tog.todayDone")}</th><th className="right">{t("tog.periodValue")}</th><th className="right">{t("tog.periodDone")}</th><th className="right">{t("tog.periodRides")}</th></tr></thead>
          <tbody>{d.shops.map((s) => <tr key={s.id}><td><Link className="link strong" href={`/shop/${s.slug}`}>{s.name}</Link>{d.firms > 1 && <small>{s.firm}</small>}</td><td className="right num">{formatMoney(s.today.value)}</td><td className="right num">{s.today.n}</td><td className="right num">{s.reports ? formatMoney(s.now.value) : "–"}</td><td className="right num">{s.reports ? s.now.n : "–"}</td><td className="right num">{s.reports ? s.rides : "–"}</td></tr>)}</tbody>
          {d.shops.length > 1 && <tfoot><tr><th scope="row">{t("tog.sum")}</th><td className="right num">{formatMoney(total.today.value)}</td><td className="right num">{total.today.n}</td><td className="right num">{past ? formatMoney(total.now.value) : "–"}</td><td className="right num">{past ? total.now.n : "–"}</td><td className="right num">{past ? total.rides : "–"}</td></tr></tfoot>}
        </table></div>
        <small className="under">{t("tog.only")}</small>
      </section>
    </>
  );
}

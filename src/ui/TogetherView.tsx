import Link from "next/link";
import { formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import type { Together } from "@/server/together";
import { Hbars } from "./charts";
import { channelText, Delta, Heat, longDay, percent, StackedBars } from "./Reports";
import { say } from "./kit";
import { ShopChoice } from "./ShopChoice";

/** The small dashboard on "Moji objekti": today and the chosen days, for all or some of the shops. */
export function TogetherView({ lang, d }: { lang: Lang; d: Together }) {
  const t = translator(lang), { total } = d, without = d.shops.filter((s) => !s.reports), past = d.shops.length > without.length, chosen = d.all ? [] : d.shops.map((s) => s.slug), r = d.report;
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
      {r && r.now.n > 0 && (
        <>
          <section className="panel spaced"><div className="panel-head"><div><h2>{t(d.days > 1 ? "rep.byDay" : "rep.byHour")}</h2><p>{t("rep.byDaySub")}</p></div></div><StackedBars lang={lang} slots={r.slots} only="" /></section>
          <div className="grid-2 wide-left">
            <section className="panel"><div className="panel-head"><div><h2>{t("rep.top")}</h2>{d.shops.length - without.length > 1 && <p>{t("tog.sameDish")}</p>}</div></div>
              <div className="table-wrap"><table>
                <thead><tr><th>#</th><th>{t("rep.dish")}</th><th className="right">{t("rep.qty")}</th><th className="right">{t("rep.revenue")}</th></tr></thead>
                <tbody>{r.dishes.map((x, i) => <tr key={x.dish ?? x.name_bs}><td className="num muted">{i + 1}</td><td><strong>{say(lang, x)}</strong></td><td className="right num">{x.qty}</td><td className="right num">{formatMoney(x.value)}</td></tr>)}</tbody>
              </table></div>
            </section>
            <div className="stack">
              <section className="panel"><div className="panel-head"><div><h2>{t("visit.title")}</h2><p>{t("visit.sub")}</p></div></div>
                {([["visit.all", r.visits.menu], ["visit.qr", r.visits.qr], ["visit.orders", r.now.byGuests], ["visit.rate", r.visits.menu ? percent(lang, Math.min(r.now.byGuests, r.visits.menu), r.visits.menu, 1) : "–"], ["rep.average", formatMoney(r.now.average)], ["rep.lost", r.now.lost]] as const).map(([key, value]) => <div key={key} className="list-line"><span className="grow">{t(key)}</span><strong className="num">{value}</strong></div>)}
              </section>
            </div>
          </div>
          {d.days > 1 && <section className="panel spaced"><div className="panel-head"><div><h2>{t("rep.when")}</h2><p>{t("rep.whenSub")}</p></div></div><Heat lang={lang} heat={r.heat} /></section>}
        </>
      )}
      <section className="panel spaced">
        <h2 className="tog-title">{t("tog.each")}</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>{t("order.shop")}</th><th className="right">{t("tog.todayValue")}</th><th className="right">{t("tog.todayDone")}</th><th className="right">{t("tog.periodValue")}</th><th className="right">{t("tog.periodDone")}</th><th className="right">{t("tog.periodRides")}</th><th className="right">{t("tog.periodVisits")}</th></tr></thead>
          <tbody>{d.shops.map((s) => <tr key={s.id}><td><Link className="link strong" href={`/shop/${s.slug}`}>{s.name}</Link>{d.firms > 1 && <small>{s.firm}</small>}</td><td className="right num">{formatMoney(s.today.value)}</td><td className="right num">{s.today.n}</td><td className="right num">{s.reports ? formatMoney(s.now.value) : "–"}</td><td className="right num">{s.reports ? s.now.n : "–"}</td><td className="right num">{s.reports ? s.rides : "–"}</td><td className="right num">{s.reports ? s.visits : "–"}</td></tr>)}</tbody>
          {d.shops.length > 1 && <tfoot><tr><th scope="row">{t("tog.sum")}</th><td className="right num">{formatMoney(total.today.value)}</td><td className="right num">{total.today.n}</td><td className="right num">{past ? formatMoney(total.now.value) : "–"}</td><td className="right num">{past ? total.now.n : "–"}</td><td className="right num">{past ? total.rides : "–"}</td><td className="right num">{r ? r.visits.menu : "–"}</td></tr></tfoot>}
        </table></div>
        <small className="under">{t("tog.only")}</small>
      </section>
    </>
  );
}

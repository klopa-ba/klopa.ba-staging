import Link from "next/link";
import { CASE_STATUS, per100, type Counted } from "@/core/cases";
import { dayPlus } from "@/core/hours";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import type { Quality } from "@/server/cases";
import { Bars, Hbars } from "./charts";
import { longDay, num } from "./Reports";

const short = (day: string) => { const [, m, d] = day.split("-").map(Number); return `${d}.${m}.`; };
/** Hours until two days, then days. */
const time = (lang: Lang, hours: number | null) => (hours === null ? "–" : hours < 1 ? `< 1 h` : hours < 48 ? `${Math.round(hours)} h` : plural(lang, Math.round(hours / 24), "days"));

/** Complaints of customers by shop, kind and time. Every number of the columns is also written in a table. */
export function QualityBody({ lang, q }: { lang: Lang; q: Quality }) {
  const t = translator(lang), { total, span } = q, rate = (x: { n: number; orders: number }) => { const r = per100(x); return r === null ? "–" : num(lang, r, 1); };
  const kpi = (label: string, value: string | number, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  // More complaints are not good news, so there is no green or red sign.
  const before = (x: Counted) => (x.n === x.was ? t("qual.same") : fill(t(x.n > x.was ? "qual.more" : "qual.fewer"), { n: Math.abs(x.n - x.was) }));
  const name = (p: { from: string; to: string }) => (dayPlus(p.from, 1) === p.to ? longDay(p.from) : `${short(p.from)} – ${longDay(dayPlus(p.to, -1))}`);
  return (
    <>
      <div className="kpis">
        {kpi(t("qual.count"), total.n, before(total))}
        {kpi(t("qual.rate"), rate(total), t("qual.rateNote"))}
        {kpi(t("qual.waiting"), total.by.open + total.by.progress, fill(t("qual.waitingNote"), { a: total.by.open, b: total.by.progress }))}
        {kpi(t("qual.time"), time(lang, total.hours), fill(t("qual.timeNote"), { n: total.by.resolved }))}
      </div>
      <div className="grid-2 wide-left spaced">
        <section className="panel">
          <div className="panel-head"><div><h2>{t("qual.trend")}</h2><p>{t(span.days <= 30 ? "qual.perDay" : span.days === 84 ? "qual.perWeek" : "qual.per4Weeks")}</p></div></div>
          <Bars label={t("qual.trend")} list={q.parts.map((p) => ({ value: p.n, label: short(p.from), tip: `${name(p)}: ${plural(lang, p.n, "complaints")}` }))} />
          {total.n > 0 && <details className="more"><summary>{t("qual.numbers")}</summary>{q.parts.filter((p) => p.n).map((p) => <div key={p.from} className="list-line"><span className="grow num">{name(p)}</span><span className="num">{p.n}</span></div>)}<p className="sm muted">{t("qual.zero")}</p></details>}
        </section>
        <section className="panel"><h2 className="tog-title">{t("qual.kinds")}</h2>{total.n ? <Hbars label={t("qual.kinds")} list={total.kinds.map((k) => ({ label: t(`complaint.${k.subject}`), value: k.n }))} /> : <p className="sm muted">{t("qual.none")}</p>}</section>
      </div>
      <section className="panel">
        <h2 className="tog-title">{t("net.byShop")}</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>{t("order.shop")}</th><th className="right">{t("qual.count")}</th><th className="right">{t("rep.before")}</th><th className="right">{t("qual.rateShort")}</th>{CASE_STATUS.map((s) => <th key={s} className="right">{t(`case.view.${s}`)}</th>)}<th className="right">{t("qual.timeShort")}</th><th>{t("qual.mostly")}</th></tr></thead>
          <tbody>{q.shops.map((s) => (
            <tr key={s.id}><td><Link className="link strong" href={`/complaints?${span.days === 30 ? "" : `days=${span.days}&`}shop=${s.slug}`}>{s.name}</Link><small>{s.firm}, {s.city}</small></td>
              <td className="right num"><strong>{s.n}</strong></td><td className="right num">{s.was}</td><td className="right num">{rate(s)}</td>{CASE_STATUS.map((x) => <td key={x} className="right num">{s.by[x]}</td>)}<td className="right num">{time(lang, s.hours)}</td>
              <td>{s.kinds[0] ? `${t(`complaint.${s.kinds[0].subject}`)} (${s.kinds[0].n})` : "–"}</td></tr>
          ))}</tbody>
          <tfoot><tr><th scope="row">{t("tog.sum")}</th><td className="right num">{total.n}</td><td className="right num">{total.was}</td><td className="right num">{rate(total)}</td>{CASE_STATUS.map((x) => <td key={x} className="right num">{total.by[x]}</td>)}<td className="right num">{time(lang, total.hours)}</td><td /></tr></tfoot>
        </table></div>
        {q.quiet.length > 0 && <details className="more"><summary>{fill(t("qual.quiet"), { n: q.quiet.length })}</summary><p className="sm muted">{q.quiet.join(", ")}</p></details>}
        <small className="under">{t("qual.private")}</small>
      </section>
    </>
  );
}

import Link from "next/link";
import { formatMoney } from "@/core/menu";
import { byFirm, LOST_KINDS, lostOf, type Numbers } from "@/core/network";
import { CHANNELS } from "@/core/orders";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import type { Network } from "@/server/network";
import { Hbars } from "./charts";
import { say } from "./kit";
import { channelText, Delta } from "./Reports";

/** The report of all shops. The rows of the table always add up to its last line and to the numbers on top. */
export function NetworkBody({ lang, r, firms, days }: { lang: Lang; r: Network; firms: boolean; days: number }) {
  const t = translator(lang), { total } = r, kpi = (label: string, value: string | number, note: React.ReactNode) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  const link = (key: "firm" | "shop", id: string) => `/reports?${days === 7 ? "" : `days=${days}&`}${key}=${id}`;
  const cells = (x: Numbers) => <><td className="right num">{formatMoney(x.done.value)}</td><td className="right num">{x.done.n}</td>{CHANNELS.map((c) => <td key={c} className="right num">{x.by[c].n}</td>)}<td className="right num">{x.pieces}</td><td className="right num">{formatMoney(x.paid)}</td><td className="right num">{lostOf(x)}</td></>;
  const line = (name: string, value: React.ReactNode, strong?: boolean) => <div className="list-line"><span className={`grow ${strong ? "strong" : ""}`}>{name}</span><span className={`num ${strong ? "strong" : ""}`}>{value}</span></div>;
  return (
    <>
      <div className="kpis">
        {kpi(t("tog.value"), formatMoney(total.done.value), <Delta lang={lang} now={total.done.value} before={total.was.value} />)}
        {kpi(t("tog.done"), total.done.n, <Delta lang={lang} now={total.done.n} before={total.was.n} />)}
        {kpi(t("net.pieces"), total.pieces, t("net.piecesNote"))}
        {kpi(t("tog.paid"), formatMoney(total.paid), t("tog.paidNote"))}
      </div>
      <div className="grid-3 spaced">
        <section className="panel"><div className="panel-head"><div><h2>{t("tog.kinds")}</h2><p>{t("net.kindsSub")}</p></div></div><Hbars label={t("tog.kinds")} list={CHANNELS.map((c) => ({ label: channelText(lang, c), value: total.by[c].n, show: `${total.by[c].n} · ${formatMoney(total.by[c].value)}` }))} /></section>
        <section className="panel"><div className="panel-head"><div><h2>{t("net.lost")}: {lostOf(total)}</h2><p>{t("net.lostSub")}</p></div></div>
          {LOST_KINDS.map((k) => <div key={k}>{line(`${t(`net.${k}`)} (${total.lost[k].n})`, formatMoney(total.lost[k].value))}</div>)}{total.live > 0 && line(t("net.live"), total.live)}</section>
        <section className="panel"><h2 className="tog-title">{t("net.made")}</h2>
          {line(t("cash.food"), formatMoney(total.done.value - total.fees + total.cuts))}{line(t("cash.fees"), formatMoney(total.fees))}{total.cuts > 0 && line(t("net.cuts"), `−${formatMoney(total.cuts)}`)}{line(t("tog.value"), formatMoney(total.done.value), true)}</section>
      </div>
      <section className="panel spaced">
        <h2 className="tog-title">{t(firms ? "net.byFirm" : "net.byShop")}</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>{t(firms ? "admin.business" : "order.shop")}</th><th className="right">{t("net.value")}</th><th className="right">{t("tog.done")}</th>{CHANNELS.map((c) => <th key={c} className="right">{channelText(lang, c)}</th>)}<th className="right">{t("net.piecesShort")}</th><th className="right">{t("tog.paid")}</th><th className="right">{t("net.lostShort")}</th></tr></thead>
          <tbody>{firms
            ? byFirm(r.shops).map((f) => <tr key={f.id}><td><Link className="link strong" href={link("firm", f.id)}>{f.name}</Link><small>{plural(lang, f.shops, "shops")}</small></td>{cells(f)}</tr>)
            : r.shops.map((s) => <tr key={s.id}><td><Link className="link strong" href={link("shop", s.slug)}>{s.name}</Link><small>{s.firm}, {s.city}</small></td>{cells(s)}</tr>)}</tbody>
          <tfoot><tr><th scope="row">{t("tog.sum")}</th>{cells(total)}</tr></tfoot>
        </table></div>
        {r.quiet.length > 0 && <details className="more"><summary>{fill(t("net.quiet"), { n: r.quiet.length })}</summary><p className="sm muted">{r.quiet.map((s) => s.name).join(", ")}</p></details>}
        <small className="under">{t("tog.only")}</small>
      </section>
      {r.dishes.length > 0 && (
        <section className="panel">
          <div className="panel-head"><div><h2>{t("net.dishes")}</h2><p>{fill(t("net.dishesSub"), { n: r.kinds })}</p></div></div>
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>{t("rep.dish")}</th><th>{t("order.shop")}</th><th className="right">{t("net.piecesShort")}</th><th className="right">{t("net.dishValue")}</th></tr></thead>
            <tbody>{r.dishes.map((d, i) => <tr key={i}><td className="num muted">{i + 1}</td><td><strong>{say(lang, d)}</strong></td><td>{d.shop}</td><td className="right num">{d.qty}</td><td className="right num">{formatMoney(d.value)}</td></tr>)}</tbody>
          </table></div>
          {r.kinds > r.dishes.length && <small className="under">{fill(t("net.dishesMost"), { n: r.dishes.length })}</small>}
        </section>
      )}
    </>
  );
}

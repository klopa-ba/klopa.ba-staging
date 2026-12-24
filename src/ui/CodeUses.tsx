import Link from "next/link";
import { formatMoney } from "@/core/menu";
import { orderNo } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import { MOST_USES, type CodeUses } from "@/server/codes";
import { Empty } from "./kit";
import { orderDate, orderGuest } from "./order-text";
import { OrderStatus } from "./OrderParts";
import { SearchForm } from "./SearchForm";

/** Today is included, as on the page of all orders. Zero: from the beginning. */
export const USE_DAYS = [1, 7, 30, 0] as const;

/** How often each promo code was used, how much discount it gave, and in which orders. */
export function CodeUsesView({ lang, base, days, d }: { lang: Lang; base: string; days: number; d: CodeUses }) {
  const t = translator(lang), { total } = d, kpi = (label: string, value: string | number, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  const link = (code: string) => `${base}/promotions?view=uses${days === 30 ? "" : `&days=${days}`}&code=${code}`, codes = d.codes.filter((c) => !d.code || c.code === d.code);
  return (
    <>
      <SearchForm path={`${base}/promotions`} views={{ name: "days", label: t("loy.period"), chosen: String(days), usual: "30", place: "first", options: USE_DAYS.map((x) => ({ id: String(x), text: t(`hist.days${x}`) })) }}>
        <input type="hidden" name="view" value="uses" />
        <select key={d.code} className="input" name="code" defaultValue={d.code} aria-label={t("promo.one")}><option value="">{t("uses.all")}</option>{d.codes.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}</select>
      </SearchForm>
      <div className="kpis">
        {kpi(t("uses.n"), total.n, total.live ? fill(t("uses.liveN"), { n: total.live }) : t("uses.nNote"))}
        {kpi(t("promo.given"), formatMoney(total.cut), t("uses.nNote"))}
        {kpi(t("uses.value"), formatMoney(total.value), t("uses.valueNote"))}
        {kpi(t("uses.lost"), total.lost, t("uses.lostNote"))}
      </div>
      {codes.length > 0 && (
        <section className="panel spaced">
          <h2 className="tog-title">{t("uses.byCode")}</h2>
          <div className="table-wrap"><table>
            <thead><tr><th>{t("promo.one")}</th><th className="right">{t("uses.n")}</th><th className="right">{t("promo.given")}</th><th className="right">{t("uses.value")}</th><th className="right">{t("hist.live")}</th><th className="right">{t("uses.lost")}</th></tr></thead>
            <tbody>{codes.map((c) => <tr key={c.code}><td><Link className="link strong" href={link(c.code)} scroll={false}>{c.code}</Link>{c.gone && <small>{t("uses.gone")}</small>}</td><td className="right num">{c.n}</td><td className="right num">{formatMoney(c.cut)}</td><td className="right num">{formatMoney(c.value)}</td><td className="right num">{c.live}</td><td className="right num">{c.lost}</td></tr>)}</tbody>
          </table></div>
        </section>
      )}
      {!d.orders.length ? <Empty title={t("uses.none")} text="" pic="coffee" /> : (
        <section className="panel">
          <div className="panel-head"><div><h2>{t("uses.orders")}</h2><p>{t("uses.ordersSub")}</p></div></div>
          <div className="table-wrap"><table>
            <thead><tr><th>{t("order.no")}</th><th>{t("order.date")}</th><th>{t("order.guest")}</th><th>{t("promo.one")}</th><th className="right">{t("promo.discount")}</th><th className="right">{t("cart.total")}</th><th>{t("order.status")}</th></tr></thead>
            <tbody>{d.orders.map((o) => (
              <tr key={o.id}><td><Link className="link strong" href={`${base}/history?q=${orderNo(o.number)}`}>{orderNo(o.number)}</Link></td><td className="num">{orderDate(o.at)}</td>
                <td>{o.channel === "tables" ? fill(t("table.n"), { n: o.table }) : orderGuest(lang, o)}{o.phone && <small className="num">{o.phone}</small>}</td><td>{o.code}</td><td className="right num">{formatMoney(o.cut)}</td><td className="right num">{formatMoney(o.total)}</td><td><OrderStatus lang={lang} order={o} /></td></tr>
            ))}</tbody>
          </table></div>
          {d.orders.length === MOST_USES && <small className="under">{fill(t("uses.most"), { n: MOST_USES })}</small>}
        </section>
      )}
    </>
  );
}

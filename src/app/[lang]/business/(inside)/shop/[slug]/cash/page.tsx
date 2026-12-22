import Link from "next/link";
import { redirect } from "next/navigation";
import { formatMoney } from "@/core/menu";
import { fill, plural } from "@/i18n/texts";
import { dayLabel, timeLabel } from "@/i18n/when";
import { openCashDayAction } from "@/server/actions";
import { readFunctions } from "@/server/billing";
import { readCash } from "@/server/cash";
import { shopFrames } from "@/server/shop-frame";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { CashForm, PrintButton } from "@/ui/CashForm";
import { FunctionOff } from "@/ui/FunctionOff";
import { Pill, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person
const signed = (n: number) => (n < 0 ? `−${formatMoney(-n)}` : formatMoney(n)), date = (day: string) => `${day.split("-").reverse().map(Number).join(".")}.`;

/** The cash of pickup orders, day by day, and closing the day. Only owners and managers. */
export default async function CashPage(props: ShopProps) {
  const { me, lang, t, shop, role, base } = await openShop(props, true);
  if (!(await readFunctions(me.id, shop.id)).cash) return <FunctionOff lang={lang} me={me.id} branch={shop.id} name="cash" owner={role === "owner"} canAsk={!props.as} base={base} />;
  const [frame] = await shopFrames(me.id, [{ ...shop, role }]);
  if (!frame.cash) redirect(base);
  const query = (await props.searchParams)?.day, c = await readCash(me.id, shop.id, typeof query === "string" ? query : ""), { chosen, today } = c, closed = chosen.closed;
  return (
    <>
      <WorkTitle title={t("nav.cash")} sub={t("cash.sub")}><PrintButton lang={lang} /></WorkTitle>
      <p className="notice spaced">{t("cash.tables")}</p>
      <div className="grid-2 wide-left">
        <section className="panel">
          <div className="panel-head"><h2>{t("cash.days")}</h2></div>
          <div className="table-wrap"><table>
            <thead><tr><th>{t("order.date")}</th><th className="right">{t("cash.orders")}</th><th className="right">{t("cash.expected")}</th><th className="right">{t("cash.counted")}</th><th /></tr></thead>
            <tbody>{c.list.map((d) => (
              <tr key={d.day}>
                <td><Link className="link" scroll={false} href={`${base}/cash?day=${d.day}`} aria-current={d.day === chosen.day ? "date" : undefined}>{d.day === chosen.day && "▸ "}{dayLabel(lang, d.day, today)}</Link></td>
                <td className="right num">{d.n}</td><td className="right num">{formatMoney(d.total)}</td><td className="right num">{d.closed ? formatMoney(d.closed.counted) : "–"}</td>
                <td>{d.closed ? <Pill tone="green">{t("cash.closed")}</Pill> : <Pill>{t("cash.open")}</Pill>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
        <div className="stack">
          <div className="receipt-shadow printable"><div className="receipt">
            <div className="receipt-head"><strong>{shop.name}</strong><small>{t("cash.report")}, {date(chosen.day)}</small></div>
            {chosen.rides > 0 && <div className="receipt-line"><span>{t("type.delivery")}</span><span className="num">{chosen.rides}</span></div>}<div className="receipt-line"><span>{t("type.pickup")}</span><span className="num">{chosen.n - chosen.rides}</span></div>
            <div className="receipt-sep" />
            <div className="receipt-line"><span>{t("cash.food")}</span><span className="num">{formatMoney(chosen.total - chosen.fees)}</span></div>{chosen.rides > 0 && <div className="receipt-line"><span>{t("cash.fees")}</span><span className="num">{formatMoney(chosen.fees)}</span></div>}
            <div className="receipt-line"><span>{t("cash.lost")}</span><span className="num">{c.lost}</span></div>
            <div className="receipt-total"><span>{t("cash.expected")}</span><span className="num">{formatMoney(chosen.total)}</span></div>
            {closed && <><div className="receipt-line"><span>{t("cash.counted")}</span><span className="num">{formatMoney(closed.counted)}</span></div><div className="receipt-line"><strong>{t("cash.diff")}</strong><strong className="num">{signed(closed.counted - chosen.total)}</strong></div>{closed.note && <div className="receipt-line"><span>{closed.note}</span></div>}</>}
          </div></div>
          {closed ? (
            <div className="notice green row between wrap"><span>{fill(t("cash.closedAt"), { n: timeLabel(closed.at) })} {closed.who}</span><ActionButton lang={lang} action={openCashDayAction} fields={{ branch: shop.id, day: chosen.day }} label="cash.reopen" look="light small" said="done.saved" ask={{ title: t("cash.reopen"), text: t("cash.reopenText"), look: "" }} /></div>
          ) : (
            <CashForm lang={lang} branch={shop.id} day={chosen.day}>
              {c.unpaid > 0 && <p className="notice amber">{fill(t("cash.unpaid"), { n: formatMoney(c.unpaid) })} <Link className="link" href={`${base}/orders`}>{t("board.title")}</Link></p>}
              {c.live > 0 && <p className="notice amber">{fill(t("cash.stillLive"), { n: plural(lang, c.live, "orders") })}</p>}
            </CashForm>
          )}
        </div>
      </div>
    </>
  );
}

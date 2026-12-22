import { formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { hideMessageAction } from "@/server/actions";
import { readAllMessages } from "@/server/messages";
import { readAdWaiting } from "@/server/marketing";
import { ActionButton } from "@/ui/ActionButton";
import { WorkTitle } from "@/ui/kit";
import { MarketingTabs } from "@/ui/MarketingTabs";
import { BalanceButton, MessagePrices } from "@/ui/Messages";
import { orderDate } from "@/ui/order-text";
import { percent } from "@/ui/Reports";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ q?: string | string[] }> };

/** What shops send to customers, how many messages they bought, and the price list. */
export default async function AllMessagesPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = (await searchParams).q, waiting = await readAdWaiting(me.id), q = typeof query === "string" ? query.trim().slice(0, 80) : "", m = await readAllMessages(me.id, q);
  const kpi = (label: string, value: string | number, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  return (
    <>
      <WorkTitle title={t("adm.marketing")} sub={t("mk.sub.messages")}><BalanceButton lang={lang} shops={m.active} /></WorkTitle>
      <MarketingTabs lang={lang} at="messages" waiting={waiting} />
      <div className="kpis">
        {kpi(t("mk.msgIncome"), formatMoney(m.income), t("common.last30"))}
        {kpi(t("mk.msgSent"), m.sent, fill(t("mk.msgTo"), { n: plural(lang, m.got, "customers") }))}
        {kpi(t("mk.msgOpened"), m.got ? percent(lang, m.read, m.got) : "–", t("common.last30"))}
      </div>
      <section className="panel spaced">
        <div className="panel-head"><div><h2>{t("mk.allMessages")}</h2><p>{t("mk.allMessagesSub")}</p></div></div>
        <SearchForm path="/messages"><input className="input grow" type="search" name="q" defaultValue={q} maxLength={80} placeholder={t("mk.msgSearch")} aria-label={t("mk.msgSearch")} /></SearchForm>
        {!m.list.length ? <p className="muted sm">{t("msg.nothing")}</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t("order.shop")}</th><th>{t("mk.msgText")}</th><th className="right">{t("msg.got")}</th><th className="right">{t("mk.msgOpened")}</th><th className="right">{t("msg.ordered")}</th><th className="right">{t("mk.sales")}</th><th /></tr></thead>
            <tbody>{m.list.map((x) => (
              <tr key={x.id} className={x.hidden ? "undone" : ""}>
                <td><strong>{x.shop}</strong><small>{orderDate(x.at)}</small></td><td><strong>{x.title}</strong><small className="wrap-text">{x.text}{x.code && ` (${x.code})`}</small></td>
                <td className="right num">{x.got}</td><td className="right num">{x.got ? percent(lang, x.read, x.got) : "–"}</td><td className="right num">{x.ordered}</td><td className="right num">{formatMoney(x.sales)}</td>
                <td className="right"><ActionButton lang={lang} action={hideMessageAction} fields={{ id: x.id, hidden: String(!x.hidden) }} label={x.hidden ? "mk.show" : "mk.hide"} about={x.title} look="light small" said={x.hidden ? "mk.shown" : "mk.hidden"} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {m.found > m.list.length && <small className="under">{fill(t("msg.shownN"), { a: m.list.length, b: m.found })}</small>}
      </section>
      <div className="grid-2 wide-left">
        <section className="panel">
          <div className="panel-head"><div><h2>{t("mkt.sales")}</h2><p>{t("mkt.salesSub")}</p></div></div>
          <div className="table-wrap"><table>
            <thead><tr><th>{t("order.shop")}</th><th className="right">{t("mkt.bought")}</th><th className="right">{t("mkt.paid")}</th><th className="right">{t("mk.sentN")}</th><th className="right">{t("mkt.balance")}</th><th /></tr></thead>
            <tbody>{m.shops.map((s) => <tr key={s.id}><td><strong>{s.name}</strong></td><td className="right num">{s.bought}</td><td className="right num">{formatMoney(s.paid)}</td><td className="right num">{s.sent}</td><td className="right num">{s.left}</td><td className="right"><BalanceButton lang={lang} shop={s} /></td></tr>)}</tbody>
          </table></div>
        </section>
        <MessagePrices lang={lang} prices={m.prices} />
      </div>
    </>
  );
}

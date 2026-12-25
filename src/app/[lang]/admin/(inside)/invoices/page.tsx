import Link from "next/link";
import { nextMonth } from "@/core/billing";
import { formatAmount, formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { prepareInvoicesAction, sendInvoiceAction, sendInvoicesAction, setInvoicePaidAction } from "@/server/actions";
import { readMonth, readSharing, type Invoice } from "@/server/invoices";
import { ActionButton } from "@/ui/ActionButton";
import { InvoicePill } from "@/ui/Bill";
import { dateText, freeText, monthName, planText } from "@/ui/billing-text";
import { Empty, Pill, WorkTitle } from "@/ui/kit";
import { MonthPick, SaveCsv } from "@/ui/PlanForms";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ month?: string | string[] }> };

/** Invoices of one month: prepare, check, send, mark as paid. The month that still runs shows an estimate. */
export default async function InvoicesPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), wanted = (await searchParams).month, [m, sharing] = await Promise.all([readMonth(me.id, typeof wanted === "string" ? wanted : ""), readSharing(me.id)]), { month, list } = m;
  const kpi = (label: string, value: string, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  const sum = (some: Invoice[]) => formatMoney(some.reduce((n, i) => n + i.sum.total, 0)), part = (test: (i: Invoice) => boolean) => [sum(list.filter(test)), plural(lang, list.filter(test).length, "invoices")] as const;
  const drafts = list.filter((i) => i.status === "draft"), all = part(() => true), paid = part((i) => i.status === "paid"), open = part((i) => i.status === "sent"), expected = m.estimate.reduce((n, e) => n + e.sum.net, 0);
  const csv = [
    [t("inv.no"), t("inv.month"), t("nav.shopsGroup"), t("crm.company"), t("crm.jib"), t("crm.vatNo"), `${t("bill.net")} (KM)`, `${t("inv.vatShort")} (KM)`, `${t("inv.total")} (KM)`, t("inv.date"), t("inv.due"), t("order.status"), t("inv.paidOn")],
    ...list.map((i) => [i.no, i.month, i.together ? `${i.shop}: ${i.together.map((s) => s.name).join(", ")}` : i.shop, i.buyer.name, i.buyer.jib, i.buyer.vat_no, formatAmount(i.sum.net), formatAmount(i.sum.vat), formatAmount(i.sum.total), i.sent ?? "", i.due ?? "", t(`inv.status.${i.shown}`), i.paid ?? ""]),
  ];
  return (
    <>
      <WorkTitle title={t("adm.invoices")} sub={t("inv.sub")}>{list.length > 0 && <SaveCsv lang={lang} name={`klopa-${month}.csv`} rows={csv} />}</WorkTitle>
      <MonthPick lang={lang} months={m.months} chosen={month} path="/invoices" />
      {sharing.length > 0 && (
        <section className="panel spaced">
          <div><h2>{t("firm.sharing")}</h2><p className="sm muted">{t("firm.sharingText")}</p></div>
          {sharing.map((f) => <div key={f.id} className="list-line wrap"><span className="grow"><strong>{f.name}</strong><br /><small>{f.shops.join(", ")}</small></span><Pill tone={f.together ? "green" : ""}>{t(f.together ? "firm.sharedOn" : "firm.sharedOff")}</Pill><Link className="btn light small" href={`/companies/${f.id}/month?month=${month}`} aria-label={`${t("firm.month")}: ${f.name}`}>{t("firm.month")}</Link><Link className="btn light small" href={`/companies/${f.id}#shared`} aria-label={`${t("firm.setup")}: ${f.name}`}>{t("firm.setup")}</Link></div>)}
        </section>
      )}
      {m.live ? (
        <>
          <p className="notice spaced">{fill(t("inv.liveText"), { n: monthName(lang, month), d: dateText(nextMonth(m.today)) })}</p>
          <div className="kpis">
            {kpi(t("inv.expected"), formatMoney(m.estimate.reduce((n, e) => n + e.sum.total, 0)), plural(lang, m.estimate.filter((e) => e.sum.total).length, "shops"))}
            {kpi(t("inv.plans"), formatMoney(expected), t("inv.net"))}
          </div>
          <div className="table-wrap"><table>
            <thead><tr><th>{t("nav.shopsGroup")}</th><th>{t("adm.plan")}</th><th className="right">{t("inv.net")}</th><th className="right">{t("inv.total")}</th><th /></tr></thead>
            <tbody>{m.estimate.map((e) => <tr key={e.id}><td><strong>{e.name}</strong></td><td>{planText(lang, e.lines, m.prices)}<small>{freeText(lang, e, m.today, 0)}</small></td><td className="right num">{formatMoney(e.sum.net)}</td><td className="right num"><strong>{formatMoney(e.sum.total)}</strong></td><td className="right"><Link className="btn light small" href={`/shop/${e.slug}/package`} aria-label={`${t("admin.details")}: ${e.name}`}>{t("admin.details")}</Link></td></tr>)}</tbody>
          </table></div>
        </>
      ) : (
        <>
          {m.waiting.length > 0 && <section className="panel spaced attention row between wrap"><div className="grow"><h2>{fill(t("inv.ready"), { n: plural(lang, m.waiting.length, "invoices") })}</h2><p className="sm muted">{m.waiting.join(", ")}</p></div><ActionButton lang={lang} action={prepareInvoicesAction} fields={{ month }} label="inv.prepareOnly" /></section>}
          {drafts.length > 0 && <section className="panel spaced row between wrap"><div className="grow"><h2>{fill(t("inv.drafts"), { n: drafts.length })}</h2><p className="sm muted">{t("inv.draftsText")}</p></div><ActionButton lang={lang} action={sendInvoicesAction} fields={{ month }} label="inv.sendAllOnly" icon="send" ask={{ title: t("inv.sendTitle"), text: fill(t("inv.sendText"), { s: sum(drafts) }), look: "" }} /></section>}
          <div className="kpis">
            {kpi(t("inv.all"), ...all)}{kpi(t("inv.status.paid"), ...paid)}{kpi(t("inv.open"), ...open)}
            {kpi(t("inv.status.overdue"), part((i) => i.shown === "overdue")[0], fill(t("inv.overdueAll"), { n: formatMoney(m.late) }))}
          </div>
          {!list.length ? <Empty title={t("inv.none")} text="" /> : (
            <div className="table-wrap"><table>
              <thead><tr><th>{t("inv.no")}</th><th>{t("nav.shopsGroup")}</th><th>{t("inv.date")}</th><th>{t("inv.due")}</th><th className="right">{t("inv.total")}</th><th>{t("order.status")}</th><th /></tr></thead>
              <tbody>{list.map((i) => (
                <tr key={i.id}>
                  <td><strong>{i.no || "–"}</strong></td><td>{i.shop}{i.together && <small>{t("inv.shared")}: {i.together.map((s) => s.name).join(", ")}</small>}</td><td>{i.sent ? dateText(i.sent) : "–"}</td><td>{i.due ? dateText(i.due) : "–"}</td><td className="right num">{formatMoney(i.sum.total)}</td><td><InvoicePill lang={lang} status={i.shown} /></td>
                  <td className="right"><span className="row nowrap end">
                    {i.status === "draft" && <ActionButton lang={lang} action={sendInvoiceAction} fields={{ id: i.id }} label="inv.send" about={i.shop} look="small" ask={{ title: `${t("inv.sendOneTitle")} ${i.shop}, ${formatMoney(i.sum.total)}`, text: t("inv.sendOneText"), look: "" }} />}
                    {i.status === "sent" && <ActionButton lang={lang} action={setInvoicePaidAction} fields={{ id: i.id, paid: "true" }} label="inv.pay" about={`${i.no}, ${i.shop}`} look="green small" />}
                    <Link className="btn light small" href={`/invoices/${i.id}`} aria-label={`${t("adm.open")}: ${i.no || i.shop}`}>{t("adm.open")}</Link>
                  </span></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </>
      )}
    </>
  );
}

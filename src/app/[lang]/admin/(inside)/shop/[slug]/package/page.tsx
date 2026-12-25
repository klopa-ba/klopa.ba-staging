import Link from "next/link";
import { billLines, isFree, monthOf } from "@/core/billing";
import { fill } from "@/i18n/texts";
import { answerPlanAction } from "@/server/actions";
import { rateOf, readBilling } from "@/server/billing";
import { sharedBy, shopInvoices } from "@/server/invoices";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { BillRows, InvoiceTable, PlanLines } from "@/ui/Bill";
import { askText, freeText, monthName } from "@/ui/billing-text";
import { Pill } from "@/ui/kit";
import { AgreedPrices, FreeForm, PlanForm } from "@/ui/PlanForms";
import { Refuse } from "@/ui/Refuse";
import { PlanHistory } from "@/ui/RequestHistory";

export const instant = false; // private page: read fresh for each person

/** What one shop pays: the package, single services, agreed prices, free months and its invoices. */
export default async function PackagePage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props), [b, invoices, firm] = await Promise.all([readBilling(me.id, shop.id), shopInvoices(me.id, shop.id), sharedBy(me.id, shop.id)]), { plan, prices, today, settings } = b, month = monthOf(today), rate = rateOf(settings);
  return (
    <div className="stack">
      {b.waiting.length > 0 && (
        <section className="panel attention">
          <div className="panel-head"><div><h2>{t("ask.title")}</h2><p>{t("ask.sub")}</p></div></div>
          {b.waiting.map((r) => <div key={r.id} className="list-line wrap"><strong className="grow">{askText(lang, r, prices)}</strong><span className="row nowrap"><ActionButton lang={lang} action={answerPlanAction} fields={{ branch: shop.id, id: r.id, yes: "true" }} label="admin.approve" about={askText(lang, r, prices)} look="green small" /><Refuse lang={lang} action={answerPlanAction} fields={{ branch: shop.id, id: r.id, yes: "false" }} label="admin.reject" about={askText(lang, r, prices)} hint="req.shopSees" /></span></div>)}
        </section>
      )}
      <div className="grid-2" style={{ margin: 0 }}>
        <section className="panel">
          <div className="panel-head"><h2>{t("sub.now")}</h2><AgreedPrices lang={lang} billing={b} /></div>
          <PlanLines lang={lang} lines={plan.lines} prices={prices} today={today} />
          {isFree(plan, today) && <p style={{ marginTop: 10 }}><Pill tone="green">{freeText(lang, plan, today, settings.free_months)}</Pill></p>}
        </section>
        <section className="panel"><div className="panel-head"><div><h2>{t("inv.thisMonth")}</h2><p>{fill(t("bill.until"), { n: monthName(lang, month) })}</p></div></div><BillRows lang={lang} lines={billLines(plan, plan.lines, prices, month)} rate={rate} /></section>
      </div>
      <PlanForm lang={lang} billing={b} rate={rate} />
      <FreeForm lang={lang} billing={b} />
      <PlanHistory lang={lang} billing={b} />
      <section className="panel"><h2 style={{ marginBottom: 10 }}>{t("inv.list")}</h2>{firm && <p className="notice spaced">{fill(t("inv.goesShared"), { n: firm.name })} <Link className="link" href={`/companies/${firm.id}`}>{t("firm.open")}</Link></p>}<InvoiceTable lang={lang} list={invoices} path="/invoices" shop={shop.id} /></section>
    </div>
  );
}

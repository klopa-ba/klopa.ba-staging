import Link from "next/link";
import { notFound } from "next/navigation";
import { plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { renameCompanyAction, renameOwnerAction, saveCompanyBillingAction } from "@/server/actions";
import { readCompanies } from "@/server/companies";
import { companyMonth, readCompanyBilling, sharedInvoices } from "@/server/invoices";
import { ActionForm } from "@/ui/ActionForm";
import { BillRows, BillSummary, InvoiceTable } from "@/ui/Bill";
import { monthName } from "@/ui/billing-text";
import { Field } from "@/ui/Field";
import { Icon } from "@/ui/Icon";
import { Pill, STATUS_TONE, VenueLogo, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

/** One business: its owners and all of its shops. */
export default async function CompanyPage({ params }: { params: Promise<{ lang: Lang; id: string }> }) {
  const me = await requireAdmin(), { lang, id } = await params, t = translator(lang), c = (await readCompanies(me.id)).find((x) => x.id === id);
  if (!c) notFound();
  const [bill, invoices, cost] = await Promise.all([readCompanyBilling(me.id, c.id), sharedInvoices(me.id, c.id), companyMonth(me.id, c.id)]);
  const bills = new Set(c.shops.filter((s) => s.company || s.jib).map((s) => `${s.company}|${s.jib}`)), day = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeZone: "Europe/Sarajevo" });
  return (
    <>
      <Link href="/companies" className="back"><Icon name="back" />{t("firm.title")}</Link>
      <WorkTitle title={c.name} sub={`${plural(lang, c.shops.length, "shops")}. ${t("crm.since")}: ${day.format(c.created)}`} />
      {c.twin && <p className="notice amber spaced">{t("firm.twinText")}</p>}
      <section className="panel spaced">
        <h2 style={{ marginBottom: 8 }}>{t("firm.names")}</h2>
        <ActionForm lang={lang} action={renameCompanyAction} button="shop.save" look="light" className="name-row" keep>
          <input type="hidden" name="business" value={c.id} />
          <Field label={t("crm.company")} name="name" defaultValue={c.name} minLength={2} maxLength={80} />
        </ActionForm>
        <p className="sm muted" style={{ marginTop: 6 }}>{t("firm.renameText")}</p>
        <h3 style={{ margin: "20px 0 8px" }}>{t("firm.owners")}</h3>
        {c.owners.map((o) => (
          <ActionForm key={o.id} lang={lang} action={renameOwnerAction} button="shop.save" look="light" className="name-row spaced" keep>
            <input type="hidden" name="business" value={c.id} /><input type="hidden" name="user" value={o.id} />
            <Field label={`${t("firm.ownerName")} (${o.username})`} name="name" defaultValue={o.name} minLength={2} maxLength={60} />
            {o.disabled && <Pill tone="red">{t("accounts.isOff")}</Pill>}
          </ActionForm>
        ))}
        {c.owners.length > 0 && <p className="sm muted">{t("firm.ownerText")}</p>}
        {!c.owners.length && <p className="muted sm">{t("firm.noOwner")}</p>}
        {c.others.length > 0 && <p className="notice more">{t("firm.others")} {c.others.map((x, i) => <span key={x.id}>{i > 0 && ", "}<Link className="link" href={`/companies/${x.id}`}>{x.name}</Link></span>)}. {t("firm.othersText")}</p>}
      </section>
      <section className="panel">
        <h2 style={{ marginBottom: 8 }}>{t("firm.shops")}</h2>
        {bills.size > 1 && !bill.together && <p className="notice amber">{t("firm.billsDiffer")}</p>}
        {!c.shops.length ? <p className="muted sm">{t("common.nothing")}</p> : <div className="table-wrap"><table>
          <thead><tr><th>{t("order.shop")}</th><th>{t("shops.services")}</th><th>{t("crm.billing")}</th><th>{t("admin.filter")}</th><th /></tr></thead>
          <tbody>{c.shops.map((s) => (
            <tr key={s.id}>
              <td><div className="row nowrap"><VenueLogo shop={s} small /><div><Link className="link strong" href={`/shop/${s.slug}`}>{s.name}</Link><small>{s.address}, {s.city}</small><small className="num">{s.phone}</small></div></div></td>
              <td>{s.services.map((x) => t(`service.${x}`)).join(", ")}<small>{t(s.listed ? "shops.listed" : "shops.link")}</small></td>
              <td>{s.company || <span className="muted">{t("data.missing")}</span>}{s.jib && <small className="num">{t("crm.jib")}: {s.jib}</small>}</td>
              <td><Pill tone={STATUS_TONE[s.status]}>{t(`status.${s.status}` as TextKey)}</Pill></td>
              <td className="right"><Link className="btn light small" href={`/shop/${s.slug}`} aria-label={`${t("admin.details")}: ${s.name}`}>{t("admin.details")}</Link></td>
            </tr>
          ))}</tbody>
        </table></div>}
      </section>
      {(c.shops.length > 1 || bill.together) && (
        <section id="shared" className="panel spaced stack" style={{ marginTop: 16, scrollMarginTop: 90 }}>
          <div><h2>{t("firm.bill")}</h2><p className="sm muted">{t("firm.billText")}</p></div>
          <ActionForm key={bill.company || c.name} lang={lang} action={saveCompanyBillingAction} button="shop.save" keep>
            <input type="hidden" name="business" value={c.id} />
            <label className="check"><input type="checkbox" name="together" defaultChecked={bill.together} />{t("firm.together")}</label>
            <Field label={t("crm.company")} name="firm" defaultValue={bill.company || c.name} maxLength={80} required={false} hint={t("crm.billingText")} />
            <Field label={t("crm.address")} name="bill_address" defaultValue={bill.address} maxLength={100} required={false} />
            <div className="field-row"><Field label={t("crm.jib")} name="jib" defaultValue={bill.jib} inputMode="numeric" maxLength={20} required={false} /><Field label={t("crm.vatNo")} name="vat_no" defaultValue={bill.vat_no} inputMode="numeric" maxLength={20} required={false} /></div>
            <Field label={t("crm.email")} name="email" type="email" defaultValue={bill.email} maxLength={120} required={false} />
          </ActionForm>
        </section>
      )}
      {cost.lines.length > 0 && (
        <section className="panel spaced stack">
          <div className="row between wrap"><div><h2>{t("firm.cost")}: {monthName(lang, cost.month)}</h2><p className="sm muted">{t("firm.costText")}</p></div><Link className="btn light" href={`/companies/${c.id}/month`}>{t("firm.monthAll")}</Link></div>
          <BillSummary lang={lang} lines={cost.lines} shops={cost.shops} rate={cost.sum.rate} />
          <BillRows lang={lang} lines={cost.lines} rate={cost.sum.rate} sum={cost.sum} shops={cost.shops} />
        </section>
      )}
      {invoices.length > 0 && <section className="panel"><h2 style={{ marginBottom: 10 }}>{t("firm.invoices")}</h2><InvoiceTable lang={lang} list={invoices} path="/invoices" /></section>}
    </>
  );
}

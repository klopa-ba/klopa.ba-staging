import Link from "next/link";
import { billLines, INVOICE_MONTHS, monthly, monthPlus, paidServices, shareOf, totals } from "@/core/billing";
import { localTime } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { fill, TEXTS, type TextKey } from "@/i18n/texts";
import { readCompany, readServices, shopHistory } from "@/server/admin-shops";
import { rateOf, readBilling, readUse } from "@/server/billing";
import { openContacts } from "@/server/contacts";
import { shopInvoices } from "@/server/invoices";
import { guestLink, shopForAdmin } from "@/server/manage-shops";
import { getCover, getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { Icon } from "@/ui/Icon";
import { Count, Pill } from "@/ui/kit";
import { planText } from "@/ui/billing-text";
import { MonthPick } from "@/ui/PlanForms";
import { QrCard } from "@/ui/QrCard";

export const instant = false; // private page: read fresh for each person

/** Overview of one shop: what is missing, who to call and what happened lately. */
export default async function AdminShopPage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props), base = `/shop/${shop.slug}`;
  const [{ owners, hasHours }, menu, cover, company, services, history, link, billing, invoices, contacts] = await Promise.all([shopForAdmin(me.id, shop.id), getMenu(me.id, shop.id), getCover(me.id, shop.id), readCompany(me.id, shop.id), readServices(me.id, shop.id), shopHistory(me.id, shop.id), guestLink(shop.slug), readBilling(me.id, shop.id), shopInvoices(me.id, shop.id), openContacts(me.id, shop.id)]);
  const day = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeZone: "Europe/Sarajevo" }), month = localTime(new Date()).day.slice(0, 7);
  const { plan, prices, today, settings } = billing, months = Array.from({ length: INVOICE_MONTHS }, (_, i) => monthPlus(month, -i)), query = (await props.searchParams)?.month, seen = months.find((m) => m === query) ?? month, use = await readUse(me.id, shop.id, seen), paid = paidServices(plan.lines, prices, today);
  const owed = invoices.filter((i) => i.status === "sent"), late = owed.some((i) => i.shown === "overdue");
  const dishes = menu.flatMap((c) => c.dishes), lines = history.flatMap((h) => (h.what === "services" || (h.what === "log" && h.action !== "opened_as_shop") ? [h] : [])), now = lines.filter((h) => localTime(h.at).day.startsWith(month)).length;
  const steps: [TextKey, boolean, string][] = [
    ["ready.email", Boolean(company.email), "data"], ["ready.company", Boolean(company.company && company.jib), "data"], ["shop.menu", dishes.length > 0, "menu"], ["hours.title", hasHours, "settings"],
    ["dash.description", Boolean(shop.description_bs), "data"], ["photo.cover", Boolean(cover), "settings"],
  ];
  const info = (label: TextKey, value: string) => <><dt>{t(label)}</dt><dd>{value || <span className="muted">{t("data.missing")}</span>}</dd></>;
  const kpi = (label: string, value: string | number, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  return (
    <>
      {contacts.length > 0 && (
        <section className="panel spaced attention">
          <div className="panel-head"><h2>{t("contact.openHere")} <Count n={contacts.length} /></h2><Link className="link" href={`${base}/crm`}>{t("adm.open")}</Link></div>
          {contacts.slice(0, 3).map((c) => <div key={c.id} className="list-line"><span className="grow wrap-text"><strong>{c.who || t("req.unknown")}</strong><br />{c.text.length > 160 ? `${c.text.slice(0, 160)}…` : c.text}{c.next_step && <><br /><small>{t("contact.next")}: {c.next_step}</small></>}</span></div>)}
        </section>
      )}
      <div className="kpis">
        {kpi(t("crm.bill"), formatMoney(totals(billLines(plan, plan.lines, prices, month), rateOf(settings)).total), t("crm.billNow"))}
        {kpi(t("sub.monthly"), formatMoney(monthly(plan.lines)), planText(lang, plan.lines, prices))}
        {kpi(t("crm.owed"), formatMoney(owed.reduce((n, i) => n + shareOf(i, shop.id), 0)), late ? t("inv.status.overdue") : t("crm.owedNote"))}
      </div>
      <div className="kpis quiet">
        {kpi(t("dash.dishes"), dishes.length, fill(t("menu.offN"), { n: dishes.filter((d) => !d.available).length }))}
        {kpi(t("adm.updates"), now, t("adm.updatesText"))}
        {kpi(t("adm.lastAny"), lines[0] ? day.format(lines[0].at) : "–", t("adm.updatesText"))}
        {kpi(t("crm.since"), day.format(shop.created_at), t("tab.sinceNote"))}
      </div>
      <div className="grid-2 wide-left">
        <div className="stack">
          <section className="panel">
            <div className="panel-head"><h2>{t("tab.latest")}</h2><Link className="link" href={`${base}/crm`}>{t("tab.allHistory")}</Link></div>
            {lines.slice(0, 8).map((h) => <div key={h.id} className="list-line"><span className="grow"><strong>{h.what === "services" ? t("log.shop_services") : `log.${h.action}` in TEXTS ? t(`log.${h.action}` as TextKey) : h.action}</strong>{h.what === "log" && <><br /><small>{h.who}</small></>}</span><small className="num">{day.format(h.at)}</small></div>)}
            {!lines.length && <p className="muted sm">{t("adm.noChanges")}</p>}
          </section>
          <section className="panel">
            <div className="panel-head"><div><h2>{t("use.title")}</h2><p>{t("use.sub")}</p></div></div>
            <MonthPick lang={lang} months={months} chosen={seen} path={base} />
            <div className="table-wrap"><table>
              <thead><tr><th>{t("use.service")}</th><th>{t("use.paid")}</th><th className="right">{t("use.count")}</th><th>{t("use.last")}</th></tr></thead>
              <tbody>{use.map((u) => <tr key={u.service}><td><strong>{t(`svc.${u.service}`)}</strong><small>{t(`use.unit.${u.service}` as TextKey)}</small></td><td>{paid.has(u.service) ? <Pill tone="green">{t("use.yes")}</Pill> : <Pill>{t("use.no")}</Pill>}</td><td className="right num">{u.n}</td><td>{u.last ? day.format(u.last) : "–"}</td></tr>)}</tbody>
            </table></div>
          </section>
          <section className="panel">
            <div className="panel-head"><h2>{t("setup.title")}</h2><Link className="link" href={`${base}/services`}>{t("dash.do")}</Link></div>
            <div className="row wrap">{services.services.map((s) => <Pill key={s} tone="green">{t(`service.${s}`)}</Pill>)}<Pill>{t(shop.listed ? "services.market" : "shops.link")}</Pill></div>
          </section>
        </div>
        <div className="stack">
          <section className="panel">
            <div className="panel-head"><h2>{t("crm.contact")}</h2><Link className="link" href={`${base}/data`}>{t("dash.do")}</Link></div>
            <dl className="detail-list">{info("crm.person", company.person || owners.map((o) => o.name).join(", "))}{info("shop.phone", shop.phone)}{info("crm.email", company.email)}{info("crm.company", company.company)}{info("crm.jib", company.jib)}{info("shop.address", `${shop.address}, ${shop.city}`)}</dl>
          </section>
          {company.remind_on && <p className="notice"><strong>{t("crm.remind")}, {company.remind_on.split("-").reverse().join(".")}.</strong><br />{company.remind_text}</p>}
          <section className="panel">
            <h2 style={{ marginBottom: 8 }}>{t("dash.ready")} <small>{steps.filter((s) => s[1]).length}/{steps.length}</small></h2>
            {steps.map(([label, ok, page]) => <Link key={label} className={`list-line setup ${ok ? "ok" : ""}`} href={`${base}/${page}`}><span className={`feed-ic ${ok ? "green" : "amber"}`}><Icon name={ok ? "check" : "edit"} /></span><span className="grow">{t(label)}</span>{!ok && <span className="link">{t("dash.do")}</span>}</Link>)}
          </section>
          <section className="panel stack"><h2>{t("shop.qr")}</h2><QrCard lang={lang} shop={shop} title={t("shop.menu")} text={t("qr.menuText")} link={link} /></section>
        </div>
      </div>
    </>
  );
}

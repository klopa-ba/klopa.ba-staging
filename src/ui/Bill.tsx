import type { ReactNode } from "react";
import Link from "next/link";
import { byService, byShop, endOf, isPaid, shareOf, totals, type BillLine, type InvoiceStatus, type Line, type PaidService, type Prices } from "@/core/billing";
import { dayPlus } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import type { Company, CompanyMonth, Invoice } from "@/server/invoices";
import { billedName, dateText, serviceName, lineName, monthName } from "./billing-text";
import { Icon } from "./Icon";
import { Logo, Pill, type Tone } from "./kit";

/* Bills and invoices, the same for the shop and for Admin. As in js/business/billing.js of the prototype. */

const signed = (n: number) => (n < 0 ? `−${formatMoney(-n)}` : formatMoney(n));

/** Lines of a bill with the total. `beside` puts a button at the end of a line. */
export function BillRows({ lang, lines, rate, sum, beside, shops }: { lang: Lang; lines: BillLine[]; rate: number; sum?: { net: number; vat: number; total: number }; beside?: (line: BillLine, n: number) => ReactNode; /** On a shared invoice: every shop has its own part. */ shops?: { id: string; name: string }[] | null }) {
  const t = translator(lang), s = sum ?? totals(lines, rate), row = (name: string, value: number, look: string) => <div className={`bill-row ${look}`}><span>{name}</span><small /><b className="num">{signed(value)}</b></div>;
  const about = (l: BillLine) => {
    if (l.kind === "manual" || l.kind === "messages") return "";
    if (l.kind === "ad") return dateText(l.on);
    const dates = l.days === l.of ? "" : `${dateText(l.from)} – ${dateText(l.until)}, ${fill(t("bill.days"), { a: l.days, b: l.of })}`;
    const free = l.paid === l.days ? "" : l.paid ? fill(t("bill.partFree"), { n: plural(lang, l.days - l.paid, "days") }) : t("bill.free");
    return [dates, free].filter(Boolean).join(". ");
  };
  const one = (l: BillLine, n: number) => (
        <div key={n} className="bill-row"><span>{l.kind === "manual" ? l.text : l.kind === "messages" ? `${t("msg.title")} (${plural(lang, l.count, "messages")})` : l.kind === "ad" ? `${t(`mkt.kind.${l.place as "brand"}`)}, ${plural(lang, l.count, "days")}` : billedName(lang, l)}{about(l) && <small>{about(l)}</small>}{"inside" in l && l.inside && <small>{t("inv.inside")}: {l.inside.map((x) => serviceName(lang, x)).join(", ")}</small>}</span><small className="num">{"price" in l && `${formatMoney(l.price)}/${t("inv.perMonth")}`}</small><b className="num">{signed(l.amount)}</b>{beside?.(l, n)}</div>
  );
  const parts = shops && byShop(lines, shops), part = (name: string, p: { rows: { line: BillLine; n: number }[]; net: number }) => <><h3 className="bill-shop">{name}</h3>{p.rows.map((r) => one(r.line, r.n))}{!p.rows.length && <p className="muted sm">{t("bill.empty")}</p>}{row(t(rate ? "inv.partNet" : "inv.part"), p.net, "sub part")}</>;
  return (
    <div className="bill">
      {parts ? <>{parts.shops.map((p) => <section key={p.shop.id}>{part(p.shop.name, p)}</section>)}{parts.whole.rows.length > 0 && <section>{part(t("inv.whole"), parts.whole)}</section>}</> : lines.map(one)}
      {!lines.length && <p className="muted sm">{t("bill.empty")}</p>}
      {rate > 0 && <>{row(t("bill.net"), s.net, "sub")}{row(fill(t("bill.vat"), { n: rate }), s.vat, "sub")}</>}
      {row(t("inv.total"), s.total, "total")}
    </div>
  );
}

/** At the top of a shared invoice: what each shop costs, and what each service costs in all shops. Both add up to the same amount. */
export function BillSummary({ lang, lines, shops, rate }: { lang: Lang; lines: BillLine[]; shops: { id: string; name: string }[]; rate: number }) {
  const t = translator(lang), parts = byShop(lines, shops), net = totals(lines, 0).net;
  const name = (l: BillLine) => (l.kind === "manual" ? t("inv.byHand") : l.kind === "messages" ? t("msg.title") : l.kind === "ad" ? t("inv.places") : billedName(lang, l));
  const list = (title: string, rows: { key: string; name: string; net: number }[]) => (
    <section><h3>{title}</h3>{rows.map((r) => <div key={r.key} className="bill-row"><span>{r.name}</span><small /><b className="num">{signed(r.net)}</b></div>)}<div className="bill-row part"><span>{t(rate ? "inv.partNet" : "inv.total")}</span><small /><b className="num">{signed(net)}</b></div></section>
  );
  return (
    <div className="bill bill-summary">
      {list(t("inv.byShop"), [...parts.shops.map((p) => ({ key: p.shop.id, name: p.shop.name, net: p.net })), ...(parts.whole.rows.length ? [{ key: "whole", name: t("inv.whole"), net: parts.whole.net }] : [])])}
      {list(t("inv.byService"), byService(lines).map((x) => ({ key: x.key, name: name(x.line), net: x.net })))}
    </div>
  );
}

const TONE: Record<InvoiceStatus, Tone> = { draft: "", sent: "blue", overdue: "red", paid: "green" };
export const InvoicePill = ({ lang, status }: { lang: Lang; status: InvoiceStatus }) => <Pill tone={TONE[status]}>{translator(lang)(`inv.status.${status}`)}</Pill>;

const Party = ({ lang, c, title }: { lang: Lang; c: Company; title: string }) => { const t = translator(lang); return <div><small>{title}</small><strong>{c.name}</strong><span>{c.address}</span>{c.jib && <span>{t("crm.jib")}: {c.jib}</span>}{c.vat_no && <span>{t("crm.vatNo")}: {c.vat_no}</span>}{c.email && <span>{c.email}</span>}</div>; };

/** The overview of a company for one month, to print or save. It has no number and is not an invoice. */
export function MonthDoc({ lang, data: m }: { lang: Lang; data: CompanyMonth }) {
  const t = translator(lang);
  return (
    <article className="invoice">
      <header><Logo /><div><h2>{t("firm.month")}</h2><p>{monthName(lang, m.month)}{m.live && ` (${t("inv.running")})`}</p><p>{plural(lang, m.shops.length, "shops")}</p></div></header>
      <div className="invoice-sides">
        <Party lang={lang} c={m.seller} title={t("inv.from")} /><Party lang={lang} c={m.buyer} title={t("firm.monthFor")} />
        <div><small>{t("firm.monthInvoices")}</small>{m.invoices.map((i) => <span key={i.id}>{i.no || t("inv.status.draft")}{i.together ? "" : `, ${i.shop}`}: {t(`inv.status.${i.shown}`)}</span>)}{!m.invoices.length && <span>{t("inv.none")}</span>}<span>{t("firm.monthOn")}: {dateText(m.today)}</span></div>
      </div>
      <BillSummary lang={lang} lines={m.lines} shops={m.shops} rate={m.sum.rate} />
      <BillRows lang={lang} lines={m.lines} rate={m.sum.rate} sum={m.sum} shops={m.shops} />
      <footer>{m.open.length > 0 && <p>{fill(t("firm.monthOpen"), { n: m.open.join(", ") })}</p>}{!m.sum.rate && <p>{t("inv.noVat")}</p>}<p>{t("firm.monthNot")}</p></footer>
    </article>
  );
}

/** The invoice as a document. The same is shown on the page and printed. */
export function InvoiceDoc({ lang, invoice: i, beside }: { lang: Lang; invoice: Invoice; beside?: (line: BillLine, n: number) => ReactNode }) {
  const t = translator(lang);
  return (
    <article className="invoice">
      <header><Logo /><div><h2>{t("inv.one")} {i.no || `(${t("inv.status.draft").toLowerCase()})`}</h2><p>{monthName(lang, i.month)}</p>{i.together && <p>{t("inv.shared")}, {plural(lang, i.together.length, "shops")}</p>}</div></header>
      <div className="invoice-sides">
        <Party lang={lang} c={i.seller} title={t("inv.from")} /><Party lang={lang} c={i.buyer} title={t("inv.to")} />
        <div><small>{t("inv.dates")}</small>{i.sent ? <><span>{t("inv.date")}: {dateText(i.sent)}</span><span>{t("inv.due")}: <strong>{dateText(i.due!)}</strong></span></> : <span>{t("inv.noDate")}</span>}{i.paid && <span>{t("inv.paidOn")}: {dateText(i.paid)}</span>}</div>
      </div>
      {i.together && <BillSummary lang={lang} lines={i.lines} shops={i.together} rate={i.sum.rate} />}
      <BillRows lang={lang} lines={i.lines} rate={i.sum.rate} sum={i.sum} beside={beside} shops={i.together} />
      <footer>
        {i.seller.account && <p>{t("inv.account")}: <strong>{i.seller.account}</strong>{i.seller.bank && `, ${i.seller.bank}`}. {i.no && fill(t("inv.ref"), { n: i.no })}</p>}
        {!i.sum.rate && <p>{t("inv.noVat")}</p>}<p>{t("inv.notFiscal")}</p>
      </footer>
    </article>
  );
}

/** The invoices of one shop, or the shared ones of a company. `shop` also shows the part of this shop on a shared invoice. `path` can depend on the invoice. */
export function InvoiceTable({ lang, list, path, shop, named }: { lang: Lang; list: Invoice[]; path: string | ((i: Invoice) => string); shop?: string; /** Say the company too, for an owner of several. */ named?: boolean }) {
  const t = translator(lang);
  if (!list.length) return <p className="muted sm">{t("inv.none")}</p>;
  return (
    <div className="table-wrap"><table>
      <thead><tr><th>{t("inv.no")}</th><th>{t("inv.month")}</th><th>{t("inv.due")}</th><th className="right">{t("inv.total")}</th><th>{t("order.status")}</th><th /></tr></thead>
      <tbody>{list.map((i) => <tr key={i.id}><td><strong>{i.no || "–"}</strong>{named && <small>{i.shop}</small>}{i.together && <small>{t("inv.shared")}, {plural(lang, i.together.length, "shops")}</small>}</td><td>{monthName(lang, i.month)}</td><td>{i.due ? dateText(i.due) : "–"}</td><td className="right num">{formatMoney(i.sum.total)}{shop && i.together && <small>{fill(t("inv.ofIt"), { n: formatMoney(shareOf(i, shop)) })}</small>}</td><td><InvoicePill lang={lang} status={i.shown} /></td><td className="right"><Link className="btn light small" href={`${typeof path === "string" ? path : path(i)}/${i.id}`} aria-label={`${t("adm.open")}: ${i.no || monthName(lang, i.month)}`}>{t("adm.open")}</Link></td></tr>)}</tbody>
    </table></div>
  );
}

/** What the shop pays for now, with the days. */
export function PlanLines({ lang, lines, prices, today }: { lang: Lang; lines: Line[]; prices: Prices; today: string }) {
  const t = translator(lang), now = lines.filter((l) => isPaid(l, today));
  if (!now.length) return <p className="muted sm">{t("sub.none")}</p>;
  return now.map((l) => <div key={l.id} className="list-line"><span className="grow"><strong>{lineName(lang, l, prices)}</strong><br /><small>{l.to ? fill(t("sub.until"), { n: dateText(dayPlus(l.to, -1)) }) : fill(t("sub.since"), { n: dateText(l.from) })}</small></span>{l.to && <Pill tone="amber">{t("sub.ends")}</Pill>}<b className="num">{formatMoney(l.price)}/{t("inv.perMonth")}</b></div>);
}

/** The last day of a service that ends, as text. Empty when it goes on. */
export const lastDay = (lines: Line[], prices: Prices, service: PaidService, today: string) => { const end = endOf(lines, prices, service, today); return end ? dateText(dayPlus(end, -1)) : ""; };
export const Tick = ({ children }: { children: ReactNode }) => <li><Icon name="check" />{children}</li>;

"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { billLines, changePlan, COMING, covers, csvText, extrasOf, monthly, monthOf, nextMonth, openLines, packageOf, PAID_SERVICES, paidServices, type PaidService } from "@/core/billing";
import { dayPlus } from "@/core/hours";
import { formatAmount, formatMoney } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";
import { addInvoiceLineAction, saveFreeAction, savePlanAction, savePricesAction } from "@/server/actions";
import type { Billing } from "@/server/billing";
import { ActionForm } from "./ActionForm";
import { BillRows } from "./Bill";
import { dateText, lineName, monthName, packageName, serviceName } from "./billing-text";
import { Field, Select } from "./Field";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { toast } from "./toast";

/** Admin chooses a package and single services, and sees the bill before saving. The rules are the same as on the server. */
export function PlanForm({ lang, billing: b, rate }: { lang: Lang; billing: Billing; rate: number }) {
  const t = translator(lang), { plan, prices, today } = b, now = packageOf(plan.lines), own = extrasOf(plan.lines), saved = plan.lines.map((l) => `${l.id}${l.to}`).join();
  const [pack, setPack] = useState(now), [extras, setExtras] = useState<PaidService[]>(own), [seen, setSeen] = useState(saved);
  if (seen !== saved) { setSeen(saved); setPack(now); setExtras(own); } // something was saved: begin again from it
  const inside = prices.packages.find((p) => p.id === pack)?.services ?? [], chosen = extras.filter((x) => !inside.includes(x));
  const next = changePlan(plan.lines, prices, today, pack, chosen, b.services.some((s) => s !== "reservations") || !chosen.includes("reservations"));
  const key = (lines: typeof next) => openLines(lines).map((l) => l.kind + l.ref).sort().join(), same = key(next) === key(plan.lines), stays = new Set(openLines(next).flatMap((l) => covers(l, prices))), lost = [...paidServices(plan.lines, prices, today)].filter((s) => !stays.has(s) && s !== "menu"), month = monthOf(today);
  return (
    <section className="panel stack">
      <div><h2>{t("sub.change")}</h2><p className="sm muted">{t("sub.changeSub")}</p></div>
      <ActionForm lang={lang} action={savePlanAction} button="sub.save" keep>
        <input type="hidden" name="branch" value={plan.id} />
        <fieldset className="stack tight"><legend className="label">{t("sub.package")}</legend><div className="pack-pick">
          {[...prices.packages.map((p) => ({ id: p.id, title: `${packageName(lang, p.id, prices)}, ${formatMoney(p.price)}/${t("inv.perMonth")}`, text: p.services.map((s) => serviceName(lang, s)).join(", ") })), { id: "", title: t("sub.custom"), text: t("sub.customText") }].map((p) => (
            <label key={p.id} className="radio-card"><input type="radio" name="pack" value={p.id} checked={pack === p.id} onChange={() => setPack(p.id)} /><span><strong>{p.title}</strong><small>{p.text}</small></span></label>
          ))}
        </div></fieldset>
        <fieldset className="stack tight"><legend className="label">{t("sub.single")}</legend><div className="svc-pick">
          {PAID_SERVICES.filter((s) => s !== "menu").map((s) => {
            const has = inside.includes(s), coming = COMING.includes(s) && !own.includes(s);
            return <label key={s} className="check"><input type="checkbox" name="extras" value={s} disabled={has || coming} checked={has || extras.includes(s)} onChange={(e) => setExtras(e.target.checked ? [...extras, s] : extras.filter((x) => x !== s))} /><span className="grow">{serviceName(lang, s)}</span><small className="num">{COMING.includes(s) ? t("sub.coming") : formatMoney(prices.services[s])}</small></label>;
          })}
        </div></fieldset>
        <p className="sm muted">{t("sub.byServicesAdmin")}</p>
        <div aria-live="polite">
          {same ? <p className="notice">{t("sub.noChange")}</p> : (
            <div className="sub-preview">
              <p><strong>{fill(t("sub.next"), { n: formatMoney(monthly(next)) })}</strong> <span className="muted">({fill(t("sub.before"), { n: formatMoney(monthly(plan.lines)) })})</span></p>
              {lost.length > 0 && <p className="bad sm">{fill(t("sub.lost"), { n: lost.map((s) => serviceName(lang, s)).join(", "), d: dateText(dayPlus(nextMonth(today), -1)) })}</p>}
              {plan.status !== "pending" && plan.status !== "rejected" && <><p className="label">{monthName(lang, month)}</p><BillRows lang={lang} lines={billLines(plan, next, prices, month)} rate={rate} /></>}
            </div>
          )}
        </div>
      </ActionForm>
    </section>
  );
}

export function FreeForm({ lang, billing: { plan, settings } }: { lang: Lang; billing: Billing }) {
  const t = translator(lang);
  return (
    <section className="panel stack">
      <div><h2>{t("sub.free")}</h2><p className="sm muted">{t("sub.freeSub")}</p></div>
      <ActionForm key={plan.freeUntil} lang={lang} action={saveFreeAction} button="shop.save" look="light" keep>
        <input type="hidden" name="branch" value={plan.id} />
        <Field label={t("adm.freeUntil")} name="free" type="date" defaultValue={plan.freeUntil ?? ""} required={false} hint={plan.status === "pending" ? fill(t("adm.freeHint"), { n: settings.free_months }) : undefined} />
      </ActionForm>
    </section>
  );
}

/** Prices for this shop only, for example a discount. */
export function AgreedPrices({ lang, billing: { plan, prices } }: { lang: Lang; billing: Billing }) {
  const t = translator(lang), [open, setOpen] = useState(false), router = useRouter(), lines = openLines(plan.lines);
  if (!lines.length) return null;
  return (
    <>
      <button type="button" className="btn light small" onClick={() => setOpen(true)}><Icon name="edit" />{t("sub.prices")}</button>
      {open && (
        <Modal lang={lang} title={t("sub.prices")} sub={plan.name} onClose={() => setOpen(false)}>
          <ActionForm lang={lang} action={savePricesAction} button="shop.save" keep onDone={() => { setOpen(false); router.refresh(); }} beside={<button type="button" className="btn light" onClick={() => setOpen(false)}>{t("app.back")}</button>}>
            <input type="hidden" name="branch" value={plan.id} />
            <p className="sm muted">{t("sub.pricesText")}</p>
            {lines.map((l) => <Field key={l.id} label={`${lineName(lang, l, prices)} (KM)`} name={`price-${l.id}`} inputMode="decimal" maxLength={8} autoComplete="off" defaultValue={formatAmount(l.price)} />)}
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

// ---------- Invoices ----------
export function InvoiceLineForm({ lang, id, shops }: { lang: Lang; id: string; /** On a shared invoice: the shop that the line is for. */ shops?: { id: string; name: string }[] | null }) {
  const t = translator(lang);
  return (
    <section className="panel stack invoice-add">
      <div><h2>{t("inv.addLine")}</h2><p className="sm muted">{t("inv.addLineText")}</p></div>
      <ActionForm lang={lang} action={addInvoiceLineAction} button="inv.add" look="light">
        <input type="hidden" name="id" value={id} />
        {shops && <Select label={t("inv.lineShop")} name="lineShop"><option value="">{t("inv.whole")}</option>{shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
        <div className="field-row"><Field label={t("inv.lineText")} name="lineText" maxLength={80} autoComplete="off" /><Field label={t("inv.lineAmount")} name="amount" maxLength={10} autoComplete="off" /></div>
      </ActionForm>
    </section>
  );
}

/** Prints the invoice on the page on one sheet, without its buttons. */
export function PrintInvoice({ lang }: { lang: Lang }) {
  const t = translator(lang);
  function print() {
    const page = document.createElement("div"), copy = document.querySelector(".invoice")!.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("button").forEach((b) => b.remove());
    page.className = "print-receipt page";
    page.append(copy);
    document.body.append(page);
    document.body.classList.add("printing");
    window.print();
    document.body.classList.remove("printing");
    page.remove();
  }
  return <button type="button" className="btn light" onClick={print}><Icon name="printer" />{t("inv.print")}</button>;
}

/** Saves the list as a file that Excel opens. */
export function SaveCsv({ lang, name, rows }: { lang: Lang; name: string; rows: (string | number)[][] }) {
  const t = translator(lang), link = useRef<string>(undefined);
  useEffect(() => () => { if (link.current) URL.revokeObjectURL(link.current); }, []);
  function save() {
    if (link.current) URL.revokeObjectURL(link.current);
    const a = document.createElement("a");
    a.href = link.current = URL.createObjectURL(new Blob([csvText(rows)], { type: "text/csv;charset=utf-8" }));
    a.download = name;
    a.click();
    toast(t("rep.csvDone"));
  }
  return <button type="button" className="btn light" onClick={save}><Icon name="download" />{t("rep.csv")}</button>;
}

/** The month is in the web address. */
export function MonthPick({ lang, months, chosen, path }: { lang: Lang; months: string[]; chosen: string; path: string }) {
  const t = translator(lang), router = useRouter();
  return <div className="filter-bar"><select className="input" aria-label={t("inv.month")} value={chosen} onChange={(e) => router.replace(`${path}?month=${e.target.value}`, { scroll: false })}>{months.map((m, i) => <option key={m} value={m}>{monthName(lang, m)}{!i && ` (${t("inv.running")})`}</option>)}</select></div>;
}

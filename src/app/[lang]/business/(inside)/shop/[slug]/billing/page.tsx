import Link from "next/link";
import { redirect } from "next/navigation";
import { billLines, BY_SETUP, COMING, extrasOf, FUNCTION_NAMES, FUNCTIONS, isFree, monthOf, PAID_SERVICES, packageOf, paidServices } from "@/core/billing";
import { formatMoney } from "@/core/menu";
import { fill, type TextKey } from "@/i18n/texts";
import { askPlanAction } from "@/server/actions";
import { rateOf, readBilling } from "@/server/billing";
import { shopInvoices } from "@/server/invoices";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { BillRows, InvoiceTable, lastDay, PlanLines, Tick } from "@/ui/Bill";
import { askText, freeText, FUNCTION_TEXT, monthName, packageName, serviceName } from "@/ui/billing-text";
import { Icon, type IconName } from "@/ui/Icon";
import { Pill, WorkTitle } from "@/ui/kit";
import { PlanHistory } from "@/ui/RequestHistory";

export const instant = false; // private page: read fresh for each person

const ICON: Record<string, IconName> = { languages: "globe", orders: "bike", tables: "qr", reservations: "calendar", loyalty: "gift", campaigns: "percent", reviews: "star", reports: "chart", google: "star", promotions: "percent", daily: "clock", cash: "cash", messages: "send" };

/** What the shop pays, what it can ask for and its invoices. Only for the owner. */
export default async function BillingPage(props: ShopProps) {
  const { me, lang, t, shop, role, base } = await openShop(props, true);
  if (role !== "owner") redirect(base);
  const [b, invoices] = await Promise.all([readBilling(me.id, shop.id), shopInvoices(me.id, shop.id)]), { plan, prices, today, settings } = b;
  const now = packageOf(plan.lines), extras = extrasOf(plan.lines), has = paidServices(plan.lines, prices, today), month = monthOf(today), rate = rateOf(settings), off = plan.off.filter((f) => FUNCTION_NAMES.includes(f) && (!FUNCTIONS[f] || has.has(FUNCTIONS[f])));
  const ask = (kind: "package" | "on" | "off" | "function", ref: string, label: TextKey, look = "light small") => {
    if (b.waiting.some((r) => r.kind === kind && r.ref === ref)) return <Pill tone="amber">{t("ask.waiting")}</Pill>;
    if (props.as || plan.status !== "active") return null; // Admin changes it on its own page
    const price = kind === "package" ? prices.packages.find((p) => p.id === ref)!.price : kind === "on" ? prices.services[ref as keyof typeof prices.services] : null, name = askText(lang, { kind, ref }, prices);
    return <ActionButton lang={lang} action={askPlanAction} fields={{ branch: shop.id, kind, ref }} label={label} about={name} look={look} ask={{ title: `${name}${price === null ? "" : `, ${formatMoney(price)}/${t("inv.perMonth")}${rate ? ` ${t("bill.noVat")}` : ""}`}`, text: t(kind === "off" ? "ask.offText" : kind === "function" ? "ask.moduleText" : "ask.text"), look: "" }} />;
  };
  return (
    <>
      <WorkTitle title={t("biz.billing")} sub={t("bill.sub")} />
      <div className="stack">
        <div className="grid-2" style={{ margin: 0 }}>
          <section className="panel"><div className="panel-head"><h2>{t("sub.now")}</h2>{(isFree(plan, today) || plan.status === "pending") && <Pill tone="green">{freeText(lang, plan, today, settings.free_months)}</Pill>}</div><PlanLines lang={lang} lines={plan.lines} prices={prices} today={today} /><small className="under">{t("sub.rule")}</small></section>
          <section className="panel"><div className="panel-head"><div><h2>{t("inv.thisMonth")}</h2><p>{fill(t("bill.until"), { n: monthName(lang, month) })}</p></div></div><BillRows lang={lang} lines={billLines(plan, plan.lines, prices, month)} rate={rate} /><small className="under">{t("inv.payNote")}</small></section>
        </div>
        <section>
          <h2 style={{ marginBottom: 12 }}>{t("sub.packages")}</h2>
          <div className="plans">{prices.packages.map((p) => (
            <article key={p.id} className={`plan ${p.id === now ? "mine" : ""}`}>
              <div className="row between"><h3>{packageName(lang, p.id, prices)}</h3>{p.id === now && <Pill tone="green">{t("sub.mine")}</Pill>}</div>
              <p className="plan-price"><b className="num">{formatMoney(p.price)}</b> / {t("inv.perMonth")}</p>
              <ul className="ticks">{p.services.map((s) => <Tick key={s}><span>{serviceName(lang, s)}{COMING.includes(s) && <small className="muted"> ({t("sub.coming").toLowerCase()})</small>}</span></Tick>)}</ul>
              {p.id !== now && ask("package", p.id, "ask.package", "block")}
            </article>
          ))}</div>
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>{t("sub.single")}</h2><p>{t("sub.singleSub")}</p></div></div>
          {PAID_SERVICES.filter((s) => s !== "menu").map((s) => {
            const ends = lastDay(plan.lines, prices, s, today), alone = !BY_SETUP.includes(s) && !COMING.includes(s);
            return (
              <div key={s} className="list-line svc-line">
                <span className={`feed-ic ${has.has(s) ? "green" : ""}`}><Icon name={ICON[s]} /></span>
                <span className="grow"><strong>{serviceName(lang, s)}</strong><br /><small>{t(`svc.text.${s}`)}</small></span>
                <span className="num">{formatMoney(prices.services[s])}/{t("inv.perMonth")}</span>
                {COMING.includes(s) ? <Pill>{t("sub.coming")}</Pill> : ends ? <Pill tone="amber">{fill(t("sub.until"), { n: ends })}</Pill> : has.has(s) && !extras.includes(s) ? <Pill tone="green">{t("sub.inPackage")}</Pill>
                  : alone ? (has.has(s) ? ask("off", s, "ask.stop") ?? <Pill tone="green">{t("use.paid")}</Pill> : ask("on", s, "ask.one")) : has.has(s) ? <Pill tone="green">{t("use.paid")}</Pill> : <Link className="btn light small" href={`${base}/services`} aria-label={`${t("ask.one")}: ${serviceName(lang, s)}`}>{t("ask.one")}</Link>}
              </div>
            );
          })}
          <small className="under">{t("sub.byServices")} <Link className="link" href={`${base}/services`}>{t("adm.open")}</Link></small>
        </section>
        {off.length > 0 && <section className="panel"><div className="panel-head"><div><h2>{t("mod.offList")}</h2><p>{t("mod.offListSub")}</p></div></div>{off.map((f) => <div key={f} className="list-line svc-line"><span className="feed-ic"><Icon name={ICON[f]} /></span><span className="grow"><strong>{t(FUNCTION_TEXT[f])}</strong><br /><small>{t(`mod.text.${f}`)}</small></span>{ask("function", f, "ask.one")}</div>)}</section>}
        <PlanHistory lang={lang} billing={b} />
        <section className="panel"><h2 style={{ marginBottom: 10 }}>{t("inv.mine")}</h2><InvoiceTable lang={lang} list={invoices} path={`${base}/billing`} shop={shop.id} /></section>
      </div>
    </>
  );
}

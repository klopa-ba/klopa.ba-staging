import Link from "next/link";
import { billLines, isFree, monthly, monthOf, packageOf, totals } from "@/core/billing";
import { dayPlus } from "@/core/hours";
import { formatMoney, plain } from "@/core/menu";
import { SERVICES, STATUSES } from "@/core/shop";
import { plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { listAttention } from "@/server/admin-shops";
import { listApplications } from "@/server/applications";
import { ENDING_DAYS, rateOf, readAllPlans } from "@/server/billing";
import { readOpen } from "@/server/invoices";
import { listMyShops } from "@/server/my-shops";
import { ApplicationLine } from "@/ui/ApplicationLine";
import { askText, freeText, monthName, packageName, planShort } from "@/ui/billing-text";
import { Icon } from "@/ui/Icon";
import { Count, Empty, Pill, STATUS_TONE, VenueLogo, WorkTitle } from "@/ui/kit";
import { Segment } from "@/ui/Segment";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** New registrations first, then all shops with search and filters. */
export default async function ShopsPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), chosen = await searchParams, one = (key: string) => { const x = chosen[key]; return typeof x === "string" ? x : ""; };
  const [all, { open, types }, facts, { plans, prices, today, settings, waiting }, bills] = await Promise.all([listMyShops(me.id), listApplications(me.id), listAttention(me.id), readAllPlans(me.id), readOpen(me.id)]), find = plain(one("q").trim()), day = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeZone: "Europe/Sarajevo" });
  const plan = (id: string) => plans.find((p) => p.id === id)!, owes = (id: string) => bills.open.filter((i) => i.branch === id), soon = dayPlus(today, ENDING_DAYS), month = monthOf(today);
  const REASONS = { asked: (id: string) => facts.get(id)!.asked, remind: (id: string) => facts.get(id)!.due, quiet: (id: string) => facts.get(id)!.quiet, late: (id: string) => owes(id).some((i) => i.shown === "overdue"), ending: (id: string) => isFree(plan(id), today) && plan(id).freeUntil! <= soon }, only = one("only") in REASONS ? (one("only") as keyof typeof REASONS) : "";
  const shops = all.filter((s) => (!only || REASONS[only](s.id)) &&
    (!one("pack") || (packageOf(plan(s.id).lines) || "single") === one("pack")) && (!one("status") || s.status === one("status")) && (!one("town") || s.city === one("town")) && (!one("service") || s.services.some((x) => x === one("service")))
    && (!one("seen") || (s.listed ? "listed" : "link") === one("seen")) && plain(`${s.name} ${s.business} ${s.city} ${s.phone} ${facts.get(s.id)!.words}`).includes(find));
  const pick = (name: string, label: TextKey, options: [string, string][]) => <select className="input" name={name} aria-label={t(label)} defaultValue={one(name)}><option value="">{t(label)}</option>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>;
  const view = (id: string) => { const p = new URLSearchParams(Object.entries(chosen).filter((x): x is [string, string] => typeof x[1] === "string" && x[0] !== "only")); if (id) p.set("only", id); return `/shops?${p}`; };
  return (
    <>
      <WorkTitle title={t("shops.objects")} sub={plural(lang, all.filter((s) => s.status === "active").length, "shops")}><Link className="btn" href="/new"><Icon name="plus" />{t("admin.add")}</Link></WorkTitle>
      {open.length > 0 && <section className="panel spaced attention"><h2 style={{ marginBottom: 8 }}>{t("admin.newOnes")} <Count n={open.length} /></h2>{open.map((a) => <ApplicationLine key={a.id} lang={lang} a={a} types={types} />)}</section>}
      {waiting.length > 0 && <section className="panel spaced attention"><h2 style={{ marginBottom: 8 }}>{t("ask.title")} <Count n={waiting.length} /></h2>{waiting.map((r) => <div key={r.id} className="list-line wrap"><VenueLogo shop={r} small /><span className="grow"><strong>{r.name}</strong><br /><small>{askText(lang, r, prices)}</small></span><Link className="btn light small" href={`/shop/${r.slug}/package`} aria-label={`${t("adm.open")}: ${r.name}`}>{t("adm.open")}</Link></div>)}</section>}
      <div className="filter-bar"><Segment label={t("nav.shopsGroup")} chosen={only} options={[{ id: "", text: t("changes.all"), href: view("") }, ...(Object.keys(REASONS) as (keyof typeof REASONS)[]).map((k) => ({ id: k, text: `${t(`attn.${k}`)} (${all.filter((s) => REASONS[k](s.id)).length})`, href: view(k) }))]} /></div>
      <SearchForm path="/shops">
        <input type="hidden" name="only" value={only} />
        <input className="input grow" type="search" name="q" defaultValue={one("q")} placeholder={t("admin.search")} aria-label={t("admin.search")} />
        {pick("service", "admin.allServices", SERVICES.map((s) => [s, t(`service.${s}`)]))}
        {pick("pack", "adm.allPacks", [...prices.packages.map((p): [string, string] => [p.id, packageName(lang, p.id, prices)]), ["single", t("sub.custom")]])}
        {pick("seen", "admin.visibility", [["listed", t("shops.listed")], ["link", t("shops.link")]])}
        {pick("town", "home.allTowns", [...new Set(all.map((s) => s.city))].map((c) => [c, c]))}
        {pick("status", "admin.allStatuses", STATUSES.map((s) => [s, t(`status.${s}`)]))}
      </SearchForm>
      {!shops.length ? <Empty title={t("home.nothing")} text={t("home.nothingText")} /> : (
        <div className="table-wrap"><table>
          <thead><tr><th>{t("nav.shopsGroup")}</th><th>{t("shops.services")}</th><th>{t("adm.plan")}</th><th className="right">{t("crm.bill")}</th><th className="right">{t("crm.owed")}</th><th>{t("adm.last")}</th><th>{t("admin.filter")}</th><th /></tr></thead>
          <tbody>
            {shops.map((s) => (
              <tr key={s.id}>
                <td><div className="row nowrap"><VenueLogo shop={s} small /><div><Link className="link strong" href={`/shop/${s.slug}`}>{s.name}</Link><small>{s.business}</small><small>{s.city}, {s.phone}</small></div></div></td>
                <td>{s.services.map((x) => t(`service.${x}`)).join(", ")}<small>{t(s.listed ? "shops.listed" : "shops.link")}</small></td>
                <td>{planShort(lang, plan(s.id).lines, prices)}<small>{[`${formatMoney(monthly(plan(s.id).lines))}/${t("inv.perMonth")}`, freeText(lang, plan(s.id), today, settings.free_months)].filter(Boolean).join(", ")}</small></td>
                <td className="right num">{formatMoney(totals(billLines(plan(s.id), plan(s.id).lines, prices, month), rateOf(settings)).total)}<small>{monthName(lang, month)}</small></td>
                <td className="right num">{owes(s.id).length ? <>{formatMoney(owes(s.id).reduce((n, i) => n + i.sum.total, 0))}{REASONS.late(s.id) && <> <Pill tone="red">{t("inv.status.overdue")}</Pill></>}</> : "–"}</td>
                <td>{facts.get(s.id)!.last ? day.format(facts.get(s.id)!.last!) : "–"}</td>
                <td><Pill tone={STATUS_TONE[s.status]}>{t(`status.${s.status}` as TextKey)}</Pill>{facts.get(s.id)!.remind && <> <Pill tone="amber">{facts.get(s.id)!.remind!.split("-").reverse().join(".")}.</Pill></>}</td>
                <td className="right"><Link className="btn light small" href={`/shop/${s.slug}`} aria-label={`${t("admin.details")}: ${s.name}`}>{t("admin.details")}</Link></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </>
  );
}

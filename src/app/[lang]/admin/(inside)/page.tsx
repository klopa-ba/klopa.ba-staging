import Link from "next/link";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readOverview } from "@/server/overview";
import { Bars, Hbars } from "@/ui/charts";
import { Count, Empty, say, WorkTitle } from "@/ui/kit";
import { Segment } from "@/ui/Segment";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ days?: string }> };
const TODO = 9;

/** The first page of Admin. It counts only what exists: orders, income and customers follow with their phases. */
export default async function OverviewPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), days = (await searchParams).days === "7" ? 7 : 30, o = await readOverview(me.id, days);
  const active = o.shops.filter((s) => s.status === "active"), pending = o.shops.filter((s) => s.status === "pending"), updates = o.perDay.reduce((n, d) => n + d.n, 0);
  const todo = [
    ...o.open.map((a) => ({ id: a.id, text: `${t("feed.application")}: ${a.name}`, href: "/applications" })),
    ...pending.map((s) => ({ id: s.id, text: `${t("adm.pendingShop")}: ${s.name}`, href: `/shop/${s.slug}` })),
    ...o.asked.map((s) => ({ id: `${s.id}r`, text: `${t("feed.request")}: ${s.name}`, href: `/shop/${s.slug}/services` })),
    ...o.reminders.map((s) => ({ id: `${s.id}m`, text: `${s.name}: ${s.remind_text}`, href: `/shop/${s.slug}/crm` })),
  ];
  const group = (labels: string[]) => [...new Set(labels)].map((label) => ({ label, value: labels.filter((x) => x === label).length })).sort((a, b) => b.value - a.value);
  const kpi = (label: string, value: number, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  const when = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeZone: "Europe/Sarajevo" });
  return (
    <>
      {!me.protected && <p className="notice red" style={{ marginBottom: 16 }}>{t("protect.title")}: <Link href="/protect" className="link">{t("protect.start")}</Link></p>}
      <WorkTitle title={t("adm.overview")} sub={t("adm.overviewText")}><Segment label={t("adm.period")} chosen={String(days)} options={[{ id: "7", text: t("adm.days7"), href: "/?days=7" }, { id: "30", text: t("adm.days30"), href: "/" }]} /></WorkTitle>
      <div className="kpis">
        {kpi(t("adm.active"), active.length, fill(t("adm.waitingN"), { n: pending.length }))}
        {kpi(t("adm.applied"), o.applied, fill(t("adm.openN"), { n: o.open.length }))}
        {kpi(t("adm.updates"), updates, t("adm.updatesText"))}
        {kpi(t("adm.dishes"), o.dishes, fill(t("adm.photosN"), { n: o.photos }))}
        {kpi(t("adm.accounts"), o.accounts, t("adm.accountsText"))}
      </div>
      <div className="grid-2 wide-left">
        <section className="panel">
          <div className="panel-head"><div><h2>{t("adm.perDay")}</h2><p>{t("adm.perDayText")}</p></div></div>
          <Bars label={t("adm.perDay")} list={o.perDay.map((d) => { const [, m, x] = d.day.split("-").map(Number); return { value: d.n, label: `${x}.${m}.`, tip: `${x}.${m}.: ${plural(lang, d.n, "changes")}` }; })} />
        </section>
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>{t("adm.todo")} <Count n={todo.length} /></h2>
          <div className="todo-list">
            {todo.slice(0, TODO).map((x) => <Link key={x.id} className="list-line" href={x.href}><span className="grow">{x.text}</span><span className="link">{t("adm.open")}</span></Link>)}
            {!todo.length && <p className="muted sm">{t("adm.allDone")}</p>}
            {todo.length > TODO && <p className="muted sm">{fill(t("adm.more"), { n: todo.length - TODO })}</p>}
          </div>
        </section>
      </div>
      <div className="grid-2">
        <section className="panel"><div className="panel-head"><h2>{t("adm.byTown")}</h2></div><Hbars label={t("adm.byTown")} list={group(active.map((s) => s.city))} /></section>
        <section className="panel"><div className="panel-head"><h2>{t("adm.byType")}</h2></div><Hbars label={t("adm.byType")} list={group(o.types.map((x) => say(lang, x)))} /></section>
      </div>
      <section className="panel">
        <div className="panel-head"><h2>{t("adm.busy")}</h2></div>
        {!o.busy.length ? <Empty title={t("adm.noChanges")} text="" /> : (
          <div className="table-wrap"><table>
            <thead><tr><th>{t("nav.shopsGroup")}</th><th className="right">{t("adm.updates")}</th><th>{t("tab.latest")}</th></tr></thead>
            <tbody>{o.busy.map(({ shop: s, n, last }) => <tr key={s.id}><td><Link className="link" href={`/shop/${s.slug}`}>{s.name}</Link><small>{s.city}</small></td><td className="right num">{n}</td><td>{when.format(last)}</td></tr>)}</tbody>
          </table></div>
        )}
      </section>
      <p className="notice" style={{ marginTop: 24 }}>{t("adm.later")}</p>
    </>
  );
}

import { isFree, monthly } from "@/core/billing";
import { CHANNELS } from "@/core/orders";
import { REPORT_DAYS, weekdayOf } from "@/core/reports";
import { dayPlus } from "@/core/hours";
import { fill } from "@/i18n/texts";
import { readBilling, readFunctions } from "@/server/billing";
import { readReport } from "@/server/reports";
import { openShop, type ShopProps } from "@/server/shop-page";
import { FunctionOff } from "@/ui/FunctionOff";
import { Empty, WorkTitle } from "@/ui/kit";
import { SaveCsv } from "@/ui/PlanForms";
import { channelText, longDay, ReportBody, reportRows } from "@/ui/Reports";
import { SearchForm } from "@/ui/SearchForm";
import { Segment } from "@/ui/Segment";

export const instant = false; // private page: read fresh for each person

/** Sales, dishes, guests and speed of the last days. For the owner and the manager; only the owner also sees what Klopa costs. */
export default async function ReportsPage(props: ShopProps) {
  const { me, lang, t, shop, role, base, klopa } = await openShop(props, true), owner = role === "owner", query = await props.searchParams;
  if (!klopa && !(await readFunctions(me.id, shop.id)).reports) return <FunctionOff lang={lang} me={me.id} branch={shop.id} name="reports" owner={owner} canAsk={!props.as} base={base} />;
  const days = REPORT_DAYS.find((d) => String(d) === query?.days) ?? 30, only = CHANNELS.find((c) => c === query?.type) ?? "", path = `${base}/reports`;
  const [r, billing] = await Promise.all([readReport(me.id, shop.id, days, only), owner && !only ? readBilling(me.id, shop.id) : null]);
  const { from, to } = r.period, range = days === 1 ? `${t(`day.${weekdayOf(from) as 0}`)}, ${longDay(from)}` : `${longDay(from)} – ${longDay(dayPlus(to, -1))}`;
  // The subscription pays for all services together, so it is not taken off the sales of one.
  const plan = billing && (isFree(billing.plan, billing.today) ? 0 : Math.round((monthly(billing.plan.lines) * days) / 30));
  return (
    <>
      <WorkTitle title={t("biz.reports")} sub={`${range} ${fill(t(days === 1 ? "rep.compareDay" : "rep.compare"), { n: days })}`} />
      <SearchForm path={path}>
        <Segment label={t("loy.period")} chosen={String(days)} options={REPORT_DAYS.map((d) => ({ id: String(d), text: t(`rep.days${d}`), href: `${path}?${new URLSearchParams({ days: String(d), ...(only ? { type: only } : {}) })}` }))} />
        <input type="hidden" name="days" value={days} />
        <select className="input" name="type" aria-label={t("order.type")} defaultValue={only}><option value="">{t("rep.allChannels")}</option>{CHANNELS.map((c) => <option key={c} value={c}>{channelText(lang, c)}</option>)}</select>
        {r.now.n > 0 && <span style={{ marginLeft: "auto" }}><SaveCsv lang={lang} name={`klopa-${shop.slug}-${from}-${dayPlus(to, -1)}.csv`} rows={reportRows(lang, r)} /></span>}
      </SearchForm>
      {r.now.n ? <ReportBody lang={lang} r={r} only={only} plan={plan} /> : <Empty title={t("rep.noneTitle")} text={t("rep.noneText")} pic="coffee" />}
    </>
  );
}

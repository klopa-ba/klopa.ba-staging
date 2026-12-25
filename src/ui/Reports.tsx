import type { ReactNode } from "react";
import { formatAmount, formatMoney } from "@/core/menu";
import { change, niceMax, weekdayOf, type Finding, type ReportDays, type Slot } from "@/core/reports";
import { CHANNELS, type Channel } from "@/core/orders";
import { starText } from "@/core/reviews";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import type { ReportView } from "@/server/reports";
import { Hbars } from "./charts";
import { Icon, type IconName } from "./Icon";
import { say } from "./kit";

/* The parts of the page "Izvještaji", with the same look as in the prototype (js/business/reports.js). */

/** The colours of the prototype call the tables "dinein". */
const KEY: Record<Channel, "dinein" | "pickup" | "delivery"> = { tables: "dinein", pickup: "pickup", delivery: "delivery" }, CHANNEL_ICON: Record<Channel, IconName> = { tables: "table", pickup: "bag", delivery: "bike" };
export const channelText = (lang: Lang, c: Channel) => translator(lang)(`type.${KEY[c]}`);
export const num = (lang: Lang, x: number, digits = 0) => starText(lang, x.toFixed(digits));
export const percent = (lang: Lang, a: number, b: number, digits = 0) => `${b ? num(lang, (a / b) * 100, digits) : "0"} %`;
/** "21.12." */
const short = (day: string) => `${Number(day.slice(8))}.${Number(day.slice(5, 7))}.`;
export const longDay = (day: string) => `${day.split("-").reverse().map(Number).join(".")}.`;
const dayName = (lang: Lang, weekday: number) => translator(lang)(`day.${weekday as 0}`), inText = (lang: Lang, weekday: number) => (lang === "en" ? dayName(lang, weekday) : dayName(lang, weekday).toLowerCase());
export const slotName = (lang: Lang, s: Slot) => (s.day ? `${dayName(lang, weekdayOf(s.day))}, ${longDay(s.day)}` : `${s.hour}:00–${s.hour! + 1}:00`);
const minutes = (x: number | null) => (x === null ? "–" : `${Math.round(x)} min`);

/** "▲ 12,5 % od prije" */
export function Delta({ lang, now, before }: { lang: Lang; now: number; before: number }) {
  const t = translator(lang), c = change(now, before);
  if (c === null) return <span className="delta">{t("rep.noCompare")}</span>;
  const flat = Math.abs(c) < 0.5, up = c > 0;
  return <><span className={`delta ${flat ? "" : up ? "good" : "bad"}`}>{flat ? "=" : up ? "▲" : "▼"} {num(lang, Math.abs(c), 1)} %</span> <span>{t("rep.vs")}</span></>;
}
/** Pieces more or less. */
const Trend = ({ now, before }: { now: number; before: number }) => (now === before ? <span className="delta">=</span> : <span className={`delta ${now > before ? "good" : "bad"}`}>{now > before ? "▲" : "▼"} {Math.abs(now - before)}</span>);

function Spark({ values }: { values: number[] }) {
  if (values.length < 3) return null;
  const max = Math.max(1, ...values), points = values.map((x, i) => `${((i / (values.length - 1)) * 100).toFixed(1)},${(26 - (x / max) * 23).toFixed(1)}`).join(" ");
  return <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polygon points={`0,28 ${points} 100,28`} /><polyline points={points} /></svg>;
}
const Kpi = ({ title, value, note, values }: { title: string; value: ReactNode; note: ReactNode; values?: number[] | false }) => <div className="kpi rep-kpi"><span>{title}</span><b className="num">{value}</b><small>{note}</small>{values && <Spark values={values} />}</div>;
const Panel = ({ title, sub, look = "", children }: { title: string; sub?: string; look?: string; children: ReactNode }) => <section className={`panel ${look}`}><div className="panel-head"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div></div>{children}</section>;
const Line = ({ name, value, strong }: { name: string; value: ReactNode; strong?: boolean }) => <div className="list-line"><span className="grow">{strong ? <strong>{name}</strong> : name}</span>{strong ? <strong className="num">{value}</strong> : <span className="num">{value}</span>}</div>;

/** Sales of each day or hour, stacked by service. The pale bar behind shows the period before. */
export function StackedBars({ lang, slots, only }: { lang: Lang; slots: Slot[]; only: Channel | "" }) {
  const t = translator(lang), max = niceMax(Math.max(100, ...slots.map((s) => Math.max(s.value, s.was)))), every = Math.ceil(slots.length / 10), top = slots.reduce((best, s, i) => (s.value > slots[best].value ? i : best), 0), high = (x: number) => ({ height: `${(x / max) * 100}%` });
  return (
    <>
      <div className="stacked-wrap">
        <div className="y-axis" aria-hidden="true">{[1, 0.5, 0].map((f) => <span key={f}>{formatAmount(Math.round(max * f)).replace(/,00$/, "")}</span>)}</div>
        <div className="stacked" role="group" aria-label={t("rep.revenue")}>
          {slots.map((s, i) => {
            const tip = [slotName(lang, s), `${formatMoney(s.value)}, ${plural(lang, s.n, "orders")}`, ...CHANNELS.flatMap((c, k) => (s.by[k] ? [`${channelText(lang, c)}: ${formatMoney(s.by[k])}`] : [])), `${t("rep.before")}: ${formatMoney(s.was)}`].join("\n");
            return (
              <div key={i} className={`stack-col ${i >= slots.length / 2 ? "flip" : ""}`} tabIndex={0} role="img" data-tip={tip} aria-label={tip}>
                <div className="plot">
                  {s.was > 0 && <b className="was" style={high(s.was)} />}
                  {i === top && s.value > 0 && <span className="direct" style={{ bottom: `${(s.value / max) * 100}%` }}>{formatMoney(s.value)}</span>}
                  <div className="pile" style={high(s.value)}>{CHANNELS.map((c, k) => s.by[k] > 0 && <i key={c} className={`key ${KEY[c]}`} style={{ flex: s.by[k] }} />)}</div>
                </div>
                <span className={`axis ${s.day && [5, 6].includes(weekdayOf(s.day)) ? "weekend" : ""}`}>{(slots.length - 1 - i) % every ? "" : s.day ? short(s.day) : `${s.hour}h`}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="legend">{CHANNELS.filter((c) => (only ? c === only : slots.some((s) => s.by[CHANNELS.indexOf(c)]))).map((c) => <span key={c}><i className={`key ${KEY[c]}`} />{channelText(lang, c)}</span>)}<span><i className="key was-key" />{t("rep.before")}</span>{slots.length > 0 && slots[0].day && <span>{t("rep.weekend")}</span>}</div>
    </>
  );
}

/** Weekday and hour: darker means more orders. */
export function Heat({ lang, heat }: { lang: Lang; heat: ReportView["heat"] }) {
  const t = translator(lang);
  return (
    <>
      <div className="heat-scroll" tabIndex={0} role="region" aria-label={t("rep.when")}>
        <div className="heat" style={{ "--cols": heat.hours.length } as React.CSSProperties}>
          <span />{heat.hours.map((h) => <span key={h}>{h}</span>)}
          {heat.days.map((d) => [<span key={d.weekday} className="day">{dayName(lang, d.weekday).slice(0, 3)}</span>, ...d.n.map((n, i) => { const h = heat.hours[i], tip = `${dayName(lang, d.weekday)} ${h}–${h + 1}h\n${plural(lang, n, "orders")}`; return <i key={`${d.weekday}-${h}`} role="img" aria-label={tip} data-tip={tip} style={{ "--v": `${Math.round((n / heat.max) * 100)}%` } as React.CSSProperties} />; })])}
        </div>
      </div>
      <div className="legend"><span>0</span><span className="heat-scale" aria-hidden="true" /><span>{fill(t("rep.moreOrders"), { n: heat.max })}</span></div>
    </>
  );
}

function findingText(lang: Lang, f: Finding): [IconName, string] {
  const t = translator(lang);
  if (f.kind === "peak") return ["clock", fill(t("rep.find.peak"), { a: f.from, b: f.to, p: percent(lang, f.share, 1) })];
  if (f.kind === "days") return ["chart", fill(t("rep.find.days"), { a: inText(lang, f.best), av: formatMoney(f.bestValue), b: inText(lang, f.worst), bv: formatMoney(f.worstValue) })];
  if (f.kind === "channel") return [CHANNEL_ICON[f.channel], fill(t(f.diff > 0 ? "rep.find.up" : "rep.find.down"), { c: channelText(lang, f.channel), n: formatMoney(Math.abs(f.diff)) })];
  return ["star", fill(t("rep.find.dish"), { n: say(lang, f.dish), d: f.more })];
}
/** Why an order was lost: the reason of the shop, or that the guest cancelled or did not come. */
const lostText = (lang: Lang, x: { status: string; reason: string | null }) => translator(lang)((x.reason ? (x.status === "unfulfilled" ? `fail.${x.reason}` : `reject.${x.reason}`) : `col.${x.status}`) as TextKey);
export const periodText = (lang: Lang, days: ReportDays) => translator(lang)(`rep.period${days}`);

/** `plan` is what the subscription costs for this period. Null for managers, who do not see what the shop pays, and while only one service is shown. */
export function ReportBody({ lang, r, only, plan }: { lang: Lang; r: ReportView; only: Channel | ""; plan: number | null }) {
  const t = translator(lang), { now, before, slots } = r, many = r.period.days > 1, c = change(now.revenue, before.revenue), label = periodText(lang, r.period.days), food = r.dishes.reduce((n, d) => n + d.value, 0), day = t(many ? "crm.date" : "rep.hour");
  const headline = fill(t(c === null ? "rep.headPlain" : Math.abs(c) < 0.5 ? "rep.headSame" : c > 0 ? "rep.headUp" : "rep.headDown"), { p: label, n: formatMoney(now.revenue), c: num(lang, Math.abs(c ?? 0), 1) });
  return (
    <>
      <p className="rep-head">{headline}</p>
      <div className="kpis">
        <Kpi title={t("rep.revenue")} value={formatMoney(now.revenue)} note={<Delta lang={lang} now={now.revenue} before={before.revenue} />} values={many && slots.map((s) => s.value)} />
        <Kpi title={t("cash.orders")} value={now.n} note={<Delta lang={lang} now={now.n} before={before.n} />} values={many && slots.map((s) => s.n)} />
        <Kpi title={t("rep.average")} value={formatMoney(now.average)} note={<Delta lang={lang} now={now.average} before={before.average} />} values={many && slots.map((s) => (s.n ? s.value / s.n : 0))} />
        <Kpi title={t("rep.lost")} value={now.lost} note={fill(t("rep.lostNote"), { p: percent(lang, now.lost, now.all, 1), n: formatMoney(now.lostValue) })} />
      </div>
      <Panel title={t(many ? "rep.byDay" : "rep.byHour")} sub={t("rep.byDaySub")} look="spaced"><StackedBars lang={lang} slots={slots} only={only} /></Panel>
      <div className="grid-2 wide-left">
        <Panel title={t("rep.channels")}>{r.channels.map((x) => (
          <div key={x.channel} className="channel-row">
            <div className="row between"><strong>{channelText(lang, x.channel)}</strong><strong className="num">{formatMoney(x.value)}</strong></div>
            <div className="track"><i className={`key ${KEY[x.channel]}`} style={{ width: `${now.revenue ? (x.value / now.revenue) * 100 : 0}%` }} /></div>
            <div className="row between wrap"><small>{plural(lang, x.n, "orders")}, {percent(lang, x.value, now.revenue)}</small><small>{fill(t("rep.avgN"), { n: formatMoney(x.n ? Math.round(x.value / x.n) : 0) })}</small><small><Delta lang={lang} now={x.value} before={x.was} /></small></div>
          </div>
        ))}</Panel>
        <section className="panel insight"><h2>{t("rep.findTitle")}</h2><ul>{r.findings.map((f) => { const [icon, text] = findingText(lang, f); return <li key={f.kind}><Icon name={icon} /><span>{text}</span></li>; })}</ul></section>
      </div>
      {many && (
        <div className="grid-2 wide-left">
          <Panel title={t("rep.when")} sub={t("rep.whenSub")}><Heat lang={lang} heat={r.heat} /></Panel>
          <Panel title={t("rep.guests")} sub={fill(t("rep.guestsSub"), { n: r.guests.n })}><Hbars label={t("rep.guests")} list={[{ label: t("rep.once"), value: r.guests.once }, { label: t("rep.twice"), value: r.guests.twice }, { label: t("rep.often"), value: r.guests.often }]} /><small style={{ display: "block", marginTop: 12 }}>{t("rep.guestsNote")}</small></Panel>
        </div>
      )}
      <div className="grid-2 wide-left">
        <Panel title={t("rep.top")}>
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>{t("rep.dish")}</th><th className="right">{t("rep.qty")}</th><th className="right">{t("rep.revenue")}</th><th className="right">{t("rep.share")}</th><th className="right">{t("rep.trend")}</th></tr></thead>
            <tbody>{r.dishes.slice(0, 10).map((d, i) => <tr key={d.dish ?? d.name_bs}><td className="num muted">{i + 1}</td><td><strong>{say(lang, d)}</strong></td><td className="right num">{d.qty}</td><td className="right num">{formatMoney(d.value)}</td><td className="right num">{percent(lang, d.value, food, 1)}</td><td className="right"><Trend now={d.qty} before={d.was} /></td></tr>)}</tbody>
          </table></div>
        </Panel>
        <div className="stack">
          <Panel title={t("rep.cats")}><Hbars label={t("rep.cats")} list={r.categories.map((x) => ({ label: say(lang, x), value: x.value, show: formatMoney(x.value), tip: percent(lang, x.value, food, 1) }))} /></Panel>
          {many && r.slow.length > 0 && <Panel title={t("rep.slow")} sub={t("rep.slowSub")}>{r.slow.map((d) => <Line key={d.id} name={say(lang, d)} value={fill(t("rep.pcs"), { n: d.qty })} />)}</Panel>}
        </div>
      </div>
      <div className="grid-2 wide-left">
        <Panel title={t("roi.title")} sub={t("roi.sub")}>
          {r.promo.n || r.messages.sent || r.messages.n ? (
            <div className="table-wrap"><table>
              <thead><tr><th>{t("roi.what")}</th><th className="right">{t("roi.cost")}</th><th className="right">{t("cash.orders")}</th><th className="right">{t("rep.revenue")}</th><th className="right">{t("roi.back")}</th></tr></thead>
              <tbody>{[...r.ads.map((a) => ({ name: t(`mkt.kind.${a.kind}`), has: a.had || a.n, ...a })), { name: `${t("msg.title")} (${r.messages.sent})`, has: r.messages.sent || r.messages.n, ...r.messages }, { name: t("rep.codes"), has: r.promo.n, ...r.promo }].filter((x) => x.has).map((x) => (
                <tr key={x.name}><td><strong>{x.name}</strong></td><td className="right num">{x.cost === null ? "–" : formatMoney(x.cost)}</td><td className="right num">{x.n}</td><td className="right num">{formatMoney(x.value)}</td><td className="right num">{x.cost ? `${num(lang, x.value / x.cost, 1)} ×` : "–"}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <p className="muted sm">{t("roi.none")}</p>}
          <small className="under">{t("roi.note")}</small>
        </Panel>
        {!only && <Panel title={t("visit.title")} sub={t("visit.sub")}><Line name={t("visit.all")} value={r.visits.menu} /><Line name={t("visit.qr")} value={r.visits.qr} /><Line name={t("visit.orders")} value={now.byGuests} /><Line name={t("visit.rate")} value={r.visits.menu ? percent(lang, Math.min(now.byGuests, r.visits.menu), r.visits.menu, 1) : "–"} strong /></Panel>}
      </div>
      <div className="grid-3">
        <Panel title={t("rep.speed")} sub={t("rep.speedSub")}>
          <Line name={t("rep.speed.accept")} value={r.speed.accept === null ? "–" : `${num(lang, r.speed.accept, 1)} min`} /><Line name={t(r.speed.measured ? "rep.speed.prep" : "rep.speed.total")} value={minutes(r.speed.prep)} /><Line name={t("rep.speed.p90")} value={minutes(r.speed.most)} /><Line name={t("rep.speed.lunch")} value={minutes(r.speed.lunch)} /><Line name={t("rep.speed.dinner")} value={minutes(r.speed.dinner)} />
        </Panel>
        {r.zones.length > 0 && (
          <Panel title={t("rep.zones")} sub={t("rep.zonesSub")}>
            <div className="table-wrap"><table>
              <thead><tr><th>{t("rep.zone")}</th><th className="right">{t("rep.qtyShort")}</th><th className="right">{t("rep.avgTime")}</th><th className="right">{t("rep.onTime")}</th></tr></thead>
              <tbody>{r.zones.map((z) => <tr key={z.zone}><td>{fill(t("zone.n"), { n: z.zone })}</td><td className="right num">{z.n}</td><td className="right num">{minutes(z.minutes)}</td><td className="right num">{percent(lang, z.onTime, z.n)}</td></tr>)}</tbody>
            </table></div>
          </Panel>
        )}
        {r.atTables.n > 0 && <Panel title={t("rep.tables")} sub={fill(t("rep.tablesSub"), { a: formatMoney(Math.round(r.atTables.value / r.atTables.n)) })}><Hbars label={t("rep.tables")} list={r.tables.slice(0, 6).map((x) => ({ label: fill(t("table.n"), { n: x.table }), value: x.value, show: formatMoney(x.value), tip: plural(lang, x.n, "orders") }))} /></Panel>}
        <Panel title={t(plan === null ? "rep.moneyIn" : "rep.money")}>
          <Line name={t("cash.food")} value={formatMoney(r.money.food)} /><Line name={t("cash.fees")} value={formatMoney(r.money.fees)} />
          {r.money.rewards > 0 && <Line name={t("loy.receipt")} value={`−${formatMoney(r.money.rewards)}`} />}{r.money.codes > 0 && <Line name={t("rep.codes")} value={`−${formatMoney(r.money.codes)}`} />}{plan !== null && plan > 0 && <Line name={t("rep.plan")} value={`−${formatMoney(plan)}`} />}
          <Line name={t(plan === null ? "rep.revenue" : "rep.left")} value={`${now.revenue < (plan ?? 0) ? "−" : ""}${formatMoney(Math.abs(now.revenue - (plan ?? 0)))}`} strong />
        </Panel>
        <Panel title={t("rep.lostWhy")}>{r.lost.map((x) => <Line key={x.status + x.reason} name={`${lostText(lang, x)} (${x.n})`} value={formatMoney(x.value)} />)}{!r.lost.length && <p className="muted sm">{t("rep.lostNone")}</p>}</Panel>
      </div>
      <details className="panel rep-table">
        <summary>{t(many ? "rep.tableDays" : "rep.tableHours")}</summary>
        <div className="table-wrap"><table>
          <thead><tr><th>{day}</th><th className="right">{t("cash.orders")}</th>{CHANNELS.map((x) => <th key={x} className="right">{channelText(lang, x)}</th>)}<th className="right">{t("cart.total")}</th><th className="right">{t("rep.before")}</th></tr></thead>
          <tbody>{slots.map((s) => <tr key={s.day ?? s.hour}><td>{slotName(lang, s)}</td><td className="right num">{s.n}</td>{s.by.map((x, i) => <td key={CHANNELS[i]} className="right num">{formatMoney(x)}</td>)}<td className="right num"><strong>{formatMoney(s.value)}</strong></td><td className="right num">{formatMoney(s.was)}</td></tr>)}</tbody>
        </table></div>
      </details>
    </>
  );
}

/** The table by day or hour as a file. Excel with Bosnian settings expects decimal commas. */
export function reportRows(lang: Lang, r: ReportView): (string | number)[][] {
  const t = translator(lang), many = r.period.days > 1;
  return [[t(many ? "crm.date" : "rep.hour"), t("cash.orders"), ...CHANNELS.map((c) => `${channelText(lang, c)} (KM)`), `${t("rep.discounts")} (KM)`, `${t("cart.total")} (KM)`], ...r.slots.map((s) => [s.day ?? slotName(lang, s), s.n, ...s.by.map(formatAmount), formatAmount(s.discounts), formatAmount(s.value)])];
}

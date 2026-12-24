import Link from "next/link";
import { dayPlus, MIN, moment } from "@/core/hours";
import * as rules from "@/core/marketing";
import { AD_KINDS, type AdKind, type AdRow } from "@/core/marketing";
import { formatAmount, formatMoney, plain } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { allowAdsAction, answerAttemptAction, approveAdAction, moveAdAction, sameRowsAction, saveAdPricesAction, saveAlertRulesAction, saveAutoAction, saveWordsAction, stopAdAction } from "@/server/actions";
import { readMarketing, resultIn, type AdCampaign, type AdResult, type Marketing } from "@/server/marketing";
import { ActionButton } from "@/ui/ActionButton";
import { ActionForm } from "@/ui/ActionForm";
import { AD_ICON, CAMP_TONE } from "@/ui/ad-look";
import { DayPick, GuestTown, MoveRow, OwnBanner, OwnBannerButton, PauseAd, RejectAd } from "@/ui/AdAdmin";
import { BannerBox } from "@/ui/Banner";
import { CampaignButton, CampaignDesk, PlanBar } from "@/ui/CampaignDesk";
import { Bars, Hbars } from "@/ui/charts";
import { Field, TextField } from "@/ui/Field";
import { Icon } from "@/ui/Icon";
import { Count, Pill, VenueLogo, WorkTitle, type Tone } from "@/ui/kit";
import { KindTag, MARKETING_TABS, MarketingTabs, ShopLine, type MarketingTab } from "@/ui/MarketingTabs";
import { dateText, orderDate } from "@/ui/order-text";
import { SaveCsv } from "@/ui/PlanForms";
import { SearchForm } from "@/ui/SearchForm";
import { Segment } from "@/ui/Segment";
import { Toggle } from "@/ui/Toggle";

export const instant = false; // private page: read fresh for each person

type Query = Partial<Record<"tab" | "days" | "town" | "day" | "q" | "kind" | "city" | "status" | "view", string | string[]>>;
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Query> };
type Part = { lang: Lang; m: Marketing };
const DAYS = [7, 30, 90] as const, ANSWER_TONE: Record<string, Tone> = { pending: "amber", approved: "green", rejected: "red" };
const sum = <T,>(list: T[], of: (x: T) => number) => list.reduce((n, x) => n + of(x), 0);
const rate = (lang: Lang, x: { views: number; clicks: number }) => (x.views ? `${((x.clicks / x.views) * 100).toFixed(1).replace(".", lang === "en" ? "." : ",")} %` : "–");
const Nothing = ({ text }: { text: string }) => <p className="muted sm">{text}</p>;
const running = (m: Marketing) => m.campaigns.flatMap((c) => (c.campaign ? [c.campaign] : []));
/** Income is counted on the day of the approval. */
const paid = (m: Marketing, from: string, to: string, kind?: AdKind, branch?: string) => sum(m.campaigns.filter((c) => c.status === "approved" && (!kind || c.kind === kind) && (!branch || c.branch === branch) && inDays(c.answered!, from, to)), (c) => c.price);
const inDays = (at: number, from: string, to: string) => { const day = rules.dayOf(at); return day >= from && day <= to; };
const paidMessages = (m: Marketing, from: string, to: string, branch?: string) => sum(m.messages.bought.filter((x) => (!branch || x.branch === branch) && inDays(x.at, from, to)), (x) => x.price);

/** Marketing in tabs: results, requests, who stands where, every campaign, protection and prices. */
export default async function MarketingPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams, text = (k: keyof Query) => { const x = query[k]; return typeof x === "string" ? x.trim().slice(0, 80) : ""; };
  const tab: MarketingTab = MARKETING_TABS.find(([k]) => k === query.tab && k !== "messages")?.[0] ?? "home", days = DAYS.find((d) => d === Number(query.days)) ?? 30, m = await readMarketing(me.id, days), today = rules.dayOf(m.now);
  const town = m.towns.find((x) => x.id === query.town)?.id ?? m.towns[0]?.id ?? "", day = /^\d{4}-\d{2}-\d{2}$/.test(text("day")) && text("day") > today && text("day") <= dayPlus(today, 2 * rules.MOST_DAYS) ? text("day") : today;
  const waiting = { asks: m.campaigns.filter((c) => c.status === "pending").length, tries: m.attempts.filter((a) => a.status === "open").length };
  return (
    <CampaignDesk lang={lang} now={m.now} list={{ days: m.list.days, places: m.list.places, banners: m.list.banners }} towns={m.towns.map(({ id, name }) => ({ id, name }))} shops={m.shops.map(({ id, name, city_id, blocked, listed }) => ({ id, name, city_id, blocked, listed }))} campaigns={m.campaigns}>
      <WorkTitle title={t("adm.marketing")} sub={t(`mk.sub.${tab}`)}>
        {tab === "home" && <Segment label={t("adm.period")} chosen={String(days)} options={DAYS.map((d) => ({ id: String(d), text: t(`adm.days${d}`), href: d === 30 ? "/marketing" : `/marketing?days=${d}` }))} />}
        {(tab === "campaigns" || tab === "positions") && <CampaignButton lang={lang} label="camp.new" icon="plus" start={tab === "positions" ? { town, day } : {}} />}
      </WorkTitle>
      <MarketingTabs lang={lang} at={tab} waiting={waiting} />
      {tab === "home" ? <Home lang={lang} m={m} days={days} today={today} /> : tab === "requests" ? <Requests lang={lang} m={m} /> : tab === "positions" ? <Positions lang={lang} m={m} town={town} day={day} today={today} /> : tab === "campaigns" ? <Campaigns lang={lang} m={m} q={text("q")} kind={text("kind")} city={text("city")} status={text("status") || "live"} view={text("view")} today={today} /> : tab === "rules" ? <Protection lang={lang} m={m} /> : <Settings lang={lang} m={m} />}
    </CampaignDesk>
  );
}

// ---------- Overview ----------
function Home({ lang, m, days, today }: Part & { days: number; today: string }) {
  const t = translator(lang), from = dayPlus(today, 1 - days), before = dayPlus(from, -days), whole = new Intl.NumberFormat(lang === "en" ? "en-GB" : "bs");
  const places = AD_KINDS.map((k) => ({ k: k as AdKind | "messages", income: paid(m, from, today, k), ...resultIn(m, k, from, today) })), rows = [...places, { k: "messages" as const, income: paidMessages(m, from, today), views: m.messages.views, clicks: m.messages.clicks, orders: m.messages.orders, value: m.messages.value }];
  const income = sum(rows, (x) => x.income), was = paid(m, before, dayPlus(from, -1)) + paidMessages(m, before, dayPlus(from, -1)), seen = { views: sum(places, (x) => x.views), clicks: sum(places, (x) => x.clicks) };
  const step = days === 90 ? 7 : 1, date = (d: string) => `${Number(d.slice(8))}.${Number(d.slice(5, 7))}.`;
  const bars = Array.from({ length: Math.ceil(days / step) }, (_, i) => { const b = dayPlus(today, -step * i), a = dayPlus(b, 1 - step), n = paid(m, a, b) + paidMessages(m, a, b); return { value: Math.round(n / 100), label: date(a), tip: `${date(a)}${step > 1 ? ` – ${date(b)}` : ""}: ${formatMoney(n)}` }; }).reverse();
  const live = m.campaigns.filter((c) => c.state === "active" || c.state === "paused"), all = running(m), ending = live.filter((c) => c.end! < rules.plusDays(m.now, rules.ENDING_DAYS) && rules.untilOf(all, c.branch, c.kind, m.now) === c.end).sort((a, b) => a.end! - b.end!);
  const shops = m.shops.map((s) => ({ s, paid: paid(m, from, today, undefined, s.id) + paidMessages(m, from, today, s.id), sold: m.sold.filter((x) => x.branch === s.id && x.day >= from) })).filter((x) => x.paid || x.sold.length).sort((a, b) => b.paid - a.paid).slice(0, 6), never = m.shops.filter((s) => s.listed && !s.blocked && !m.campaigns.some((c) => c.branch === s.id && c.status === "approved"));
  const csv = [[t("order.shop"), t("admin.city"), t("mk.place"), `${t("mk.income")} (KM)`, t("mk.views"), t("mk.clicks"), t("mk.orders"), `${t("mk.sales")} (KM)`], ...m.shops.flatMap((s) => AD_KINDS.map((k) => ({ s, k, paid: paid(m, from, today, k, s.id), ...resultIn(m, k, from, today, s.id) }))).filter((x) => x.paid || x.views || x.orders).map((x) => [x.s.name, x.s.town, t(`mk.${x.k}`), formatAmount(x.paid), x.views, x.clicks, x.orders, formatAmount(x.value)])];
  const kpi = (label: string, value: string | number, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  return (
    <>
      <div className="kpis">
        {kpi(t("mkt.income30"), formatMoney(income), was ? fill(t("mk.before"), { n: formatMoney(was) }) : t("mk.beforeNone"))}
        {kpi(t("mkt.runningN"), live.length, plural(lang, new Set(live.map((c) => c.branch)).size, "shops"))}
        {kpi(t("mk.views"), whole.format(seen.views), fill(t("mk.clicksN"), { n: whole.format(seen.clicks), p: rate(lang, seen) }))}
        {kpi(t("mk.orders"), sum(rows, (x) => x.orders), fill(t("mk.ordersNote"), { n: formatMoney(sum(rows, (x) => x.value)) }))}
      </div>
      <div className="grid-2 wide-left">
        <section className="panel"><div className="panel-head"><div><h2>{t("mk.incomeTime")}</h2><p>{t(step > 1 ? "mk.perWeek" : "mk.perDay")}</p></div></div><Bars label={t("mk.incomeTime")} list={bars} /></section>
        <section className="panel"><div className="panel-head"><h2>{t("mk.incomeKind")}</h2></div><Hbars label={t("mk.incomeKind")} list={rows.map((x) => ({ label: t(`mk.${x.k}`), value: x.income, show: formatMoney(x.income) }))} /></section>
      </div>
      <section className="panel spaced">
        <div className="panel-head"><div><h2>{t("mk.results")}</h2><p>{t("mk.resultsSub")}</p></div>{csv.length > 1 && <SaveCsv lang={lang} name={`marketing-${days}.csv`} rows={csv} />}</div>
        <div className="table-wrap"><table>
          <thead><tr><th>{t("mk.place")}</th>{(["mk.income", "mk.views", "mk.clicks", "mk.rate", "mk.orders", "mk.sales"] as const).map((k) => <th key={k} className="right">{t(k)}</th>)}</tr></thead>
          <tbody>{rows.map((x) => <tr key={x.k}><td><KindTag lang={lang} kind={x.k} /></td><td className="right num">{formatMoney(x.income)}</td><td className="right num">{whole.format(x.views)}</td><td className="right num">{whole.format(x.clicks)}</td><td className="right num">{rate(lang, x)}</td><td className="right num">{x.orders}</td><td className="right num">{formatMoney(x.value)}</td></tr>)}</tbody>
        </table></div>
        <small className="under">{t("mk.messageNote")}</small>
      </section>
      <div className="grid-2">
        <section className="panel"><div className="panel-head"><div><h2>{t("mk.ending")} <Count n={ending.length} /></h2><p>{t("mk.endingSub")}</p></div></div>
          {ending.map((c) => <div key={c.id} className="list-line wrap"><ShopLine shop={c}>{t(`mk.${c.kind}`)}, {fill(t("promo.untilDay"), { n: dateText(c.end!) })}</ShopLine><CampaignButton lang={lang} label="camp.extend" look="light small" about={c.shop} start={{ shop: c.branch, kind: c.kind, pos: c.pos }} /></div>)}
          {!ending.length && <Nothing text={t("common.nothing")} />}
        </section>
        <section className="panel"><div className="panel-head"><div><h2>{t("mk.slots")}</h2><p>{t("mk.slotsSub")}</p></div><Link className="link" href="/marketing?tab=positions">{t("mk.tab.positions")}</Link></div>
          <div className="table-wrap"><table>
            <thead><tr><th>{t("admin.city")}</th>{AD_KINDS.map((k) => <th key={k} className="right">{t(`mk.${k}`)}</th>)}</tr></thead>
            <tbody>{m.towns.map((c) => <tr key={c.id}><td>{c.name}</td>{AD_KINDS.map((k) => { const max = m.list.places[k].slots, n = rules.takenIn(all, c.id, k, max, m.now, m.now); return <td key={k} className="right num">{n >= max ? <><strong className="bad">{n}/{max}</strong><small>{t("mk.full")}</small></> : `${n}/${max}`}</td>; })}</tr>)}</tbody>
          </table></div>
        </section>
      </div>
      <div className="grid-2">
        <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("mk.payers")}</h2>
          {!shops.length ? <Nothing text={t("common.nothing")} /> : <div className="table-wrap"><table>
            <thead><tr><th>{t("order.shop")}</th><th className="right">{t("mk.paidSum")}</th><th className="right">{t("mk.orders")}</th><th className="right">{t("mk.sales")}</th></tr></thead>
            <tbody>{shops.map((x) => <tr key={x.s.id}><td><Link className="link" href={`/shop/${x.s.slug}`}>{x.s.name}</Link></td><td className="right num">{formatMoney(x.paid)}</td><td className="right num">{sum(x.sold, (y) => y.n)}</td><td className="right num">{formatMoney(sum(x.sold, (y) => y.value))}</td></tr>)}</tbody>
          </table></div>}
        </section>
        <section className="panel"><div className="panel-head"><div><h2>{t("mk.never")} <Count n={never.length} /></h2><p>{t("mk.neverSub")}</p></div></div>
          {never.slice(0, 6).map((s) => <div key={s.id} className="list-line wrap"><ShopLine shop={{ ...s, shop: s.name }}>{s.town}, {s.phone}</ShopLine><CampaignButton lang={lang} label="mk.giveTrial" look="light small" about={s.name} start={{ shop: s.id, kind: "featured", gift: true }} /></div>)}
          {!never.length && <Nothing text={t("common.nothing")} />}
        </section>
      </div>
    </>
  );
}

// ---------- Requests ----------
const what = (lang: Lang, c: AdCampaign) => `${plural(lang, c.days, "days")}, ${fill(translator(lang)("pos.n"), { n: c.pos })}`;
const priceText = (lang: Lang, c: AdCampaign) => (c.price ? formatMoney(c.price) : translator(lang)("camp.gift"));
function Requests({ lang, m }: Part) {
  const t = translator(lang), list = m.campaigns.filter((c) => c.status === "pending").sort((a, b) => a.asked - b.asked), done = m.campaigns.filter((c) => c.status !== "pending" && !c.byKlopa).sort((a, b) => b.answered! - a.answered!).slice(0, 15), all = running(m);
  const start = (c: AdCampaign) => {
    if (!c.fits) return <span className="bad">{t("mkt.noOffer")}</span>;
    const wish = { town: c.town, branch: c.branch, kind: c.kind, days: c.days, want: Math.max(m.now, c.want) }, at = rules.freeAt(all, wish, c.pos, m.now), free = rules.positions(all, wish, m.list.places[c.kind].slots, m.now).filter((p) => p.free).map((p) => p.pos);
    if (rules.dayOf(at) > rules.dayOf(wish.want)) return <span className="price-note">{fill(t("mk.posBusy"), { p: c.pos, n: orderDate(at) })}. {free.length > 0 && `${fill(t("mk.posFree"), { n: free.join(", ") })}.`}</span>;
    return at > m.now + MIN ? `${fill(t("mk.startsOn"), { n: dateText(at) })}` : t("mk.startsNow");
  };
  return (
    <>
      <section className="panel spaced"><h2 style={{ marginBottom: 8 }}>{t("mkt.requests")} <Count n={list.length} /></h2>
        {list.map((c) => (
          <div key={c.id} className="list-line wrap">
            <ShopLine shop={c}>{t(`mkt.kind.${c.kind}`)}: {what(lang, c)}, {formatMoney(c.price)}. {c.townName}, {orderDate(c.asked)}<br />{start(c)}</ShopLine>
            {c.fits && <ActionButton lang={lang} action={approveAdAction} fields={{ id: c.id }} label="admin.approve" look="green small" about={c.shop} said="ban.approved" />}
            <CampaignButton lang={lang} label="mk.change" look="light small" about={c.shop} off={!c.fits} start={{ id: c.id }} />
            <RejectAd lang={lang} id={c.id} about={`${c.shop}, ${t(`mk.${c.kind}`)}`} />
            {c.banner && <div className="banner-ask"><BannerBox lang={lang} paid banner={c.banner} /></div>}
          </div>
        ))}
        {!list.length && <Nothing text={t("adm.allDone")} />}
        {m.settings.auto && <p className="notice more">{t("mk.autoOn")}</p>}
      </section>
      <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("mkt.answered")}</h2>
        {!done.length ? <Nothing text={t("common.nothing")} /> : <div className="table-wrap"><table>
          <thead><tr><th>{t("order.shop")}</th><th>{t("mk.place")}</th><th>{t("mk.length")}</th><th className="right">{t("mkt.paid")}</th><th>{t("common.date")}</th><th>{t("admin.filter")}</th></tr></thead>
          <tbody>{done.map((c) => <tr key={c.id}><td><strong>{c.shop}</strong></td><td><KindTag lang={lang} kind={c.kind} /></td><td>{what(lang, c)}</td><td className="right num">{priceText(lang, c)}</td><td>{dateText(c.answered!)}</td><td><Pill tone={ANSWER_TONE[c.status]}>{t(`promo.${c.status}`)}</Pill>{c.reason && <small className="wrap-text">{c.reason}</small>}</td></tr>)}</tbody>
        </table></div>}
      </section>
    </>
  );
}

// ---------- Positions: the rows of one town as the customers see them ----------
function Positions({ lang, m, town, day, today }: Part & { town: string; day: string; today: string }) {
  const t = translator(lang), at = day === today ? m.now : moment(day, 12 * 60), name = m.towns.find((x) => x.id === town)?.name ?? "", asks = m.campaigns.filter((c) => c.status === "pending" && c.town === town).length, order = rules.rowOrder(m.towns.find((x) => x.id === town)?.rows ?? m.settings.rows), towns = m.towns.map((x) => ({ id: x.id, name: x.name }));
  const lane = (kind: AdKind, row = 0) => <Lane key={kind} lang={lang} m={m} town={town} townName={name} kind={kind} at={at} day={day} row={row} rows={order.length} />, own = m.own.filter((b) => !b.city_id || b.city_id === town);
  return (
    <>
      <div className="filter-bar"><div className="row wrap grow" role="group" aria-label={t("admin.city")}>{m.towns.map((c) => <Link key={c.id} className={`chip ${c.id === town ? "active" : ""}`} aria-current={c.id === town ? "true" : undefined} scroll={false} href={`/marketing?tab=positions&town=${c.id}${day === today ? "" : `&day=${day}`}`}>{c.name}</Link>)}</div><DayPick lang={lang} town={town} day={day} today={today} /></div>
      {asks > 0 && <p className="notice spaced"><Link className="link" href="/marketing?tab=requests">{fill(t("pos.asks"), { n: asks, c: name })}</Link></p>}
      <section className="panel row between wrap spaced"><div style={{ flex: "1 1 240px" }}><strong>{t("pos.start")}</strong><p className="sm muted">{t("pos.startText")}</p></div><GuestTown lang={lang} towns={towns} chosen={towns.some((x) => x.id === m.settings.guest_town) ? m.settings.guest_town! : ""} /></section>
      {!m.shops.some((s) => s.city_id === town && s.listed) && <div className="notice amber row between wrap spaced"><span>{fill(t("pos.noVenues"), { n: name })}</span><Link className="btn light small" href="/new"><Icon name="plus" />{t("admin.add")}</Link></div>}
      <div className="stack">
        {lane("banner")}
        <section className="panel"><div className="panel-head"><div><h2>{t("ban.own")}</h2><p>{t("ban.ownSub")}</p></div><OwnBannerButton lang={lang} towns={towns} town={town} /></div><div className="venue-grid">{own.map((b) => <OwnBanner key={b.id} lang={lang} towns={towns} banner={b} />)}</div>{!own.length && <Nothing text={t("common.nothing")} />}</section>
        <div className="row between wrap"><div><h2>{fill(t("pos.order"), { n: name })}</h2><p className="sm muted">{t("pos.orderText")}</p></div><ActionButton lang={lang} action={sameRowsAction} fields={{ town }} label="pos.orderAll" look="light small" said="pos.orderSaved" /></div>
        {order.map((kind, i) => lane(kind, i + 1))}
      </div>
      <p className="sm muted under">{t("pos.help")}</p>
    </>
  );
}
/** One row of a town with all its positions. */
function Lane({ lang, m, town, townName, kind, at, day, row, rows }: Part & { town: string; townName: string; kind: AdKind; at: number; day: string; row: number; rows: number }) {
  const t = translator(lang), all = running(m), slots = m.list.places[kind].slots, max = Math.max(slots, ...all.filter((c) => c.kind === kind && c.town === town && rules.isLive(c, m.now)).map((c) => c.pos)), prices = m.list.days.map((d, n) => `${plural(lang, d, "days")} ${formatMoney(rules.priceOf(m.list, kind, n, town))}`).join(", ");
  const byId = (id?: string) => m.campaigns.find((c) => c.id === id);
  return (
    <section className="panel">
      <div className="panel-head"><div><h2 className="ad-tag"><Icon name={AD_ICON[kind]} />{t(`home.row.${kind}`)}</h2><p>{fill(t("pos.takenOf"), { a: rules.takenIn(all, town, kind, slots, at, m.now), b: slots, c: townName })}. {prices}</p></div><div className="row nowrap pos-do row-no">{row ? <MoveRow lang={lang} town={town} kind={kind as AdRow} row={row} rows={rows} /> : <small>{t("pos.top")}</small>}</div></div>
      <ol className={`pos-lane ${kind}`}>{Array.from({ length: max }, (_, i) => {
        const pos = i + 1, held = rules.holderOf(all, town, kind, pos, at, m.now), c = byId(held?.id), next = byId(rules.nextOn(all, town, kind, pos, at, m.now)?.id), s = m.shops.find((x) => x.id === c?.branch), then = next && <small>{fill(t(c ? "pos.then" : "pos.freeUntil"), { v: next.shop, n: dateText(next.campaign!.from) })}</small>;
        if (!c) return <li key={pos} className="pos-slot empty-slot"><b className="pos-no num">{pos}</b><strong>{t("pos.free")}</strong>{then}<div className="pos-do"><CampaignButton lang={lang} label="pos.add" icon="plus" look="light small" start={{ town, kind, pos, day }} /></div></li>;
        const move = (to: number, label: "pos.forward" | "pos.back", sign: string) => (to < 1 || to > slots ? <button type="button" className="icon-btn" disabled aria-label={`${t(label)}: ${c.shop}`}>{sign}</button> : <MoveAd lang={lang} id={c.id} to={to} label={label} about={c.shop} sign={sign} />);
        return (
          <li key={pos} className="pos-slot"><b className="pos-no num">{pos}</b><div className="row nowrap"><VenueLogo shop={c} small /><strong>{c.shop}</strong></div>{c.banner && <BannerBox lang={lang} mini banner={c.banner} />}
            <div><Pill tone={CAMP_TONE[c.state!]}>{t(`camp.${c.state!}`)}</Pill></div><small>{dateText(c.campaign!.from)} – {dateText(c.end!)}</small>{!c.fits && <small className="bad">{t(s?.blocked ? "guard.stopped" : "mkt.noOffer")}</small>}{then}
            <div className="row nowrap pos-do">{move(pos - 1, "pos.forward", "‹")}{move(pos + 1, "pos.back", "›")}<span className="grow" /><CampaignButton lang={lang} label="mkt.manage" small icon="edit" about={c.shop} start={{ id: c.id }} /></div>
          </li>
        );
      })}</ol>
    </section>
  );
}
const MoveAd = ({ lang, id, to, label, about, sign }: { lang: Lang; id: string; to: number; label: "pos.forward" | "pos.back"; about: string; sign: string }) => <ActionButton lang={lang} action={moveAdAction} fields={{ id, adPos: String(to) }} label={label} about={about} small sign={sign} said="done.saved" />;

// ---------- Campaigns ----------
const FILTERS: Record<string, (c: AdCampaign) => boolean> = { live: (c) => !["ended", "stopped"].includes(c.state!), active: (c) => c.state === "active", scheduled: (c) => c.state === "scheduled", paused: (c) => c.state === "paused", over: (c) => ["ended", "stopped"].includes(c.state!), all: () => true };
function Campaigns({ lang, m, q, kind, city, status, view, today }: Part & { q: string; kind: string; city: string; status: string; view: string; today: string }) {
  const t = translator(lang), wanted = plain(q), base = m.campaigns.filter((c) => c.campaign && (!kind || c.kind === kind) && (!city || c.town === city) && (!q || plain(c.shop).includes(wanted))), chosen = Object.hasOwn(FILTERS, status) ? status : "live", plan = view === "plan";
  const list = base.filter(FILTERS[chosen]).sort((a, b) => (FILTERS.live(a) ? a.end! - b.end! : b.end! - a.end!)), link = (v: string) => `/marketing?${new URLSearchParams({ tab: "campaigns", ...(q ? { q } : {}), ...(kind ? { kind } : {}), ...(city ? { city } : {}), ...(chosen === "live" ? {} : { status: chosen }), ...(v ? { view: v } : {}) })}`;
  return (
    <>
      <SearchForm path="/marketing">
        <input type="hidden" name="tab" value="campaigns" />{plan && <input type="hidden" name="view" value="plan" />}
        <input className="input grow" type="search" name="q" defaultValue={q} maxLength={80} placeholder={t("mk.search")} aria-label={t("mk.search")} />
        <select className="input" name="kind" aria-label={t("mk.place")} defaultValue={kind}><option value="">{t("mk.allPlaces")}</option>{AD_KINDS.map((k) => <option key={k} value={k}>{t(`mk.${k}`)}</option>)}</select>
        <select className="input" name="city" aria-label={t("admin.city")} defaultValue={city}><option value="">{t("home.allTowns")}</option>{m.towns.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        {!plan && <select className="input" name="status" aria-label={t("admin.filter")} defaultValue={chosen}>{(["live", "active", "scheduled", "paused", "over", "all"] as const).map((k) => <option key={k} value={k}>{t(`camp.only.${k}`)} ({base.filter(FILTERS[k]).length})</option>)}</select>}
        <Segment label={t("camp.plan")} chosen={plan ? "plan" : "list"} options={[{ id: "list", text: t("camp.list"), icon: "grid", href: link("") }, { id: "plan", text: t("camp.plan"), icon: "calendar", href: link("plan") }]} />
      </SearchForm>
      {plan ? <Plan lang={lang} m={m} list={base.filter((c) => c.state !== "stopped")} kind={kind} today={today} /> : !list.length ? <section className="panel"><Nothing text={t("camp.none")} /></section> : (
        <div className="table-wrap"><table>
          <thead><tr><th>{t("order.shop")}</th><th>{t("mk.place")}</th><th>{t("camp.period")}</th><th className="right">{t("mk.views")}</th><th className="right">{t("mk.clicks")}</th><th className="right">{t("mk.orders")}</th><th>{t("admin.filter")}</th><th /></tr></thead>
          <tbody>{list.map((c) => {
            const from = c.campaign!.from, x: AdResult = from > m.now ? { views: 0, clicks: 0, orders: 0, value: 0 } : resultIn(m, c.kind, rules.dayOf(from), rules.dayOf(Math.min(c.end!, m.now)), c.branch), left = Math.ceil((c.end! - m.now) / 86_400_000), live = FILTERS.live(c);
            return (
              <tr key={c.id}>
                <td><strong>{c.shop}</strong><small>{c.townName}</small></td><td><KindTag lang={lang} kind={c.kind} /><small>{fill(t("pos.n"), { n: c.pos })}, {priceText(lang, c)}</small></td>
                <td className="keep">{dateText(from)} – {dateText(c.end!)}<small>{c.state === "active" ? fill(t("camp.daysLeft"), { n: plural(lang, left, "days") }) : c.state === "paused" ? fill(t("camp.pausedSince"), { n: dateText(c.campaign!.pausedAt!) }) : ""}</small></td>
                <td className="right num">{x.views}</td><td className="right num">{x.clicks}<small>{rate(lang, x)}</small></td><td className="right num">{x.orders}</td>
                <td><Pill tone={CAMP_TONE[c.state!]}>{t(`camp.${c.state!}`)}</Pill>{c.byKlopa && <small>{t("camp.byKlopa")}</small>}{c.note && <small className="wrap-text">{c.note}</small>}</td>
                <td className="right"><span className="row nowrap end">{live ? (
                  <>{(c.state === "active" || c.state === "paused") && <PauseAd lang={lang} id={c.id} paused={c.state === "paused"} about={c.shop} />}<CampaignButton lang={lang} label="mkt.manage" small icon="edit" about={c.shop} start={{ id: c.id }} /><ActionButton lang={lang} action={stopAdAction} fields={{ id: c.id }} label="mkt.stop" about={c.shop} small icon="x" ask={{ title: t("mkt.stopTitle"), text: `${c.shop}: ${t(`mkt.kind.${c.kind}`)}. ${t("mkt.stopText")} ${t("camp.stopBill")}` }} said="done.saved" /></>
                ) : <CampaignButton lang={lang} label="camp.again" look="light small" about={c.shop} start={{ shop: c.branch, kind: c.kind }} />}</span></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </>
  );
}
/** Six weeks on one line per shop, so empty and full days are easy to see. */
function Plan({ lang, m, list, kind, today }: Part & { list: AdCampaign[]; kind: string; today: string }) {
  const t = translator(lang), first = dayPlus(today, -7), from = moment(first, 0), to = moment(dayPlus(first, 42), 0), at = (x: number) => Math.max(0, Math.min(100, ((x - from) / (to - from)) * 100)), seen = list.filter((c) => c.end! > from && c.campaign!.from < to).sort((a, b) => a.campaign!.from - b.campaign!.from);
  return (
    <section className="panel"><div className="plan-scroll" tabIndex={0} role="region" aria-label={t("camp.plan")}><div className="plan-grid">
      <div className="plan-head"><span /><div>{Array.from({ length: 6 }, (_, i) => <b key={i} style={{ left: `${(i / 6) * 100}%` }}>{dateText(moment(dayPlus(first, i * 7), 0))}</b>)}</div></div>
      {AD_KINDS.filter((k) => !kind || k === kind).map((k) => {
        const own = seen.filter((c) => c.kind === k);
        return (
          <div key={k}><h3 className="plan-kind"><Icon name={AD_ICON[k]} />{t(`mkt.kind.${k}`)}</h3>
            {[...new Set(own.map((c) => c.branch))].map((branch) => { const group = own.filter((c) => c.branch === branch); return (
              <div key={branch} className="plan-row"><span><strong>{group[0].shop}</strong><small>{group[0].townName}</small></span><div><i className="plan-now" style={{ left: `${at(m.now)}%` }} />{group.map((c) => <PlanBar key={c.id} id={c.id} live={c.state !== "ended"} look={c.state!} style={{ left: `${at(c.campaign!.from)}%`, width: `${Math.max(1.5, at(c.end!) - at(c.campaign!.from))}%` }} tip={`${c.shop}, ${t(`mk.${c.kind}`)}, ${fill(t("pos.n"), { n: c.pos })}, ${t(`camp.${c.state!}`)}, ${dateText(c.campaign!.from)} – ${dateText(c.end!)}, ${priceText(lang, c)}`}>{c.pos}. {c.state === "active" ? fill(t("promo.untilDay"), { n: dateText(c.end!) }) : t(`camp.${c.state!}`)}</PlanBar>)}</div></div>
            ); })}
            {!own.length && <Nothing text={t("common.nothing")} />}
          </div>
        );
      })}
    </div></div></section>
  );
}

// ---------- Protection: attempts to advertise past Klopa ----------
function Protection({ lang, m }: Part) {
  const t = translator(lang), tries = m.attempts.filter((a) => a.status === "open"), blocked = m.shops.filter((s) => s.blocked), past = m.attempts.filter((a) => a.status !== "open").sort((a, b) => (b.answered_at ?? b.at) - (a.answered_at ?? a.at)).slice(0, 10);
  const about = (a: Marketing["attempts"][number]) => <>{t(`guard.kind.${a.kind as "contact"}`)}, {t(`guard.where.${a.place as "name"}`)}, {orderDate(a.at)}{a.times > 1 && `, ${a.times}×`}<br />„{a.text}“</>;
  return (
    <>
      <section className="panel spaced"><div className="panel-head"><div><h2>{t("guard.title")} <Count n={tries.length} /></h2><p>{t("guard.sub")}</p></div></div>
        {tries.map((a) => (
          <div key={a.id} className="list-line wrap"><ShopLine shop={a}>{about(a)}</ShopLine>
            <ActionButton lang={lang} action={answerAttemptAction} fields={{ id: a.id, answer: "ignored" }} label="guard.ignore" about={a.shop} look="light small" said="done.saved" /><ActionButton lang={lang} action={answerAttemptAction} fields={{ id: a.id, answer: "warned" }} label="guard.warn" about={a.shop} look="light small" said="guard.warned" />
            {blocked.some((s) => s.id === a.branch_id) ? <Pill tone="red">{t("guard.stopped")}</Pill> : <ActionButton lang={lang} action={answerAttemptAction} fields={{ id: a.id, answer: "stopped" }} label="guard.stop" about={a.shop} look="danger small" ask={{ title: fill(t("guard.stopTitle"), { n: a.shop }), text: t("guard.stopText") }} said="guard.stopDone" />}
          </div>
        ))}
        {!tries.length && <Nothing text={t("guard.none")} />}
      </section>
      <div className="grid-2">
        <div className="stack">
          <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("mk.blocked")} <Count n={blocked.length} /></h2>{blocked.map((s) => <div key={s.id} className="list-line wrap"><ShopLine shop={{ ...s, shop: s.name }}><span className="bad">{t("guard.stopped")}</span></ShopLine><ActionButton lang={lang} action={allowAdsAction} fields={{ branch: s.id }} label="guard.allow" about={s.name} look="light small" said="guard.allowed" /></div>)}{!blocked.length && <Nothing text={t("common.nothing")} />}</section>
          <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("mk.pastTries")}</h2>{past.map((a) => <div key={a.id} className="list-line wrap"><ShopLine shop={a}>{about(a)}</ShopLine><Pill tone={a.status === "stopped" ? "red" : a.status === "warned" ? "amber" : ""}>{t(`guard.done.${a.status as "ignored"}`)}</Pill></div>)}{!past.length && <Nothing text={t("common.nothing")} />}</section>
        </div>
        <section className="panel stack"><div><h2>{t("mk.words")}</h2><p className="sm muted">{t("mk.wordsSub")}</p></div><ActionForm lang={lang} action={saveWordsAction} button="shop.save" keep><TextField label={t("mk.wordsLabel")} name="words" rows={6} maxLength={4000} defaultValue={m.settings.words.join("\n")} hint={t("mk.wordsHint")} /></ActionForm></section>
      </div>
    </>
  );
}

// ---------- Settings ----------
function Settings({ lang, m }: Part) {
  const t = translator(lang), a = m.list, cell = (name: string, value: string | number, label: string, money = true) => <input className="input num" name={name} defaultValue={value} inputMode={money ? "decimal" : "numeric"} maxLength={8} autoComplete="off" required aria-label={label} />;
  const three = (key: string, prices: (n: number) => number, label: string) => a.days.map((d, n) => <td key={n}>{cell(`${key}.${n}`, formatAmount(prices(n)), `${label}, ${plural(lang, d, "days")}`)}</td>);
  return (
    <div className="stack settings">
      <ActionForm lang={lang} action={saveAdPricesAction} button="shop.save" keep className="stack">
        <section className="panel stack"><div><h2>{t("mk.places")}</h2><p className="sm muted">{t("mk.placesSub")}</p></div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("mk.places")}><table className="ad-set">
            <thead><tr><th>{t("mk.place")}</th><th>{t("mk.sell")}</th><th>{t("mk.slotsMax")}</th>{a.days.map((d, n) => <th key={n}><span className="row nowrap">{cell(`days${n}`, d, `${t("mk.length")} ${n + 1}`, false)} {t("mk.daysShort")}</span></th>)}</tr></thead>
            <tbody>{AD_KINDS.map((k) => (
              <tr key={k}><td><strong>{t(`mkt.kind.${k}`)}</strong></td><td><label className="check"><input type="checkbox" name={`sell.${k}`} defaultChecked={a.places[k].selling} />{t("mk.forSale")}</label></td><td>{cell(`slots.${k}`, a.places[k].slots, `${t("mk.slotsMax")}: ${t(`mk.${k}`)}`, false)}</td>
                {k === "banner" ? <td colSpan={3}><small>{t("ban.pricesBelow")}</small>{a.places.banner.prices.map((p, n) => <input key={n} type="hidden" name={`price.banner.${n}`} value={formatAmount(p)} />)}</td> : three(`price.${k}`, (n) => a.places[k].prices[n], t(`mkt.kind.${k}`))}
              </tr>
            ))}</tbody>
          </table></div>
          <small>{t("mk.settingsNote")}</small>
        </section>
        <section className="panel stack"><div><h2>{t("ban.prices")}</h2><p className="sm muted">{t("ban.pricesSub")}</p></div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("ban.prices")}><table className="ad-set">
            <thead><tr><th>{t("admin.city")}</th>{a.days.map((d) => <th key={d}>{plural(lang, d, "days")}</th>)}</tr></thead>
            <tbody>{m.towns.map((c) => <tr key={c.id}><td><strong>{c.name}</strong></td>{three(`town.${c.id}`, (n) => rules.priceOf(a, "banner", n, c.id), `${t("mk.banner")}, ${c.name}`)}</tr>)}</tbody>
          </table></div>
        </section>
      </ActionForm>
      <section className="panel stack"><Toggle lang={lang} action={saveAutoAction} fields={{}} on={m.settings.auto} name={t("mk.auto")} yes="mk.auto" no="mk.auto" /><p className="sm muted">{t("mk.autoText")}</p></section>
      <section className="panel stack"><div><h2>{t("mk.alerts")}</h2><p className="sm muted">{t("mk.alertsSub")} {fill(t("mk.alertsNote"), { n: plural(lang, m.told.people, "customers") })} ({t("common.last30").toLowerCase()}).</p></div>
        <ActionForm lang={lang} action={saveAlertRulesAction} button="shop.save" keep>
          <label className="radio-card"><input type="checkbox" name="alertsOn" value="1" defaultChecked={m.settings.alerts_on} /><span><strong>{t("mk.alertsOn")}</strong><br /><small>{t("mk.alertsOnText")}</small></span></label>
          <div className="field-row"><Field label={t("plat.alertDays")} name="alertDays" type="number" min={1} max={60} defaultValue={m.settings.alert_days} /><Field label={t("mk.alertCut")} name="alertCut" type="number" min={1} max={90} defaultValue={m.settings.alert_cut} /></div>
        </ActionForm>
      </section>
      <p className="sm muted"><Link className="link" href="/messages">{t("plat.messages")}</Link></p>
    </div>
  );
}

import Link from "next/link";
import { z } from "zod";
import { localTime } from "@/core/hours";
import { CARD_FILTERS, DEFAULT_RULES, LOG_KINDS, showNo, type Rules } from "@/core/loyalty";
import { logFilter } from "@/core/loyalty-input";
import { formatAmount, formatMoney } from "@/core/menu";
import { fill, type Lang, type translator } from "@/i18n/texts";
import { timeLabel } from "@/i18n/when";
import { checkAlertAction, undoLineAction } from "@/server/actions";
import { readFunctions } from "@/server/billing";
import { getRules, readAlerts, readCard, readCards, readLoyaltyLog, readWorkers, type AlertView, type LogFilter } from "@/server/loyalty";
import { getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { FunctionOff } from "@/ui/FunctionOff";
import { Icon } from "@/ui/Icon";
import { Count, Pill, WorkTitle } from "@/ui/kit";
import { CardWindow, NewCardButton, RulesForm, StampButton, WorkerPhone } from "@/ui/Loyalty";
import { byText, cardTone, changeText, LOG_TONE, logTitle, noteText, whyText } from "@/ui/loyalty-parts";
import { dateText, orderDate } from "@/ui/order-text";
import { SaveCsv } from "@/ui/PlanForms";
import { SearchForm } from "@/ui/SearchForm";
import { Segment } from "@/ui/Segment";
import { StampCard } from "@/ui/StampCard";

export const instant = false; // private page: read fresh for each person

const TABS = [["cards", "gift"], ["log", "history"], ["staff", "users"], ["rules", "gear"]] as const, CARDS = 25, LINES = 40;
type T = ReturnType<typeof translator>;
/** What every tab needs to know. `path` is the page without anything after it. */
type Here = { me: string; lang: Lang; t: T; branch: string; path: string; rules: Rules | null; owner: boolean };

/** Loyalty cards. Waiters see only the cards, managers also the log, workers and rules. Only the owner and Klopa correct and change. */
export default async function LoyaltyPage(props: ShopProps) {
  const { me, lang, t, shop, role, manages, base, klopa } = await openShop(props), owner = role === "owner", query = { ...(await props.searchParams) }, one = (key: string) => (typeof query[key] === "string" ? query[key] : "");
  if (role !== "waiter" && !manages) return <><WorkTitle title={t("biz.loyalty")} /><p className="notice amber">{t("error.notAllowed")}</p></>;
  if (!klopa && !(await readFunctions(me.id, shop.id)).loyalty) return <FunctionOff lang={lang} me={me.id} branch={shop.id} name="loyalty" owner={owner} canAsk={!props.as} base={base} />;
  const rules = await getRules(me.id, shop.id), asked = TABS.find(([k]) => k === one("tab"))?.[0], tab = manages ? asked ?? (rules ? "cards" : "rules") : "cards", path = `${base}/loyalty`, id = z.uuid().safeParse(one("card"));
  const [alerts, card] = await Promise.all([manages ? readAlerts(me.id, shop.id) : [], id.success ? readCard(me.id, shop.id, id.data) : null]);
  const here: Here = { me: me.id, lang, t, branch: shop.id, path, rules, owner }, paint = { id: shop.id, name: shop.name, color: shop.color }, online = shop.services.includes("delivery") || shop.services.includes("pickup"), size = Math.min(2000, Number(one("size")) || 0);
  const rest = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (k !== "card" && typeof v === "string" ? [[k, v]] : []))), back = `${path}${rest.size ? `?${rest}` : ""}`;
  return (
    <>
      <WorkTitle title={t("biz.loyalty")} sub={t("loy.sub2")}><StampButton lang={lang} shop={paint} rules={rules} /></WorkTitle>
      {!rules && <p className="notice amber spaced">{t(owner ? "loy.start" : "loy.startOwner")}</p>}
      {rules && !online && (rules.earnIn === "online" || rules.useIn === "online") && <p className="notice amber spaced">{t("loy.needOnline")} {manages && <Link className="link" href={`${base}/services`}>{t("services.title")}</Link>}</p>}
      {rules?.kind === "dish" && !rules.dish && <p className="notice red spaced">{t("loy.dishGone")}</p>}
      {manages && <div className="filter-bar loy-tabs"><Segment label={t("biz.loyalty")} chosen={tab} options={TABS.map(([k, icon]) => ({ id: k, icon, text: t(`loy.tab.${k}`), n: k === "log" ? alerts.length : 0, href: `${path}?tab=${k}` }))} /></div>}
      {tab === "cards" ? <Cards {...here} q={one("q").slice(0, 60)} only={CARD_FILTERS.find((k) => k === one("only")) ?? "all"} size={Math.max(CARDS, size)} add={rules && <NewCardButton lang={lang} shop={paint} base={base} />} />
        : tab === "log" ? <Log {...here} shop={shop.slug} alerts={alerts} find={logFilter.parse({ by: one("by"), what: one("what"), days: one("days"), card: one("of") })} size={Math.max(LINES, size)} />
          : tab === "staff" ? <Workers {...here} alerts={alerts} /> : (
            <div className="grid-2 wide-left">
              {owner ? <RulesForm lang={lang} branch={shop.id} rules={rules ?? DEFAULT_RULES} dishes={(await getMenu(me.id, shop.id)).flatMap((c) => c.dishes).map((d) => ({ id: d.id, name_bs: d.name_bs, name_en: d.name_en, price: d.price }))} /> : <section className="panel stack"><h2>{t("loy.rules")}</h2><p className="muted">{t("staff.rule2")}</p></section>}
              <section className="panel stack" style={{ alignSelf: "start" }}><div><h2>{t("loy.preview")}</h2><p className="sm muted">{t("loy.previewSub")}</p></div><StampCard lang={lang} shop={paint} program={rules ?? DEFAULT_RULES} card={{ id: "", no: "", status: "active", stamps: Math.ceil((rules ?? DEFAULT_RULES).goal * 0.6) }} /></section>
            </div>
          )}
      {card && <CardWindow key={card.id} lang={lang} shop={paint} rules={rules} card={card} owner={owner} manages={manages} on={Boolean(rules)} back={back} log={`${path}?tab=log&days=0&of=${card.id}`} />}
    </>
  );
}

async function Cards({ me, t, branch, path, q, only, size, add }: Here & { q: string; only: (typeof CARD_FILTERS)[number]; size: number; add: React.ReactNode }) {
  const d = await readCards(me, branch, { q, only, size }), link = (more: Record<string, string>) => `${path}?${new URLSearchParams({ tab: "cards", ...(q ? { q } : {}), ...(only === "all" ? {} : { only }), ...(size > CARDS ? { size: String(size) } : {}), ...more })}`;
  const kpi = (name: string, value: React.ReactNode, note: string) => <div className="kpi"><span>{name}</span><b className="num">{value}</b><small>{note}</small></div>;
  return (
    <>
      <div className="kpis">{kpi(t("loy.members"), d.members, t("loy.membersNote"))}{kpi(t("loy.returning"), d.members ? `${Math.round((d.back / d.members) * 100)} %` : "–", fill(t("loy.returningNote"), { n: d.back }))}{kpi(t("loy.readyNow"), d.counts.ready, t("loy.readyNote"))}{kpi(t("loy.used"), d.used, fill(t("loy.usedNote"), { n: formatMoney(d.saved) }))}</div>
      <div className="row wrap between" style={{ alignItems: "start" }}>
        <SearchForm path={path}>
          <input type="hidden" name="tab" value="cards" />
          <input className="input grow" type="search" name="q" defaultValue={q} maxLength={60} placeholder={t("card.search")} aria-label={t("card.search")} />
          <select className="input" name="only" aria-label={t("order.status")} defaultValue={only}>{CARD_FILTERS.map((k) => <option key={k} value={k}>{t(`card.only.${k}`)} ({d.counts[k]})</option>)}</select>
        </SearchForm>
        {add}
      </div>
      {!d.list.length ? <p className="notice">{t(q || only !== "all" ? "loy.none" : "loy.nobody")}</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>{t("loy.guest")}</th><th>{t("card.no")}</th><th>{t("loy.stamps")}</th><th className="right">{t("loy.visits")}</th><th className="right">{t("loy.used")}</th><th>{t("loy.last")}</th><th>{t("order.status")}</th><th /></tr></thead>
          <tbody>{d.list.map((c) => (
            <tr key={c.id}>
              <td><strong>{c.name}</strong><small className="num">{c.phone}{!c.inApp && `${c.phone && ", "}${t("card.printed").toLowerCase()}`}</small></td><td className="num keep">{showNo(c.no)}</td>
              <td className="keep"><span className="stamp-track"><i style={{ width: `${Math.min(100, (c.stamps / d.goal) * 100)}%` }} /></span> <span className="num">{c.stamps}/{d.goal}</span></td><td className="right num">{c.visits}</td><td className="right num">{c.redeemed}</td><td>{c.lastAt ? dateText(c.lastAt) : "–"}</td>
              <td><Pill tone={cardTone(c, d.goal)}>{c.status === "active" && c.stamps >= d.goal ? <><Icon name="gift" />{t("loy.hasReward")}</> : t(`card.${c.status}`)}</Pill></td>
              <td className="right"><Link className="btn light small" scroll={false} href={link({ card: c.id })} aria-label={`${t("adm.open")}: ${c.name}, ${showNo(c.no)}`}>{t("adm.open")}</Link></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {d.more > 0 && <Link className="btn light block more" scroll={false} href={link({ size: String(size + 50) })}>{fill(t("common.moreN"), { n: d.more })}</Link>}
    </>
  );
}

async function Log({ me, lang, t, branch, path, owner, shop, alerts, find: f, size }: Here & { shop: string; alerts: AlertView[]; find: LogFilter; size: number }) {
  const [log, all] = await Promise.all([readLoyaltyLog(me, branch, f, size), readLoyaltyLog(me, branch, f)]), said = { tab: "log", ...(f.by ? { by: f.by } : {}), ...(f.what ? { what: f.what } : {}), days: String(f.days) }, link = (more: Record<string, string>) => `${path}?${new URLSearchParams({ ...said, ...(f.card ? { of: f.card } : {}), ...(size > LINES ? { size: String(size) } : {}), ...more })}`;
  const rows = [[t("loy.n"), t("crm.date"), t("loy.time"), t("loy.by"), t("loy.what"), t("card.no"), t("loy.guest"), t("loy.change"), t("loy.stamps"), t("loy.bill"), t("loy.spent"), t("card.why")],
    ...all.list.map((l) => [l.n, localTime(new Date(l.at)).day, timeLabel(l.at), byText(lang, l), t(`loy.log.${l.what}`) + (l.undone ? ` (${t("loy.undone")})` : ""), l.no ? showNo(l.no) : "", l.guest, l.change || "", l.stamps ?? "", l.bill, l.spent === null ? "" : formatAmount(l.spent), whyText(lang, l)])];
  return (
    <>
      {alerts.length > 0 && (
        <section className="panel spaced attention">
          <div className="panel-head"><div><h2>{t("loy.alerts")} <Count n={alerts.length} /></h2><p>{t("loy.alertsSub")}</p></div></div>
          {alerts.map((a) => (
            <div key={a.id} className="list-line wrap">
              <span className="feed-ic red"><Icon name="flag" /></span><span className="grow"><strong>{fill(t(`loy.alert.${a.kind}`), { w: a.who, n: a.n })}</strong><br /><small>{[a.no && `${a.guest}, ${showNo(a.no)}`, orderDate(a.at)].filter(Boolean).join(", ")}</small></span>
              {a.card && <Link className="btn light small" scroll={false} href={link({ card: a.card })}>{t("loy.seeCard")}</Link>}
              {owner && <ActionButton lang={lang} action={checkAlertAction} fields={{ branch, alert: a.id }} label="loy.checked" look="light small" ask={{ title: t("loy.checked"), text: t("loy.checkedText"), look: "" }} />}
            </div>
          ))}
        </section>
      )}
      <div className="row wrap between" style={{ alignItems: "start" }}>
        <SearchForm key={f.card} path={path}>
          <input type="hidden" name="tab" value="log" />{f.card && <input type="hidden" name="of" value={f.card} />}
          <select className="input" name="by" aria-label={t("loy.by")} defaultValue={f.by}><option value="">{t("loy.everyone")}</option>{log.people.map((p) => <option key={p.id} value={p.id}>{p.role === "klopa" ? "Klopa" : byText(lang, p)}</option>)}</select>
          <select className="input" name="what" aria-label={t("loy.what")} defaultValue={f.what}><option value="">{t("loy.everything")}</option>{LOG_KINDS.map((k) => <option key={k} value={k}>{t(`loy.log.${k}`)}</option>)}</select>
          <select className="input" name="days" aria-label={t("loy.period")} defaultValue={f.days}><option value="7">{t("adm.days7")}</option><option value="30">{t("adm.days30")}</option><option value="0">{t("loy.allTime")}</option></select>
          {log.card && <Link className="chip active" scroll={false} href={`${path}?${new URLSearchParams(said)}`}>{showNo(log.card)} ×</Link>}
        </SearchForm>
        <SaveCsv lang={lang} name={`vjernost-${shop}.csv`} rows={rows} />
      </div>
      {!log.list.length ? <p className="notice">{t("loy.none")}</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th className="right">{t("loy.n")}</th><th>{t("crm.date")}</th><th>{t("loy.by")}</th><th>{t("loy.what")}</th><th>{t("card.one")}</th><th className="right">{t("loy.stamps")}</th><th>{t("loy.details")}</th><th /></tr></thead>
          <tbody>{log.list.map((l) => (
            <tr key={l.id} className={l.undone ? "undone" : ""}>
              <td className="right num">{l.n}</td><td className="keep">{orderDate(l.at)}</td><td>{byText(lang, l)}</td><td><Pill tone={LOG_TONE[l.what]}>{t(`loy.log.${l.what}`)}</Pill></td>
              <td>{l.card ? <><Link className="link" scroll={false} href={link({ card: l.card })}>{l.guest}</Link><small className="num keep">{showNo(l.no)}</small></> : "–"}</td>
              <td className="right num keep"><strong>{changeText(l.change)}</strong>{l.stamps !== null && <small>{fill(t("loy.leftNow"), { n: l.stamps })}</small>}</td><td><small className="wrap-text">{noteText(lang, l)}</small></td>
              <td className="right">{l.undone ? <small>{t("loy.undone")}</small> : owner && l.canUndo && <ActionButton lang={lang} action={undoLineAction} fields={{ branch, id: l.id }} label="loy.undo" look="light small" said="loy.undoDone" ask={{ title: t("loy.undoTitle"), text: `${logTitle(lang, l)}. ${t("loy.undoText")}` }} />}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {log.more && <Link className="btn light block more" scroll={false} href={link({ size: String(size + 50) })}>{fill(t("common.moreN"), { n: Math.min(50, all.list.length - log.list.length) })}</Link>}
      <p className="notice more">{t("loy.logRule")}</p>
    </>
  );
}

async function Workers({ me, lang, t, branch, path, rules, owner, alerts }: Here & { alerts: AlertView[] }) {
  const list = await readWorkers(me, branch);
  return (
    <>
      <section className="panel spaced">
        <div className="panel-head"><div><h2>{t("loy.tab.staff")}</h2><p>{t("staff.sub")}</p></div>{owner && <Link className="btn light" href="/accounts">{t("accounts.title")}</Link>}</div>
        <div className="table-wrap"><table>
          <thead><tr><th>{t("accounts.name")}</th><th>{t("accounts.role")}</th><th className="right">{t("staff.stamps")}</th><th className="right">{t("staff.cards")}</th><th className="right">{t("staff.rewards")}</th><th className="right">{t("staff.refused")}</th><th className="right">{t("loy.alerts")}</th><th /></tr></thead>
          <tbody>{list.map((w) => { const bad = alerts.filter((a) => a.by === w.id).length; return (
            <tr key={w.id}>
              <td><strong>{w.name}</strong>{owner && <small className="num">{w.phone || t("staff.noPhone")}</small>}</td><td>{t(`role.${w.role}`)}</td><td className="right num">{w.hand}</td><td className="right num">{w.cards}</td><td className="right num">{w.rewards}</td><td className="right num">{w.refused}</td><td className="right">{bad ? <Pill tone="red">{bad}</Pill> : "–"}</td>
              <td className="right"><span className="row nowrap end"><Link className="btn light small" scroll={false} href={`${path}?tab=log&days=30&by=${w.id}`} aria-label={`${t("loy.tab.log")}: ${w.name}`}>{t("loy.tab.log")}</Link>{owner && <WorkerPhone lang={lang} branch={branch} worker={w} />}</span></td>
            </tr>
          ); })}</tbody>
        </table></div><small className="under">{t("common.last30")}</small>
      </section>
      <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("staff.who")}</h2><ul className="rules">{([1, 2, 3, 4] as const).map((n) => <li key={n}>{fill(t(`staff.rule${n}`), { n: (rules ?? DEFAULT_RULES).dayLimit })}</li>)}</ul></section>
    </>
  );
}

"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MIN, localTime } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { canReject, isOpen, orderNo, PREP_TIMES, unanswered, waiting } from "@/core/orders";
import { canFail, cashDue } from "@/core/pickup";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { timeLabel, whenLabel } from "@/i18n/when";
import { acceptOrderAction, moreTimeAction, stepOrderAction } from "@/server/actions";
import type { BoardData, OrderView } from "@/server/orders";
import { useAction } from "./ActionButton";
import { Dispatch, DropPlace } from "./Dispatch";
import { Icon } from "./Icon";
import { Pill } from "./kit";
import { Modal } from "./Modal";
import { endText, hasAllergy, OrderNote, OrderStatus, Receipt } from "./OrderParts";
import { CashButton } from "./OrderWindows";
import { orderDate, orderTitle, stepOf } from "./order-text";

/* Live orders on a phone: a small card for each order, and a window that fills the screen to check it. */

const mins = (from: number, to: number) => Math.max(0, Math.floor((to - from) / MIN));
export const WAY_ICON = { tables: "table", pickup: "bag", delivery: "bike" } as const;
const Line = ({ name, value, over }: { name: string; value: string; over?: boolean }) => <span className={over ? "over" : ""}><small>{name}</small> <b>{value}</b></span>;
/** How long the order waits since it was made, and in how many minutes the food is ready. A finished one shows when it ended. */
function Times({ lang, order: o, now, late }: { lang: Lang; order: OrderView; now: number; late: boolean }) {
  const t = translator(lang), cooks = o.status === "accepted" || o.status === "preparing";
  if (!isOpen(o.status)) return <span className="tile-time"><b>{timeLabel(o.closedAt ?? o.createdAt)}</b></span>;
  return (
    <span className="tile-time">
      {o.scheduledAt ? <b>{fill(t("order.for"), { n: whenLabel(lang, o.scheduledAt, localTime(new Date(now)).day) })}</b> : <Line name={t("tile.waits")} value={`${mins(o.createdAt, now)} min`} over={late} />}
      {cooks && o.dueAt !== null && (o.dueAt <= now ? <Line name={t("tile.late")} value={`${mins(o.dueAt, now)} min`} over /> : <Line name={t("tile.readyIn")} value={`${Math.ceil((o.dueAt - now) / MIN)} min`} />)}
    </span>
  );
}
/** What was finished: the last pickups and deliveries, the last tables and calls, and everything that nobody paid yet. */
const LAST = 10;
export function forPhone(orders: OrderView[]) {
  const at = (o: OrderView) => (isOpen(o.status) ? o.createdAt : o.closedAt ?? o.createdAt), sorted = [...orders].sort((a, b) => at(b) - at(a));
  const done = sorted.filter((o) => !isOpen(o.status)), online = done.filter((o) => o.channel !== "tables").slice(0, LAST), tables = done.filter((o) => o.channel === "tables").slice(0, LAST);
  return sorted.filter((o) => isOpen(o.status) || online.includes(o) || tables.includes(o) || cashDue(o));
}
export const STEP_ICON = { new: "bell", accepted: "clock", inprogress: "flame", preparing: "flame", ready: "store", delivering: "bike", completed: "check" } as const;
/** The cards of a step, the newest on the left. A new order must be seen, so the row goes back to its beginning. */
export function Row({ first, isNew, children }: { first?: string; isNew: boolean; children: React.ReactNode }) {
  const row = useRef<HTMLDivElement>(null), atStart = useRef(true);
  useLayoutEffect(() => { if (row.current && (isNew || atStart.current)) row.current.scrollLeft = 0; }, [first, isNew]);
  return <div ref={row} className="tiles phone-only" onScroll={(e) => { atStart.current = e.currentTarget.scrollLeft < 40; }}>{children}</div>;
}
/** Red, blue or yellow, as on a computer. */
const Way = ({ lang, order: o }: { lang: Lang; order: OrderView }) => <span className={`channel ${o.channel === "tables" ? "dinein" : o.channel}`}><Icon name={WAY_ICON[o.channel]} />{placeOf(lang, o)}</span>;
const placeOf = (lang: Lang, o: OrderView) => (o.channel === "tables" ? fill(translator(lang)("table.n"), { n: o.table }) : translator(lang)(`type.${o.channel}`));

/** The number, where it goes and the time. Everything else is in the window. A call has nothing to check, so its button is on the card. */
export function Tile({ lang, branch, data, order: o, now, busy, onOpen, onCall }: { lang: Lang; branch: string; data: BoardData; order: OrderView; now: number; busy: boolean; onOpen: () => void; onCall: () => void }) {
  const t = translator(lang), isNew = o.status === "new", call = o.kind !== "order", alarm = isNew ? unanswered(o, data.rules, now) : call ? "" : waiting(o, data.rules, now), look = `tile ${isNew ? "new" : ""} ${alarm}`, times = <Times lang={lang} order={o} now={now} late={alarm === "late"} />;
  if (call) return <div className={look}><strong>{t(`kind.${o.kind}` as TextKey)}</strong><Way lang={lang} order={o} />{times}{isOpen(o.status) && <button type="button" className="btn small green" disabled={busy} aria-label={`${t(isNew ? "board.take" : "board.done")}: ${orderTitle(lang, o)}`} onClick={onCall}>{t(isNew ? "board.take" : "board.done")}</button>}</div>;
  // The whole card opens the order, and the button above it confirms the money.
  if (cashDue(o)) return (
    <div className={look}>
      <button type="button" className="tile-open" aria-haspopup="dialog" aria-label={`${orderNo(o.number)}, ${placeOf(lang, o)}`} onClick={onOpen} />
      <strong>{orderNo(o.number)}</strong><Way lang={lang} order={o} /><b className="num">{formatMoney(o.total)}</b>{times}
      <CashButton lang={lang} branch={branch} order={o} look="green small" />
    </div>
  );
  return (
    <button type="button" className={look} aria-haspopup="dialog" onClick={onOpen}>
      <strong>{orderNo(o.number)}</strong>
      <Way lang={lang} order={o} />
      {isOpen(o.status) ? <span>{plural(lang, o.items.reduce((n, i) => n + i.qty, 0), "dishes")}{hasAllergy(o) && <> <Icon name="flag" /><span className="sr-only">{t("board.allergy")}</span></>}</span> : o.paidAt ? <Pill tone="green">{t("mix.collected")}</Pill> : o.status !== "completed" && <OrderStatus lang={lang} order={o} />}
      {times}
    </button>
  );
}

type SheetProps = { lang: Lang; branch: string; shop: string; data: BoardData; order: OrderView; onClose: () => void; onGo: (what: "reject" | "fail" | "fix" | "show") => void; onPrint: () => void };
/** The whole order. A new one is accepted here, after the staff has seen it; a later one goes to its next step. */
export function OrderSheet({ lang, branch, shop, data, order: o, onClose, onGo, onPrint }: SheetProps) {
  const t = translator(lang), [run, busy] = useAction(lang), [minutes, setMinutes] = useState(data.prep), times = [...new Set([...PREP_TIMES, data.prep])].sort((a, b) => a - b);
  // The usual time is chosen at first, so it has to be visible in the row.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = row.current, chosen = el?.querySelector<HTMLElement>(".active"); if (el && chosen) el.scrollLeft = chosen.offsetLeft - el.offsetLeft - (el.clientWidth - chosen.offsetWidth) / 2; }, []);
  const isNew = o.status === "new", open = isOpen(o.status), step = open && !isNew ? stepOf(o, data.rules.workflow) : null, timed = data.rules.timed && data.rules.workflow === "simple", fixes = o.status === "completed" || (o.status === "unfulfilled" && o.channel === "tables");
  return (
    <Modal lang={lang} look="sheet" title={`${orderNo(o.number)} · ${placeOf(lang, o)}`} sub={`${orderDate(o.createdAt)} · ${t(o.source === "staff" ? "order.byStaff" : "order.byGuest")}`} onClose={onClose}>
      <div className="stack">
        <div className="row between wrap"><span className="row wrap"><OrderStatus lang={lang} order={o} />{o.area && <span>{o.area}</span>}</span>{canReject(o) && <button type="button" className="btn danger small" disabled={busy} onClick={() => onGo("reject")}>{t("board.reject")}</button>}</div>
        {o.scheduledAt && <p className="notice amber">{fill(t("order.for"), { n: orderDate(o.scheduledAt) })}</p>}
        <OrderNote lang={lang} order={o} />
        {(o.name || o.phone) && <p className="row between wrap"><strong>{o.name || t("order.guest")}</strong>{o.phone && <a className="btn light small" href={`tel:${o.phone.replace(/[^+0-9]/g, "")}`}>{o.phone}</a>}</p>}
        {o.channel === "delivery" && <div className="stack tight"><p className="label">{t("track.toAddress")}</p><DropPlace lang={lang} order={o} place={data.place} />{isNew && <small>{fill(t("drive.added"), { n: o.zoneMinutes })}</small>}</div>}
        <Receipt lang={lang} order={o} shop={shop} />
        {open && o.changeFrom && <p className="notice">{t("checkout.changeFrom")}: <strong>{formatMoney(o.changeFrom)}</strong> · {fill(t("board.change"), { n: formatMoney(o.changeFrom - o.total) })}</p>}
        {!open && o.status !== "completed" && <p className="notice red">{endText(lang, o)}</p>}
        {o.status === "completed" && o.issue && <p className="notice amber">{t(o.issueType ? `mix.issue.${o.issueType as "other"}` : "board.fixIssue")}: {o.issue}</p>}
        <Dispatch lang={lang} branch={branch} order={o} assign={data.rules.screens.includes("driver")} />
        <div className="row wrap">
          <button type="button" className="btn light small" onClick={onPrint}><Icon name="printer" />{t("hist.slip")}</button>
          <button type="button" className="btn light small" onClick={() => onGo("show")}>{t("board.allAbout")}</button>
          {canFail(o) && <button type="button" className="btn light small" onClick={() => onGo("fail")}><Icon name="flag" />{t("board.fail")}</button>}
          {fixes && <button type="button" className="btn light small" onClick={() => onGo("fix")}>{t(o.channel === "tables" ? "board.fix" : "mix.correctOutcome")}</button>}
        </div>
      </div>
      {isNew ? (
        <div className="sheet-foot">
          <span className="label">{t("board.within")}</span>
          <div ref={row} className="sheet-times" role="group" aria-label={t("board.within")}>{times.map((n) => <button key={n} type="button" className={`chip ${n === minutes ? "active" : ""}`} aria-pressed={n === minutes} disabled={busy} onClick={() => setMinutes(n)}>{n} min</button>)}</div>
          {(o.channel === "tables" || timed) && <small className="muted">{t(o.channel === "tables" ? "board.timer" : "mix.timedHint")}</small>}
          <button type="button" className="btn green sheet-go" disabled={busy} onClick={() => run(acceptOrderAction, { branch, id: o.id, minutes: String(minutes) }, onClose)}><span>{t("board.accept")}</span><span className="num">{minutes} min</span></button>
        </div>
      ) : step ? (
        <div className="sheet-foot">
          {(o.status === "accepted" || o.status === "preparing") && <button type="button" className="btn light" disabled={busy} title={t("board.moreTime")} aria-label={t("board.moreTime")} onClick={() => run(moreTimeAction, { branch, id: o.id })}>+5 min{o.dueAt !== null && ` · ${timeLabel(o.dueAt)}`}</button>}
          <button type="button" className={`btn sheet-go center ${step.look}`} disabled={busy} onClick={() => run(stepOrderAction, { branch, id: o.id, status: o.status }, onClose)}>{t(step.text)}</button>
        </div>
      ) : cashDue(o) && <div className="sheet-foot"><CashButton lang={lang} branch={branch} order={o} look="green sheet-go center" /></div>}
    </Modal>
  );
}

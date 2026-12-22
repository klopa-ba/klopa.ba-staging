"use client";
import { useState } from "react";
import { MIN } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import { canMiss, cashDue } from "@/core/pickup";
import { canReject, CHANNELS, isOpen, nextStep, SOUND_NAMES, unanswered, waiting, type Channel, type Status } from "@/core/orders";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { timeLabel } from "@/i18n/when";
import { acceptOrderAction, missedOrderAction, moreTimeAction, soundAction, stepOrderAction, timedAction, workflowAction } from "@/server/actions";
import type { BoardData, OrderView } from "@/server/orders";
import { ActionButton, useAction } from "./ActionButton";
import { Icon } from "./Icon";
import { Empty, WorkTitle } from "./kit";
import { Modal } from "./Modal";
import { AtTable, Items, OrderNote, Print, reasonOf, Slip } from "./OrderParts";
import { orderTitle } from "./order-text";
import { Dispatch, DropPlace } from "./Dispatch";
import { AcceptWindow, CashButton, FixWindow, OrderWindow, RejectWindow } from "./OrderWindows";
import { Choice } from "./Segment";
import { play, setSound, useSound } from "./sounds";
import { useNow } from "./useNow";

type Props = { lang: Lang; shop: { id: string; name: string }; data: BoardData; manages: boolean };
type Open = { what: "accept" | "reject" | "fix" | "show"; id: string };
const COLUMNS = { full: ["new", "accepted", "preparing", "ready", "delivering", "completed"], simple: ["new", "inprogress", "completed"] } as const;
/** Finished orders on the board. The rest is in the history. */
const DONE = 8;

/** What everybody who works with orders needs: the windows, the time and one tap to the next step. */
function useOrders({ lang, shop, data }: Omit<Props, "manages">) {
  const [open, setOpen] = useState<Open>(), [print, setPrint] = useState<OrderView>(), [run, busy] = useAction(lang), now = useNow(data.now), order = open && data.orders.find((o) => o.id === open.id), close = () => setOpen(undefined);
  const common = order && { lang, branch: shop.id, order, onClose: close };
  const windows = (
    <>
      {common && open.what === "accept" && order.status === "new" && <AcceptWindow {...common} prep={data.prep} timed={data.rules.timed && data.rules.workflow === "simple"} place={data.place} />}
      {common && open.what === "reject" && canReject(order) && <RejectWindow {...common} off={data.off} />}
      {common && open.what === "fix" && order.status === "completed" && <FixWindow {...common} />}
      {common && open.what === "show" && <OrderWindow {...common} shop={shop.name} off={data.off} place={data.place} drivers={data.rules.screens.includes("driver")} />}
      {print && <Print onDone={() => setPrint(undefined)}><Slip lang={lang} order={print} /></Print>}
    </>
  );
  return { now, busy, windows, print: setPrint, open: (what: Open["what"], o: OrderView) => setOpen({ what, id: o.id }), run };
}
type Tools = ReturnType<typeof useOrders>;
type TicketProps = { lang: Lang; branch: string; data: BoardData; order: OrderView; tools: Tools };

const mins = (from: number, to: number) => Math.max(0, Math.floor((to - from) / MIN));
const Elapsed = ({ lang, at, now }: { lang: Lang; at: number; now: number }) => <span className="ticket-time elapsed-time"><small>{translator(lang)("board.waiting")}</small><b>{mins(at, now)} min</b></span>;
export const Remaining = ({ lang, due, now }: { lang: Lang; due: number; now: number }) => <span className={`ticket-time remaining-time ${due <= now ? "late" : ""}`}><small>{translator(lang)("board.left")}</small><b>{Math.max(0, Math.ceil((due - now) / MIN))} min</b></span>;

/** The button for the next step, with the text of the prototype. */
function StepButton({ lang, branch, data, order: o, tools }: TicketProps) {
  const t = translator(lang), step = o.kind === "order" ? nextStep(o, data.rules.workflow) : "completed";
  const text: TextKey = o.kind !== "order" ? "board.done" : o.channel !== "tables" && data.rules.workflow === "simple" ? "board.finish" : o.status === "delivering" ? "board.delivered" : o.channel === "delivery" && o.status === "ready" ? "board.out" : o.channel === "pickup" && o.status === "ready" ? "board.picked" : data.rules.workflow === "simple" || o.status === "ready" ? "board.served" : o.status === "accepted" ? "board.start" : "board.ready";
  return step && !o.failed && <button type="button" className={`btn ${step === "completed" ? "green" : step === "delivering" ? "ink" : ""}`} disabled={tools.busy} onClick={() => tools.run(stepOrderAction, { branch, id: o.id, status: o.status })}>{t(text)}</button>;
}

function Ticket(props: TicketProps) {
  const { lang, branch, data, order: o, tools } = props, t = translator(lang), { now } = tools, live = isOpen(o.status), call = o.kind !== "order", isNew = o.status === "new";
  const alarm = isNew ? unanswered(o, data.rules, now) : call ? "" : waiting(o, data.rules, now), timed = o.status === "accepted" || o.status === "preparing";
  return (
    <article className={`ticket from-${o.channel === "tables" ? "dinein" : o.channel} ${alarm} ${isNew && alarm === "late" ? "qr-overdue" : ""} ${isNew && now - o.createdAt < 10_000 ? "fresh" : ""}`}>
      <div className="row between ticket-heading">
        <div className="ticket-heading-name">{call ? <strong>{orderTitle(lang, o)}</strong> : <button type="button" className="ticket-id" onClick={() => tools.open("show", o)}>{orderTitle(lang, o)}</button>}{live && <Elapsed lang={lang} at={o.createdAt} now={now} />}</div>
        {live ? timed && o.dueAt !== null && <Remaining lang={lang} due={o.dueAt} now={now} /> : <span className="muted num">{timeLabel(o.closedAt ?? o.createdAt)}</span>}
      </div>
      {!call && (
        <>
          <AtTable lang={lang} order={o} wide />
          <span className="row between nowrap"><span>{o.name || t("order.guest")}{live && o.source === "staff" && <small> · {t("order.byStaff")}</small>}</span>{live && <button type="button" className="icon-btn mini" aria-label={`${t("hist.slip")}: ${orderTitle(lang, o)}`} title={t("hist.slip")} onClick={() => tools.print(o)}><Icon name="printer" /></button>}</span>
          {live && o.channel === "delivery" && <DropPlace lang={lang} order={o} place={data.place} links={o.status === "ready" || o.status === "delivering"} />}
          {live && <><OrderNote lang={lang} order={o} /><Items lang={lang} order={o} /></>}
          <div className="row between wrap" style={{ gap: 4 }}><strong className="num">{formatMoney(o.total)}</strong>{live && o.changeFrom && <small>{fill(t("board.change"), { n: formatMoney(o.changeFrom - o.total) })}</small>}</div>
          {live && o.phone && <a className="link sm" href={`tel:${o.phone.replace(/[^+0-9]/g, "")}`}>{o.phone}</a>}
        </>
      )}
      {call && o.area && <small>{o.area}</small>}
      {live && o.takenName && <small className="muted">{fill(t("board.takenBy"), { n: o.takenName })}</small>}
      {o.status === "rejected" && <p className="notice red">{t("col.rejected")}: {reasonOf(lang, o)}</p>}
      {(o.status === "cancelled" || o.status === "noshow") && <p className="notice">{t(`col.${o.status}`)}</p>}
      {o.issue && <p className="notice amber">{t(o.issueType ? `mix.issue.${o.issueType as "other"}` : "board.fixIssue")}: {o.issue}</p>}
      {!live && o.byTimer && !o.issue && <small className="muted">{t(call && !o.takenAt ? "board.missed" : "board.byTimer")}</small>}
      {live && <Dispatch lang={lang} branch={branch} order={o} assign={data.rules.screens.includes("driver")} />}
      {live && (
        <div className="actions">
          {isNew ? <button type="button" className="btn green" disabled={tools.busy} onClick={() => (call ? tools.run(acceptOrderAction, { branch, id: o.id }) : tools.open("accept", o))}>{t(call ? "board.take" : "board.accept")}</button> : <StepButton {...props} />}
          {!call && timed && <button type="button" className="btn light" disabled={tools.busy} title={t("board.moreTime")} aria-label={`${t("board.moreTime")}: ${orderTitle(lang, o)}`} onClick={() => tools.run(moreTimeAction, { branch, id: o.id })}>+5 min</button>}
          {canReject(o) && (isNew ? <button type="button" className="btn danger" onClick={() => tools.open("reject", o)}>{t("board.reject")}</button> : <button type="button" className="icon-btn" aria-label={`${t("board.reject")}: ${orderTitle(lang, o)}`} title={t("board.reject")} onClick={() => tools.open("reject", o)}><Icon name="x" /></button>)}
          {canMiss(o, data.rules.workflow) && <ActionButton lang={lang} action={missedOrderAction} fields={{ branch, id: o.id }} label="board.noshow" about={orderTitle(lang, o)} icon="flag" small said="board.noshowDone" ask={{ title: t("board.noshow"), text: t("board.noshowText") }} />}
        </div>
      )}
      {!call && o.status === "completed" && <div className="actions"><CashButton lang={lang} branch={branch} order={o} look="green small" /><button type="button" className="btn light small" onClick={() => tools.open("fix", o)}>{t(o.channel === "tables" ? "board.fix" : "mix.correctOutcome")}</button></div>}
    </article>
  );
}

/** Live orders: a column for every step, with orders and the calls of the tables. */
export function Board({ lang, shop, data, manages }: Props) {
  const t = translator(lang), tools = useOrders({ lang, shop, data }), sound = useSound(), [sounds, setSounds] = useState(false), flow = data.rules.workflow === "full" ? "full" : "simple", tickets = { lang, branch: shop.id, data, tools };
  const [only, setOnly] = useState<"" | Channel>(""), channels = CHANNELS.filter((c) => data.services.includes(c) || data.orders.some((o) => o.channel === c)), live = (c: "" | Channel) => data.orders.filter((o) => isOpen(o.status) && (!c || o.channel === c)).length, seen = data.orders.filter((o) => !only || o.channel === only), stopped = data.paused.filter((s) => s !== "reservations"), rides = data.services.includes("delivery") || data.orders.some((o) => o.status === "delivering");
  const inColumn = (c: string, s: Status) => (c === "new" || c === "ready" || c === "delivering" ? s === c : c === "completed" ? !isOpen(s) : flow === "simple" || c === "preparing" ? s === "preparing" || (flow === "simple" && (s === "accepted" || s === "ready" || s === "delivering")) : s === c);
  const calls = seen.filter((o) => o.kind !== "order" && !isOpen(o.status)).slice(0, 20);
  return (
    <>
      <WorkTitle title={t("board.title")} sub={t("board.sub")}>
        <button type="button" className={`icon-btn ${sound ? "on" : ""}`} aria-pressed={sound} aria-label={t(sound ? "board.soundOff" : "board.soundOn")} title={t(sound ? "board.soundOff" : "board.soundOn")} onClick={() => { setSound(!sound); if (!sound) play(data.rules.sound_table, 0, true); }}><Icon name={sound ? "sound" : "mute"} /></button>
        <button type="button" className="btn light" onClick={() => setSounds(true)}>{t("sound.title")}</button>
      </WorkTitle>
      {(!data.accepting || stopped.length > 0) && <p className="notice amber spaced">{data.accepting ? fill(t("board.pausedN"), { n: stopped.map((s) => t(`service.${s as "tables"}`)).join(", ") }) : t("biz.paused")}</p>}
      {manages && <div className="board-tools"><p className="sm muted">{t(`flow.hint.${flow}`)}</p><div className="row wrap"><span className="sm muted">{t("flow.title")}</span><Choice label={t("flow.title")} chosen={flow} busy={tools.busy} options={[{ id: "simple", text: t("flow.simple") }, { id: "full", text: t("flow.full") }]} onPick={(id) => { if (id !== flow) tools.run(workflowAction, { branch: shop.id, workflow: id }); }} />{flow === "simple" && (data.services.includes("pickup") || data.services.includes("delivery")) && <><span className="sm muted">{t("mix.timedMode")}</span><Choice label={t("mix.timedMode")} chosen={String(data.rules.timed)} busy={tools.busy} options={[{ id: "false", text: t("mix.timedOff") }, { id: "true", text: t("mix.timedOn") }]} onPick={(id) => { if (id !== String(data.rules.timed)) tools.run(timedAction, { branch: shop.id, on: id }); }} /></>}</div></div>}
      {channels.length > 1 && <div className="chips spaced" role="group" aria-label={t("order.type")}>{(["", ...channels] as const).map((c) => <button key={c} type="button" className={`chip ${only === c ? "active" : ""}`} aria-pressed={only === c} onClick={() => setOnly(c)}>{t(c === "" ? "board.all" : c === "tables" ? "type.dinein" : `type.${c}`)} ({live(c)})</button>)}</div>}
      <div className={`board ${flow} ${rides ? "rides" : ""}`} tabIndex={0} role="region" aria-label={t("board.title")}>
        {COLUMNS[flow].filter((c) => c !== "delivering" || rides).map((c) => {
          const here = seen.filter((o) => inColumn(c, o.status)), unpaid = here.filter(cashDue), shown = c === "completed" ? [...unpaid, ...here.filter((o) => !unpaid.includes(o)).slice(0, DONE)] : here; // nobody forgets the money
          return (
            <section key={c} className={`column col-${c}`}>
              <header><span>{t(`col.${c}`)}</span><span className="num">{here.length}</span></header>
              {shown.map((o) => <Ticket key={o.id} {...tickets} order={o} />)}
              {!shown.length && <p className="sm muted" style={{ textAlign: "center", padding: "20px 0" }}>{t("board.empty")}</p>}
            </section>
          );
        })}
      </div>
      {calls.length > 0 && <details className="panel" style={{ marginTop: 16 }}><summary>{t("board.requests")}</summary>{calls.map((o) => <p key={o.id}><span className="num">{timeLabel(o.createdAt)}</span> · {orderTitle(lang, o)} · {t(o.status === "rejected" ? "col.rejected" : o.byTimer && !o.takenAt ? "board.missed" : "board.done")}{o.takenName && ` · ${o.takenName}`}</p>)}</details>}
      {sounds && <Sounds lang={lang} branch={shop.id} data={data} manages={manages} onClose={() => setSounds(false)} />}
      {tools.windows}
    </>
  );
}

function Sounds({ lang, branch, data, manages, onClose }: { lang: Lang; branch: string; data: BoardData; manages: boolean; onClose: () => void }) {
  const t = translator(lang), [run, busy] = useAction(lang), [chosen, setChosen] = useState<Record<string, string>>({ online: data.rules.sound_online, table: data.rules.sound_table, call: data.rules.sound_call });
  return (
    <Modal lang={lang} title={t("sound.title")} sub={t("sound.sub")} onClose={onClose}>
      <p className="notice">{t("sound.device")}</p>
      {(["online", "table", "call"] as const).map((k) => (
        <div key={k} className="sound-row">
          <div className="field"><label htmlFor={`sound-${k}`}>{t(`sound.for.${k}`)}</label>
            <select id={`sound-${k}`} value={chosen[k]} disabled={!manages || busy} onChange={(e) => { const next = e.target.value; setChosen({ ...chosen, [k]: next }); play(next, 0, true); run(soundAction, { branch, what: k, sound: next }); }}>{SOUND_NAMES.map((s) => <option key={s} value={s}>{t(`sound.${s}`)}</option>)}</select></div>
          <button type="button" className="icon-btn" aria-label={`${t("sound.play")}: ${t(`sound.for.${k}`)}`} title={t("sound.play")} onClick={() => play(chosen[k], 0, true)}><Icon name="sound" /></button>
        </div>
      ))}
      <div className="modal-foot"><button type="button" className="btn" onClick={onClose}>{t("order.close")}</button></div>
    </Modal>
  );
}

/** The screen of the kitchen (what to prepare, no prices) or of the waiter (calls, new orders and food that is ready). */
export function StaffScreen({ lang, shop, data, screen }: Omit<Props, "manages"> & { screen: "waiter" | "kitchen" }) {
  const t = translator(lang), tools = useOrders({ lang, shop, data }), common = { lang, branch: shop.id, data, tools };
  const list = data.orders.filter((o) => isOpen(o.status) && (screen === "kitchen" ? o.kind === "order" && (o.status === "accepted" || o.status === "preparing") : o.kind !== "order" || o.status === "new" || (o.status === "ready" && o.channel !== "delivery") || data.rules.workflow === "simple"));
  return (
    <>
      <WorkTitle title={t(`screen.${screen}`)} sub={t(`screen.${screen}Text`)} />
      {!list.length ? <Empty title={t("screen.empty")} text={shop.name} /> : (
        <div className="mix-grid">
          {list.map((o) => screen === "waiter" ? <Ticket key={o.id} {...common} order={o} /> : (
            <article key={o.id} className="panel stack">
              <div className="row between"><h2>{orderTitle(lang, o)}</h2>{o.dueAt !== null && <Remaining lang={lang} due={o.dueAt} now={tools.now} />}</div>
              <AtTable lang={lang} order={o} wide />
              <OrderNote lang={lang} order={o} /><Items lang={lang} order={o} />
              <div className="row wrap"><StepButton {...common} order={o} /><button type="button" className="btn light" disabled={tools.busy} title={t("board.moreTime")} onClick={() => tools.run(moreTimeAction, { branch: shop.id, id: o.id })}>+5 min</button><button type="button" className="icon-btn" aria-label={`${t("hist.slip")}: ${orderTitle(lang, o)}`} title={t("hist.slip")} onClick={() => tools.print(o)}><Icon name="printer" /></button></div>
            </article>
          ))}
        </div>
      )}
      {tools.windows}
    </>
  );
}

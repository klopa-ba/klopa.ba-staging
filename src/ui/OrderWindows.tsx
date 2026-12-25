"use client";
import { useState } from "react";
import { driveTo, type Point } from "@/core/delivery";
import { formatMoney } from "@/core/menu";
import { canFail, cashDue, faultsFor, issuesFor, isShopFault, UNPAID_WHY } from "@/core/pickup";
import { canReject, isOpen, orderNo, PREP_TIMES, reasonsFor } from "@/core/orders";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { acceptOrderAction, collectCashAction, failOrderAction, fixOrderAction, fixOutcomeAction, orderNoteAction, rejectOrderAction, uncollectCashAction } from "@/server/actions";
import type { FoundOrders, OrderView } from "@/server/orders";
import { ActionButton, useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Dispatch, DropPlace } from "./Dispatch";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { Pill, say } from "./kit";
import { Modal } from "./Modal";
import { AtTable, endText, OrderNote, OrderStatus, Print, PrintedReceipt, Receipt, Slip } from "./OrderParts";
import { orderDate, orderTitle } from "./order-text";
import { driveText } from "./Zones";

type Common = { lang: Lang; branch: string; order: OrderView; onClose: () => void };
const Ids = ({ branch, order }: Pick<Common, "branch" | "order">) => <><input type="hidden" name="branch" value={branch} /><input type="hidden" name="id" value={order.id} /></>;

type Dish = OrderView["items"][number];
/** The dishes of an order, each once. */
const dishesOf = (o: OrderView): Dish[] => [...new Map(o.items.filter((i) => i.dish).map((i) => [i.dish!, i])).values()];
const Missing = ({ lang, dishes, off }: { lang: Lang; dishes: Dish[]; off: string[] }) => (
  <fieldset className="missing-box">
    <legend className="label">{translator(lang)("reject.which")}</legend>
    {dishes.map((i) => <label key={i.dish} className="check"><input type="checkbox" name="missing" value={i.dish!} defaultChecked={dishes.length === 1 || off.includes(i.dish!)} />{say(lang, i)}</label>)}
    <label className="check"><input type="checkbox" name="off" value="1" defaultChecked />{translator(lang)("reject.switchOff")}</label>
  </fieldset>
);

/** One tap on the time accepts the order. */
export function AcceptWindow({ lang, branch, order: o, prep, timed, place, onClose }: Common & { prep: number; timed: boolean; place: Point | null }) {
  const t = translator(lang), drive = driveTo(place, o.at), [run, busy] = useAction(lang), times = [...new Set([...PREP_TIMES, prep])].sort((a, b) => a - b);
  return (
    <Modal lang={lang} title={fill(t("board.acceptTitle"), { id: orderTitle(lang, o) })} sub={fill(t("board.usual"), { n: prep })} onClose={onClose}>
      <OrderNote lang={lang} order={o} />
      {o.scheduledAt && <p className="notice amber">{fill(t("order.for"), { n: orderDate(o.scheduledAt) })}</p>}
      <p>{t("board.acceptText")}</p>
      {o.channel === "delivery" && <p className="drive"><Icon name="bike" />{drive && `${t("drive.one")}: ${driveText(lang, drive)}. `}{fill(t("drive.added"), { n: o.zoneMinutes })}</p>}
      <div className="time-choices">{times.map((n) => <button key={n} type="button" className={`btn ${n === prep ? "green" : "light"}`} disabled={busy} onClick={() => run(acceptOrderAction, { branch, id: o.id, minutes: String(n) }, onClose)}>{n} min</button>)}</div>
      {(o.channel === "tables" || timed) && <p className="sm muted">{t(o.channel === "tables" ? "board.timer" : "mix.timedHint")}</p>}
    </Modal>
  );
}

export function RejectWindow({ lang, branch, order: o, off, onClose }: Common & { off: string[] }) {
  const t = translator(lang), dishes = dishesOf(o), call = o.kind !== "order", reasons = call ? (["other"] as const) : reasonsFor(o.channel).filter((r) => r !== "missing" || dishes.length > 0);
  return (
    <Modal lang={lang} title={fill(t("board.rejectTitle"), { id: orderTitle(lang, o) })} sub={t(o.channel === "tables" ? "board.rejectSub" : "board.rejectPickup")} onClose={onClose}>
      <ActionForm lang={lang} action={rejectOrderAction} button="board.reject" look="danger" keep onDone={onClose} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <Ids branch={branch} order={o} />
        <div className="stack tight" hidden={call}>
          {reasons.map((r, n) => [
            <label key={r} className="radio-card"><input type="radio" name="reason" value={r} defaultChecked={n === 0} />{t(`reject.${r}`)}</label>,
            r === "missing" && <Missing key="box" lang={lang} dishes={dishes} off={off} />,
          ])}
        </div>
        <div className="other-box"><Field label={t(call ? "order.reason" : "board.rejectOther")} name="reason_text" maxLength={120} required={false} /></div>
      </ActionForm>
    </Modal>
  );
}

/** An accepted order that will not be completed: what happened decides the outcome. Nothing is chosen at first, because it may count against the customer. */
export function FailWindow({ lang, branch, order: o, off, workflow, onClose }: Common & { off: string[]; workflow: string }) {
  const t = translator(lang), dishes = dishesOf(o), all = faultsFor(o, workflow).filter((f) => f !== "missing" || dishes.length > 0), ours = all.filter(isShopFault), theirs = all.filter((f) => !isShopFault(f));
  const choice = (f: string, text: TextKey) => <label key={f} className="radio-card"><input type="radio" name="reason" value={f} required />{t(text)}</label>;
  return (
    <Modal lang={lang} title={fill(t("fail.title"), { id: orderTitle(lang, o) })} sub={t(o.channel === "tables" ? "fail.subTable" : "fail.sub")} onClose={onClose}>
      {o.failed && <p className="notice red">{t("mix.failed")}: {o.failed}</p>}
      <ActionForm lang={lang} action={failOrderAction} button="fail.close" look="danger" keep said="fail.done" onDone={onClose} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <Ids branch={branch} order={o} />
        <div className="stack tight" role="group" aria-label={t("fail.ours")}>
          <div><p className="label">{t("fail.ours")}</p><p className="sm muted">{t("fail.oursText")}</p></div>
          {ours.map((f) => [choice(f, `fail.${f}`), f === "missing" && <Missing key="box" lang={lang} dishes={dishes} off={off} />])}
          <div className="other-box"><Field label={t("fail.why")} name="reason_text" maxLength={120} required={false} /></div>
        </div>
        {theirs.length > 0 && <div className="stack tight" role="group" aria-label={t("fail.theirs")}><div><p className="label">{t("fail.theirs")}</p><p className="sm muted">{t("fail.theirsText")}</p></div>{theirs.map((f) => choice(f, `mix.issue.${f}` as TextKey))}</div>}
      </ActionForm>
    </Modal>
  );
}

/** The staff has the money of an order that was picked up. Before that it is a button, afterwards a mark. */
export function CashButton({ lang, branch, order: o, look = "green" }: Omit<Common, "onClose"> & { look?: string }) {
  const t = translator(lang);
  if (cashDue(o)) return <ActionButton lang={lang} action={collectCashAction} fields={{ branch, id: o.id }} label="mix.collect" about={orderNo(o.number)} look={look} ask={{ title: `${t("mix.collect")}: ${formatMoney(o.total)}`, text: `${orderNo(o.number)}, ${o.name}`, look: "green" }} />;
  return o.paidAt ? <Pill tone="green">{t("mix.collected")}</Pill> : null;
}
function UnpaidWindow({ lang, branch, order: o, onClose }: Common) {
  const t = translator(lang);
  return (
    <Modal lang={lang} title={t("mix.uncollectTitle")} sub={`${orderNo(o.number)}, ${formatMoney(o.total)}`} onClose={onClose}>
      <p>{t("mix.uncollectText")}</p>
      <ActionForm lang={lang} action={uncollectCashAction} button="mix.uncollect" look="danger" keep onDone={onClose} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <Ids branch={branch} order={o} />
        <fieldset className="stack tight"><legend className="label">{t("mix.uncollectWhy")}</legend>{UNPAID_WHY.map((w, n) => <label key={w} className="radio-card"><input type="radio" name="why" value={w} defaultChecked={n === 0} />{t(`mix.uncollect.${w}`)}</label>)}</fieldset>
        <Field label={t("board.fixReason")} name="reason_text" maxLength={150} required={false} />
      </ActionForm>
    </Modal>
  );
}
/** An order that was picked up, or not after all. A paid one stays completed, and only the problem is written down. */
function OutcomeWindow({ lang, branch, order: o, onClose }: Common) {
  const t = translator(lang), [undo, setUndo] = useState(false);
  if (undo) return <UnpaidWindow lang={lang} branch={branch} order={o} onClose={onClose} />;
  return (
    <Modal lang={lang} title={`${t("mix.correctOutcome")} ${orderNo(o.number)}`} onClose={onClose}>
      {o.paidAt && <p className="notice green row between wrap"><span>{t("mix.collected")}</span><button type="button" className="btn light small" onClick={() => setUndo(true)}>{t("mix.uncollect")}</button></p>}
      <ActionForm lang={lang} action={fixOutcomeAction} button="shop.save" keep onDone={onClose} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <Ids branch={branch} order={o} />
        <Select label={t("mix.correctOutcome")} name="result" defaultValue="noshow">{!o.paidAt && <option value="preparing">{t("mix.stillWorking")}</option>}<option value="noshow">{t("mix.notReceived")}</option></Select>
        <Select label={t("mix.issueType")} name="issue_type">{issuesFor(o.channel).map((i) => <option key={i} value={i}>{t(`mix.issue.${i}`)}</option>)}</Select>
        <TextField label={t("board.fixReason")} name="reason_text" required minLength={3} maxLength={200} />
      </ActionForm>
    </Modal>
  );
}

export function FixWindow(props: Common) {
  return props.order.channel === "tables" ? <TableFix {...props} /> : <OutcomeWindow {...props} />;
}
function TableFix({ lang, branch, order: o, onClose }: Common) {
  const t = translator(lang);
  return (
    <Modal lang={lang} title={fill(t("board.fixTitle"), { id: orderNo(o.number) })} onClose={onClose}>
      <ActionForm lang={lang} action={fixOrderAction} button="shop.save" keep onDone={onClose} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <Ids branch={branch} order={o} />
        <Select label={t("board.fix")} name="result"><option value="progress">{t("board.fixProgress")}</option>{o.status === "completed" && <option value="issue">{t("board.fixIssue")}</option>}</Select>
        <TextField label={t("board.fixReason")} name="reason_text" required minLength={3} maxLength={200} />
      </ActionForm>
    </Modal>
  );
}

const stepText = (lang: Lang, l: { what: string; text: string }) => {
  const t = translator(lang), [why, ...more] = l.text.split(": ");
  if (l.what === "unpaid") return `${t("course.unpaid")}: ${[t(`mix.uncollect.${why}` as TextKey), ...more].join(": ")}`;
  return l.what === "fixed" ? `${t("board.fix")}: ${l.text}` : l.what === "paid" ? t("course.paid") : l.what === "driver" ? `${t("course.driver")}: ${l.text}` : l.what === "failed" ? `${t("mix.failed")}: ${l.text}` : l.what === "retry" ? t("course.retry") : l.text;
};

/** Everything about one order: what, who, when, the internal notes, and printing. Without `branch` it is only for reading (Admin). */
export function OrderWindow({ lang, branch, order: o, shop, off = [], workflow = "full", same, place, drivers = false, onClose }: Omit<Common, "branch"> & { branch?: string; shop: string; off?: string[]; workflow?: string; place?: Point | null; drivers?: boolean; /** Other orders of the same customer. */ same?: Pick<FoundOrders["orders"][number], "same" | "before"> }) {
  const t = translator(lang), [print, setPrint] = useState<"slip" | "copy">(), [next, setNext] = useState<"fix" | "reject" | "fail">(), notes = o.log.filter((l) => l.what === "note"), steps = o.log.filter((l) => l.what !== "note"), ended = !isOpen(o.status) && o.status !== "completed";
  if (branch && next === "fix") return <FixWindow lang={lang} branch={branch} order={o} onClose={onClose} />;
  if (branch && next === "fail") return <FailWindow lang={lang} branch={branch} order={o} off={off} workflow={workflow} onClose={onClose} />;
  if (branch && next === "reject") return <RejectWindow lang={lang} branch={branch} order={o} off={off} onClose={onClose} />;
  return (
    <Modal lang={lang} title={orderTitle(lang, o)} sub={`${orderDate(o.createdAt)} · ${o.source === "staff" ? t("order.byStaff") : t("order.byGuest")}`} onClose={onClose}>
      <div className="stack">
        <div className="row wrap"><AtTable lang={lang} order={o} wide /><OrderStatus lang={lang} order={o} />{o.name && <strong>{o.name}</strong>}{o.phone && <a className="link" href={`tel:${o.phone.replace(/[^+0-9]/g, "")}`}>{o.phone}</a>}{branch ? <CashButton lang={lang} branch={branch} order={o} look="small green" /> : o.paidAt ? <Pill tone="green">{t("mix.collected")}</Pill> : null}</div>
        {o.changeFrom && <p className="notice">{t("checkout.changeFrom")}: <strong>{formatMoney(o.changeFrom)}</strong> · {fill(t("board.change"), { n: formatMoney(o.changeFrom - o.total) })}</p>}
        {o.channel === "delivery" && <div className="stack tight"><p className="label">{t("track.toAddress")}</p><DropPlace lang={lang} order={o} place={place} />{o.driver && <small>{t("course.driver")}: {o.driver}</small>}{branch ? <Dispatch lang={lang} branch={branch} order={o} assign={drivers} /> : o.failed && <p className="notice red">{t("mix.failed")}: {o.failed}</p>}</div>}
        <OrderNote lang={lang} order={o} />
        {ended && <p className="notice red">{endText(lang, o)}</p>}
        {!ended && o.issue && <p className="notice amber">{t(o.issueType ? `mix.issue.${o.issueType as "other"}` : "board.fixIssue")}: {o.issue}</p>}
        <div className="receipt-shadow"><Receipt lang={lang} order={o} shop={shop} /></div>
        <div><p className="label">{t("hist.course")}</p>{steps.map((l) => <div key={l.id} className="receipt-line"><span>{l.what === "status" ? t(`col.${l.status}` as TextKey) : stepText(lang, l)}<small>{l.who || t(l.status === "completed" ? "order.clock" : "order.byGuest")}</small></span><span className="num">{orderDate(l.at)}</span></div>)}</div>
        {same && same.same > 0 && <div><p className="label">{fill(t("hist.same"), { n: same.same })}</p>{same.before.map((b) => <div key={b.id} className="receipt-line"><span>{orderNo(b.number)} <small>{orderDate(b.at)}, {t(`col.${b.status}` as TextKey)}</small></span><span className="num">{formatMoney(b.total)}</span></div>)}</div>}
        {branch && (
          <div className="stack tight">
            <p className="label">{t("hist.notes")}</p>
            {notes.map((n) => <p key={n.id} className="reply">{n.text} <small>{n.who}, {orderDate(n.at)}</small></p>)}
            <ActionForm lang={lang} action={orderNoteAction} button="shop.save" look="light" className="row wrap">
              <Ids branch={branch} order={o} /><input className="input grow" name="text" maxLength={200} required aria-label={t("hist.noteAdd")} placeholder={t("hist.noteAdd")} />
            </ActionForm>
          </div>
        )}
      </div>
      <div className="modal-foot">
        <button type="button" className="btn light" onClick={onClose}>{t("order.close")}</button>
        {branch && canFail(o) && <button type="button" className="btn light" onClick={() => setNext("fail")}><Icon name="flag" />{t("board.fail")}</button>}
        {branch && canReject(o) && <button type="button" className="btn danger" onClick={() => setNext("reject")}>{t("board.reject")}</button>}
        {branch && o.status === "completed" && <button type="button" className="btn light" onClick={() => setNext("fix")}>{t(o.channel === "tables" ? "board.fix" : "mix.correctOutcome")}</button>}
        <button type="button" className="btn light" onClick={() => setPrint("slip")}><Icon name="printer" />{t("hist.slip")}</button>
        <button type="button" className="btn ink" onClick={() => setPrint("copy")}><Icon name="receipt" />{t("hist.print")}</button>
      </div>
      {print && <Print onDone={() => setPrint(undefined)}>{print === "slip" ? <Slip lang={lang} order={o} /> : <PrintedReceipt lang={lang} order={o} shop={shop} />}</Print>}
    </Modal>
  );
}

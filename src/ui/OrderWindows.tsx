"use client";
import { useState } from "react";
import { canReject, orderNo, PREP_TIMES, REASONS } from "@/core/orders";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { acceptOrderAction, fixOrderAction, orderNoteAction, rejectOrderAction } from "@/server/actions";
import type { OrderView } from "@/server/orders";
import { useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { say } from "./kit";
import { Modal } from "./Modal";
import { AtTable, OrderNote, OrderStatus, Print, PrintedReceipt, reasonOf, Receipt, Slip } from "./OrderParts";
import { orderDate, orderTitle } from "./order-text";

type Common = { lang: Lang; branch: string; order: OrderView; onClose: () => void };
const Ids = ({ branch, order }: Pick<Common, "branch" | "order">) => <><input type="hidden" name="branch" value={branch} /><input type="hidden" name="id" value={order.id} /></>;

/** One tap on the time accepts the order. */
export function AcceptWindow({ lang, branch, order: o, prep, onClose }: Common & { prep: number }) {
  const t = translator(lang), [run, busy] = useAction(lang), times = [...new Set([...PREP_TIMES, prep])].sort((a, b) => a - b);
  return (
    <Modal lang={lang} title={fill(t("board.acceptTitle"), { id: orderTitle(lang, o) })} sub={fill(t("board.usual"), { n: prep })} onClose={onClose}>
      <OrderNote lang={lang} order={o} />
      <p>{t("board.acceptText")}</p>
      <div className="time-choices">{times.map((n) => <button key={n} type="button" className={`btn ${n === prep ? "green" : "light"}`} disabled={busy} onClick={() => run(acceptOrderAction, { branch, id: o.id, minutes: String(n) }, onClose)}>{n} min</button>)}</div>
      <p className="sm muted">{t("board.timer")}</p>
    </Modal>
  );
}

export function RejectWindow({ lang, branch, order: o, off, onClose }: Common & { off: string[] }) {
  const t = translator(lang), dishes = [...new Map(o.items.filter((i) => i.dish).map((i) => [i.dish!, i])).values()], call = o.kind !== "order", reasons = call ? (["other"] as const) : dishes.length ? REASONS : REASONS.filter((r) => r !== "missing");
  return (
    <Modal lang={lang} title={fill(t("board.rejectTitle"), { id: orderTitle(lang, o) })} sub={t("board.rejectSub")} onClose={onClose}>
      <ActionForm lang={lang} action={rejectOrderAction} button="board.reject" look="danger" keep onDone={onClose} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <Ids branch={branch} order={o} />
        <div className="stack tight" hidden={call}>
          {reasons.map((r, n) => [
            <label key={r} className="radio-card"><input type="radio" name="reason" value={r} defaultChecked={n === 0} />{t(`reject.${r}`)}</label>,
            r === "missing" && (
              <fieldset key="box" className="missing-box">
                <legend className="label">{t("reject.which")}</legend>
                {dishes.map((i) => <label key={i.dish} className="check"><input type="checkbox" name="missing" value={i.dish!} defaultChecked={dishes.length === 1 || off.includes(i.dish!)} />{say(lang, i)}</label>)}
                <label className="check"><input type="checkbox" name="off" value="1" defaultChecked />{t("reject.switchOff")}</label>
              </fieldset>
            ),
          ])}
        </div>
        <div className="other-box"><Field label={t(call ? "order.reason" : "board.rejectOther")} name="reason_text" maxLength={120} required={false} /></div>
      </ActionForm>
    </Modal>
  );
}

export function FixWindow({ lang, branch, order: o, onClose }: Common) {
  const t = translator(lang);
  return (
    <Modal lang={lang} title={fill(t("board.fixTitle"), { id: orderNo(o.number) })} onClose={onClose}>
      <ActionForm lang={lang} action={fixOrderAction} button="shop.save" keep onDone={onClose} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <Ids branch={branch} order={o} />
        <Select label={t("board.fix")} name="result"><option value="progress">{t("board.fixProgress")}</option><option value="issue">{t("board.fixIssue")}</option></Select>
        <TextField label={t("board.fixReason")} name="reason_text" required minLength={3} maxLength={200} />
      </ActionForm>
    </Modal>
  );
}

/** Everything about one order: what, who, when, the internal notes, and printing. Without `branch` it is only for reading (Admin). */
export function OrderWindow({ lang, branch, order: o, shop, off = [], onClose }: Omit<Common, "branch"> & { branch?: string; shop: string; off?: string[] }) {
  const t = translator(lang), [print, setPrint] = useState<"slip" | "copy">(), [next, setNext] = useState<"fix" | "reject">(), notes = o.log.filter((l) => l.what === "note"), steps = o.log.filter((l) => l.what !== "note"), why = reasonOf(lang, o);
  if (branch && next === "fix") return <FixWindow lang={lang} branch={branch} order={o} onClose={onClose} />;
  if (branch && next === "reject") return <RejectWindow lang={lang} branch={branch} order={o} off={off} onClose={onClose} />;
  return (
    <Modal lang={lang} title={orderTitle(lang, o)} sub={`${orderDate(o.createdAt)} · ${o.source === "staff" ? t("order.byStaff") : t("order.byGuest")}`} onClose={onClose}>
      <div className="stack">
        <div className="row wrap"><AtTable lang={lang} order={o} wide /><OrderStatus lang={lang} order={o} />{o.name && <strong>{o.name}</strong>}</div>
        <OrderNote lang={lang} order={o} />
        {why && <p className="notice red">{t("order.reason")}: {why}</p>}
        {o.issue && <p className="notice amber">{t("board.fixIssue")}: {o.issue}</p>}
        <div className="receipt-shadow"><Receipt lang={lang} order={o} shop={shop} /></div>
        <div><p className="label">{t("hist.course")}</p>{steps.map((l) => <div key={l.id} className="receipt-line"><span>{l.what === "status" ? t(`col.${l.status}` as TextKey) : l.what === "fixed" ? `${t("board.fix")}: ${l.text}` : l.text}<small>{l.who || t(l.status === "completed" ? "order.clock" : "order.byGuest")}</small></span><span className="num">{orderDate(l.at)}</span></div>)}</div>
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
        {branch && canReject(o) && <button type="button" className="btn danger" onClick={() => setNext("reject")}>{t("board.reject")}</button>}
        {branch && o.status === "completed" && <button type="button" className="btn light" onClick={() => setNext("fix")}>{t("board.fix")}</button>}
        <button type="button" className="btn light" onClick={() => setPrint("slip")}><Icon name="printer" />{t("hist.slip")}</button>
        <button type="button" className="btn ink" onClick={() => setPrint("copy")}><Icon name="receipt" />{t("hist.print")}</button>
      </div>
      {print && <Print onDone={() => setPrint(undefined)}>{print === "slip" ? <Slip lang={lang} order={o} /> : <PrintedReceipt lang={lang} order={o} shop={shop} />}</Print>}
    </Modal>
  );
}

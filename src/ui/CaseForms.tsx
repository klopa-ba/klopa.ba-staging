"use client";
import { useState } from "react";
import { MOST, OUTSIDE, SUBJECTS, TOPICS } from "@/core/cases";
import { fill, translator, type Lang } from "@/i18n/texts";
import { complaintAction, sendCaseAction, sendShopCaseAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import { Select, TextField } from "./Field";
import { Modal } from "./Modal";

/** A problem with an order. It goes to the shop, except when the shop wanted the order outside Klopa. Each of the two can be sent once. */
export function ComplaintButton({ lang, order, number, shop, sent }: { lang: Lang; order: string; number: string; shop: string; sent: { shop: boolean; klopa: boolean } }) {
  const t = translator(lang), subjects = [...(sent.shop ? [] : SUBJECTS), ...(sent.klopa ? [] : [OUTSIDE] as const)], [open, setOpen] = useState(false), [subject, setSubject] = useState<string>(subjects[0]), close = () => setOpen(false);
  if (!subjects.length) return null;
  const klopa = sent.shop || subject === OUTSIDE, label = t(sent.shop ? "complaint.openKlopa" : "complaint.open");
  return (
    <>
      <button type="button" className="btn light" onClick={() => { setSubject(subjects[0]); setOpen(true); }}>{label}</button>
      {open && <Modal lang={lang} title={label} sub={number} onClose={close}>
        <ActionForm lang={lang} action={complaintAction} button="complaint.send" said="complaint.sent" onDone={close} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
          <input type="hidden" name="id" value={order} />
          <Select label={t("complaint.subject")} name="subject" value={subject} onChange={(e) => setSubject(e.target.value)}>{subjects.map((s) => <option key={s} value={s}>{t(`complaint.${s}`)}</option>)}</Select>
          <p className={`notice ${klopa ? "" : "green"}`} role="status">{klopa ? t("complaint.toKlopa") : fill(t("complaint.toShop"), { n: shop })}</p>
          <TextField label={t("complaint.text")} name="problem" maxLength={MOST.complaint} />
        </ActionForm>
      </Modal>}
    </>
  );
}

/** A report to Klopa: from a customer, or from a shop when `branch` is given. */
export function CaseForm({ lang, branch, owner }: { lang: Lang; branch?: string; /** Only the owner may ask about the invoice. */ owner?: boolean }) {
  const t = translator(lang), topics = branch ? TOPICS.shop.filter((x) => owner || x !== "billing") : TOPICS.customer;
  return (
    <ActionForm lang={lang} action={branch ? sendShopCaseAction : sendCaseAction} button="complaint.send" said="case.sent">
      {branch && <input type="hidden" name="branch" value={branch} />}
      <Select label={t("complaint.subject")} name="topic">{topics.map((x) => <option key={x} value={x}>{t(`case.topic.${x}`)}</option>)}</Select>
      <TextField label={t("complaint.text")} name="problem" maxLength={MOST.report} rows={5} hint={t("case.textHint")} />
    </ActionForm>
  );
}

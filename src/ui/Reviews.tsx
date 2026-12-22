"use client";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { COMPLAINT_STATUS, LONGEST, STARS, SUBJECTS } from "@/core/reviews";
import { translator, type Lang } from "@/i18n/texts";
import { answerComplaintAction, complaintAction, countVisitAction, feedbackAction, googleSetupAction, replyAction, reviewAction } from "@/server/actions";
import type { Complaint, ShopReview } from "@/server/reviews";
import { ActionForm } from "./ActionForm";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { StarRow } from "./kit";
import { Modal } from "./Modal";

/* The forms for reviews, complaints and the Google page. */

const Back = ({ lang, onClose }: { lang: Lang; onClose: () => void }) => <button type="button" className="btn light" onClick={onClose}>{translator(lang)("app.back")}</button>;

/** Five stars, the best one first in the code, because the style colours everything after the chosen one. */
function StarInput({ lang }: { lang: Lang }) {
  const id = useId();
  return <fieldset className="field"><legend className="label">{translator(lang)("review.stars")}</legend><div className="star-input">{STARS.map((n) => <Fragment key={n}><input type="radio" id={`${id}${n}`} name="stars" value={n} aria-label={`${n}/5`} /><label htmlFor={`${id}${n}`} title={`${n}/5`} aria-hidden="true">★</label></Fragment>)}</div></fieldset>;
}

export function ReviewButton({ lang, order, shop, look = "" }: { lang: Lang; order: string; shop: string; look?: string }) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false);
  return (
    <>
      <button type="button" className={`btn ${look}`} onClick={() => setOpen(true)}><Icon name="star" />{t("review.write")}</button>
      {open && <Modal lang={lang} title={t("review.title")} sub={shop} onClose={close}>
        <ActionForm lang={lang} action={reviewAction} button="review.send" said="review.thanks" onDone={close} beside={<Back lang={lang} onClose={close} />}>
          <input type="hidden" name="id" value={order} />
          <StarInput lang={lang} />
          <TextField label={t("review.text")} name="comment" maxLength={LONGEST.review} placeholder={t("review.ph")} />
        </ActionForm>
      </Modal>}
    </>
  );
}

export function ComplaintButton({ lang, order, number }: { lang: Lang; order: string; number: string }) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false);
  return (
    <>
      <button type="button" className="btn light" onClick={() => setOpen(true)}>{t("complaint.open")}</button>
      {open && <Modal lang={lang} title={t("complaint.open")} sub={number} onClose={close}>
        <ActionForm lang={lang} action={complaintAction} button="complaint.send" said="complaint.sent" onDone={close} beside={<Back lang={lang} onClose={close} />}>
          <input type="hidden" name="id" value={order} />
          <Select label={t("complaint.subject")} name="subject">{SUBJECTS.map((s) => <option key={s} value={s}>{t(`complaint.${s}`)}</option>)}</Select>
          <TextField label={t("complaint.text")} name="problem" maxLength={LONGEST.complaint} />
        </ActionForm>
      </Modal>}
    </>
  );
}

export function ReplyButton({ lang, branch, review: r }: { lang: Lang; branch: string; review: ShopReview }) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false);
  return (
    <>
      <button type="button" className="btn light small" aria-label={`${t("review.reply")}: ${r.name}`} onClick={() => setOpen(true)}>{t("review.reply")}</button>
      {open && <Modal lang={lang} title={t("review.reply")} sub={r.name} onClose={close}>
        <div className="reply"><StarRow n={r.stars} />{r.text && <p>{r.text}</p>}</div>
        <ActionForm lang={lang} action={replyAction} button="review.replySend" said="review.replied" onDone={close} beside={<Back lang={lang} onClose={close} />}>
          <input type="hidden" name="branch" value={branch} /><input type="hidden" name="id" value={r.id} />
          <TextField label={t("review.yourReply")} name="reply" maxLength={LONGEST.reply} hint={t("review.replyHint")} />
        </ActionForm>
      </Modal>}
    </>
  );
}

export function ComplaintDetails({ lang, complaint: c, number }: { lang: Lang; complaint: Complaint; number: string }) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false);
  return (
    <>
      <button type="button" className="btn light small" aria-label={`${t("orders.details")}: ${number}`} onClick={() => setOpen(true)}>{t("orders.details")}</button>
      {open && <Modal lang={lang} title={t(`complaint.${c.subject}`)} sub={number} onClose={close}>
        <p className="reply">{c.text}</p>
        <dl className="detail-list"><dt>{t("order.guest")}</dt><dd>{[c.name, c.phone].filter(Boolean).join(", ")}</dd><dt>{t("order.shop")}</dt><dd>{c.shop}, {c.shopPhone}</dd></dl>
        <ActionForm lang={lang} action={answerComplaintAction} button="shop.save" onDone={close} beside={<Back lang={lang} onClose={close} />}>
          <input type="hidden" name="id" value={c.id} />
          <Select label={t("admin.filter")} name="status" defaultValue={c.status}>{COMPLAINT_STATUS.map((s) => <option key={s} value={s}>{t(`complaint.status.${s}`)}</option>)}</Select>
          <TextField label={t("complaint.resolution")} name="resolution" defaultValue={c.resolution} maxLength={LONGEST.complaint} hint={t("complaint.resolutionHint")} />
        </ActionForm>
      </Modal>}
    </>
  );
}

export function GoogleForm({ lang, branch, link, remind }: { lang: Lang; branch: string; link: string; remind: boolean }) {
  const t = translator(lang);
  return (
    <section className="panel stack">
      <h2>{t("rate.setup")}</h2>
      <ActionForm lang={lang} action={googleSetupAction} button="shop.save" keep>
        <input type="hidden" name="branch" value={branch} />
        <Field label={t("rate.url")} name="link" type="url" defaultValue={link} required={false} maxLength={500} placeholder="https://g.page/r/…/review" hint={t("rate.urlHint")} />
        <label className="check"><input type="checkbox" name="remind" defaultChecked={remind} />{t("rate.remind")}</label>
        <p className="sm muted">{t("rate.remindHint")}</p>
      </ActionForm>
    </section>
  );
}

const count = (slug: string, what: "rate" | "google") => { const data = new FormData(); data.set("slug", slug); data.set("what", what); void countVisitAction(data); };

/** Opens Google in a new tab and counts it. */
export const GoogleButton = ({ lang, slug, link }: { lang: Lang; slug: string; link: string }) => <a className="btn" href={link} target="_blank" rel="noopener noreferrer" onClick={() => count(slug, "google")}><Icon name="star" />{translator(lang)("rate.go")}</a>;

/** The private message. The page counts one visit when it opens. */
export function FeedbackForm({ lang, slug, name }: { lang: Lang; slug: string; name: string }) {
  const t = translator(lang), counted = useRef(false), [sent, setSent] = useState(false);
  useEffect(() => { if (!counted.current) { counted.current = true; count(slug, "rate"); } }, [slug]);
  if (sent) return <p className="notice green" role="status">{t("rate.sent")}</p>;
  return (
    <section className="panel stack">
      <div><h2>{t("rate.owner")}</h2><p className="muted">{t("rate.ownerText")}</p></div>
      <ActionForm lang={lang} action={feedbackAction} button="rate.send" look="light" said="rate.sent" onDone={() => setSent(true)}>
        <input type="hidden" name="slug" value={slug} />
        <TextField label={t("rate.message")} name="message" maxLength={LONGEST.message} />
        <div className="field-row"><Field label={t("rate.name")} name="sender" defaultValue={name} required={false} maxLength={60} /><Field label={t("rate.phone")} name="phone" type="tel" required={false} maxLength={20} /></div>
        <div className="trap" aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      </ActionForm>
    </section>
  );
}

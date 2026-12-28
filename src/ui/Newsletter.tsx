"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { continueNewsletterAction, deleteNewsletterAction, saveNewsletterAction, startNewsletterAction, stopNewsAction, testNewsletterAction } from "@/server/actions";
import type { Letter, Newsletters } from "@/server/newsletter";
import { ActionButton, Confirm, useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { newId } from "./cart";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { Pill } from "./kit";
import { Modal } from "./Modal";
import { orderDate } from "./order-text";
import { toast } from "./toast";

type Shops = Newsletters["shops"];

/** Writes a new one, or changes a draft. */
export function LetterButton({ lang, shops, letter }: { lang: Lang; shops: Shops; letter?: Letter }) {
  const t = translator(lang), router = useRouter(), [id, setId] = useState<string>(), title = t(letter ? "nl.edit" : "nl.new"), close = () => setId(undefined);
  return (
    <>
      <button type="button" className={letter ? "btn light small" : "btn"} onClick={() => setId(letter?.id ?? newId())}><Icon name={letter ? "edit" : "plus"} />{title}</button>
      {id && (
        <Modal lang={lang} title={title} sub={t("nl.editSub")} wide onClose={close}>
          <ActionForm lang={lang} action={saveNewsletterAction} button="nl.save" said="nl.saved" keep onDone={() => { close(); router.refresh(); }} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            <input type="hidden" name="id" value={id} />
            <Field label={t("nl.title")} name="nlTitle" defaultValue={letter?.title} maxLength={80} autoComplete="off" />
            <TextField label={t("nl.text")} hint={t("nl.textHint")} name="nlText" defaultValue={letter?.text} maxLength={3000} rows={8} />
            <Select label={t("nl.button")} name="nlShop" defaultValue={letter?.shop ?? ""}><option value="">{t("nl.home")}</option>{shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
            <details open={Boolean(letter?.titleEn)}><summary>{t("nl.english")}</summary><div className="stack" style={{ marginTop: 12 }}>
              <Field label={t("nl.titleEn")} name="nlTitleEn" defaultValue={letter?.titleEn} maxLength={80} required={false} autoComplete="off" />
              <TextField label={t("nl.textEn")} name="nlTextEn" defaultValue={letter?.textEn} maxLength={3000} rows={8} />
            </div></details>
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

export function LetterItem({ lang, letter: x, shops, people, ready, on }: { lang: Lang; letter: Letter; shops: Shops; people: string; /** Somebody can get it now. */ ready: boolean; on: boolean }) {
  const t = translator(lang), router = useRouter(), [asking, setAsking] = useState(false), [left, setLeft] = useState<number>(), [busy, start] = useTransition(), form = () => { const data = new FormData(); data.set("id", x.id); return data; };
  /** Step by step until everybody has it. When the page is closed, the rest waits for "Continue". */
  const send = (first: boolean) => start(async () => {
    if (first) {
      const { error } = await startNewsletterAction({}, form());
      setAsking(false);
      if (error) return toast(t(error), true);
    }
    for (;;) {
      const { error, step } = await continueNewsletterAction({}, form());
      if (error || !step) { toast(t(error ?? "nl.notSent"), true); break; }
      setLeft(step.left);
      if (step.stopped) { toast(t(step.stopped === "tomorrow" ? "nl.tomorrow" : "nl.notSent"), true); break; }
      if (!step.left) { toast(t("nl.done")); break; }
    }
    setLeft(undefined);
    router.refresh();
  });
  return (
    <div className="list-line wrap">
      <div className="grow" style={{ minWidth: 220 }}>
        <strong>{x.title}</strong> <Pill tone={!x.started ? "" : x.waits ? "amber" : "green"}>{t(!x.started ? "nl.draft" : x.waits ? "nl.half" : "nl.finished")}</Pill>{x.titleEn && <> <Pill>BS + EN</Pill></>}
        <br /><small>{orderDate(x.at)}{x.started && `, ${fill(t("nl.gotN"), { n: plural(lang, x.got, "customers") })}`}{x.waits > 0 && `, ${fill(t("nl.waitsN"), { n: x.waits })}`}</small>
        <br /><small className="wrap-text">{x.text.length > 160 ? `${x.text.slice(0, 160)}…` : x.text}</small>
      </div>
      <div className="row wrap">
        {!x.started ? <>
          <LetterButton lang={lang} shops={shops} letter={x} />
          {on && <ActionButton lang={lang} action={testNewsletterAction} fields={{ id: x.id }} label="nl.tryIt" about={x.title} look="light small" said="nl.tried" />}
          <button type="button" className="btn small" disabled={busy || !ready} onClick={() => setAsking(true)}><Icon name="send" />{t("nl.send")}</button>
          <ActionButton lang={lang} action={deleteNewsletterAction} fields={{ id: x.id }} label="nl.delete" about={x.title} icon="trash" small ask={{ title: t("nl.deleteAsk"), text: x.title }} said="done.deleted" />
        </> : x.waits > 0 && <button type="button" className="btn small" disabled={busy || !on} onClick={() => send(false)}><Icon name="send" />{busy ? fill(t("nl.sending"), { n: left ?? x.waits }) : t("nl.continue")}</button>}
      </div>
      {asking && <Confirm lang={lang} title={fill(t("nl.ask"), { n: people })} text={t("nl.askText")} yes={t("nl.send")} look="" busy={busy} onYes={() => send(true)} onClose={() => setAsking(false)} />}
    </div>
  );
}

/** The page behind the link in the email. */
export function StopNews({ lang, link }: { lang: Lang; link: string }) {
  const t = translator(lang), [run, busy] = useAction(lang), [done, setDone] = useState(false);
  if (done) return <p role="status">{t("nl.isOff")}</p>;
  return <><p>{t("nl.stopAsk")}</p><div><button type="button" className="btn" disabled={busy} onClick={() => run(stopNewsAction, { key: link }, () => setDone(true))}>{t("nl.stop")}</button></div></>;
}

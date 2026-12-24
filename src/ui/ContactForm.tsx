"use client";
import { useState } from "react";
import { CONTACT_KINDS, OTHER } from "@/core/contacts";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { addContactAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import { Field, Select, TextField } from "./Field";

type Props = { lang: Lang; branch: string; people: { id: string; name: string; role: string }[] };

/** Writes down that somebody from a shop contacted Klopa. After saving it is empty again. */
export function ContactForm(props: Props) {
  const [n, setN] = useState(0);
  return <Inside key={n} {...props} onDone={() => setN(n + 1)} />;
}

function Inside({ lang, branch, people, onDone }: Props & { onDone: () => void }) {
  const t = translator(lang), [who, setWho] = useState(""), [done, setDone] = useState(false);
  return (
    <ActionForm lang={lang} action={addContactAction} button="contact.save" onDone={onDone}>
      <input type="hidden" name="branch" value={branch} />
      <Select label={t("contact.who")} name="who" value={who} onChange={(e) => setWho(e.target.value)}>
        <option value="">{t("contact.choose")}</option>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name}, {t(`role.${p.role}` as TextKey)}</option>)}
        <option value={OTHER}>{t("contact.other")}</option>
      </Select>
      {who === OTHER && <Field label={t("contact.name")} name="name" maxLength={60} required={false} hint={t("contact.nameHint")} />}
      <Select label={t("contact.kinds")} name="kind">{CONTACT_KINDS.map((k) => <option key={k} value={k}>{t(`contact.kind.${k}`)}</option>)}</Select>
      <div>
        <div className="contact-when"><Field label={t("contact.day")} name="day" type="date" required={false} /><Field label={t("contact.time")} name="contactTime" type="time" required={false} /></div>
        <small className="muted">{t("contact.nowHint")}</small>
      </div>
      <TextField label={t("contact.text")} name="text" maxLength={1000} />
      <div className="checks" role="radiogroup" aria-label={t("contact.state")}>
        <label className="check"><input type="radio" name="state" value="open" checked={!done} onChange={() => setDone(false)} />{t("contact.stays")}</label>
        <label className="check"><input type="radio" name="state" value="done" checked={done} onChange={() => setDone(true)} />{t("contact.solved")}</label>
      </div>
      {done ? <TextField label={t("contact.outcome")} name="contactOutcome" maxLength={300} /> : (
        <>
          <Field label={t("contact.nextOptional")} name="contactNext" maxLength={300} required={false} />
          <label className="check"><input type="checkbox" name="taken" defaultChecked />{t("contact.takeNow")}</label>
        </>
      )}
    </ActionForm>
  );
}

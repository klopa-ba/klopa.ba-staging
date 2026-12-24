"use client";
import { useState } from "react";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { ActionForm, type Action } from "./ActionForm";
import { TextField } from "./Field";
import { Modal } from "./Modal";

type Props = { lang: Lang; action: Action; fields: Record<string, string>; about: string; label: TextKey; title: TextKey; /** Label, name and hint of the text. */ field: TextKey; name: string; hint: TextKey; most?: number;
  /** Look of the button on the page, and of the one in the window. */ look: string; sure?: string };

/** A button that opens a window with one text to write. */
export function AskText({ lang, action, fields, about, label, title, field, name, hint, most = 300, look, sure = "" }: Props) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false);
  return (
    <>
      <button type="button" className={`btn ${look}`} aria-label={`${t(label)}: ${about}`} onClick={() => setOpen(true)}>{t(label)}</button>
      {open && (
        <Modal lang={lang} title={t(title)} sub={about} onClose={close}>
          <ActionForm lang={lang} action={action} button={label} look={sure} onDone={close} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            {Object.entries(fields).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
            <TextField label={t(field)} name={name} maxLength={most} hint={t(hint)} />
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

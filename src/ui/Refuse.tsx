"use client";
import { useState } from "react";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { ActionForm, type Action } from "./ActionForm";
import { TextField } from "./Field";
import { Modal } from "./Modal";

type Props = { lang: Lang; action: Action; fields: Record<string, string>; /** What is refused. */ about: string; /** Who will read the reason. */ hint: TextKey; label?: TextKey; title?: TextKey; look?: string; most?: number };

/** A button that refuses something. It opens a window that asks for the reason. */
export function Refuse({ lang, action, fields, about, hint, label = "board.reject", title = "mk.reject", look = "danger small", most = 300 }: Props) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false);
  return (
    <>
      <button type="button" className={`btn ${look}`} aria-label={`${t(label)}: ${about}`} onClick={() => setOpen(true)}>{t(label)}</button>
      {open && (
        <Modal lang={lang} title={t(title)} sub={about} onClose={close}>
          <ActionForm lang={lang} action={action} button={label} look="danger" onDone={close} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
            <TextField label={t("req.reason")} name="reason_text" maxLength={most} hint={t(hint)} />
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

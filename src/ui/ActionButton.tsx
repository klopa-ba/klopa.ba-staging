"use client";
import { useState, useTransition } from "react";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import type { Action } from "./ActionForm";
import { Icon, type IconName } from "./Icon";
import { Modal } from "./Modal";
import { toast } from "./toast";

/** Runs an action of the server without a form. Mistakes are shown at the bottom of the page. */
export function useAction(lang: Lang) {
  const [busy, start] = useTransition();
  const run = (action: Action, fields: Record<string, string>, onDone?: () => void) => start(async () => {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    const result = await action({}, data);
    if (result.error) toast(translator(lang)(result.error), true);
    else if (result.go) location.assign(result.go);
    else onDone?.();
  });
  return [run, busy] as const;
}

type ConfirmProps = { lang: Lang; title: string; text: string; yes: string; look?: string; busy?: boolean; onYes: () => void; onClose: () => void };

/** A question before something that cannot be undone. */
export function Confirm({ lang, title, text, yes, look = "danger", busy, onYes, onClose }: ConfirmProps) {
  return (
    <Modal lang={lang} title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="modal-foot">
        <button type="button" className="btn light" onClick={onClose}>{translator(lang)("app.back")}</button>
        <button type="button" className={`btn ${look}`} disabled={busy} onClick={onYes}>{yes}</button>
      </div>
    </Modal>
  );
}

type Props = { lang: Lang; action: Action; fields?: Record<string, string>; label: TextKey;
  /** What the button is about, for people who hear the page. */
  about?: string;
  look?: string; icon?: IconName; fill?: boolean;
  /** Only the icon, with the text as its description. */
  small?: boolean; ask?: { title: string; text: string; look?: string }; said?: TextKey };

/** One button that changes something. With `ask` it opens a question first. */
export function ActionButton({ lang, action, fields = {}, label, about, look = "", icon, fill: solid, small, ask, said }: Props) {
  const t = translator(lang), [run, busy] = useAction(lang), [asking, setAsking] = useState(false), name = about ? `${t(label)}: ${about}` : t(label);
  const go = () => run(action, fields, () => { setAsking(false); if (said) toast(fill(t(said), { n: about ?? "" })); });
  return (
    <>
      <button type="button" className={small ? `icon-btn ${look}` : `btn ${look}`} disabled={busy} aria-label={small || about ? name : undefined} title={small ? name : undefined} onClick={() => (ask ? setAsking(true) : go())}>
        {icon && <Icon name={icon} fill={solid} />}{!small && t(label)}
      </button>
      {ask && asking && <Confirm lang={lang} title={ask.title} text={ask.text} yes={t(label)} look={ask.look ?? "danger"} busy={busy} onYes={go} onClose={() => setAsking(false)} />}
    </>
  );
}

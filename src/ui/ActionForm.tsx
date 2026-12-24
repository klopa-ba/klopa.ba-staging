"use client";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import type { ActionResult } from "@/core/accounts";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { toast } from "./toast";

export type Action = (before: ActionResult, data: FormData) => Promise<ActionResult>;
type Props = { lang: Lang; action: Action; button: TextKey; look?: string; children?: ReactNode; className?: string;
  /** Keep what is written after saving. For forms that show saved values. */
  keep?: boolean;
  /** Changes the data before it is sent, for example makes a photo smaller. An error key stops the sending. */
  prepare?: (data: FormData) => Promise<TextKey | void>;
  /** What to say after success. */
  said?: TextKey;
  /** After success, for example to close a window. */
  onDone?: () => void;
  /** Shown beside the button at the end of a window. */
  beside?: ReactNode };

/** A form that shows the answer of the server. After a mistake everything typed stays; after success the form is empty again. */
export function ActionForm({ lang, action, button, look = "", children, className = "form", keep, prepare, said = "done.saved", onDone, beside }: Props) {
  const t = translator(lang), form = useRef<HTMLFormElement>(null), done = useRef(onDone);
  const [result, send, busy] = useActionState(async (before: ActionResult, data: FormData): Promise<ActionResult> => {
    const wrong = await prepare?.(data);
    return wrong ? { error: wrong } : action(before, data);
  }, {});
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    if (result.done) {
      if (!keep) form.current?.reset();
      toast(result.told ? fill(translator(lang)("alert.sent"), { n: plural(lang, result.told, "customers") }) : fill(translator(lang)(said), { n: result.n ?? "" }));
      done.current?.();
    }
    if (result.go) location.assign(result.go); // a full load, so nothing of the person before stays on a shared tablet
  }, [result, keep, lang, said]);
  const submit = <button type="submit" className={`btn ${look}`} disabled={busy || Boolean(result.go)}>{t(button)}</button>;
  return (
    <form ref={form} method="post" className={className} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => send(data));
    }}>
      {children}
      {result.error && !busy && <p className="form-error" role="alert">{fill(t(result.error), { n: result.n ?? "" })}</p>}
      {beside ? <div className="modal-foot">{beside}{submit}</div> : <div>{submit}</div>}
    </form>
  );
}

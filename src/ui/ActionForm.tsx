"use client";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import type { ActionResult } from "@/core/accounts";
import { translator, type Lang, type TextKey } from "@/i18n/texts";

type Props = { lang: Lang; action: (before: ActionResult, data: FormData) => Promise<ActionResult>; button: TextKey; quiet?: boolean; children?: ReactNode;
  /** Keep what is written after saving. For forms that show saved values. */
  keep?: boolean;
  /** No "Saved" for small buttons, where the change itself is visible. */
  silent?: boolean;
  /** A question before something that cannot be undone. */
  ask?: string };

/** A form that shows the answer of the server. After a mistake everything typed stays; after success the form is empty again. */
export function ActionForm({ lang, action, button, quiet, children, keep, silent, ask }: Props) {
  const t = translator(lang), form = useRef<HTMLFormElement>(null);
  const [result, send, busy] = useActionState(action, {});
  useEffect(() => {
    if (result.done && !keep) form.current?.reset();
    if (result.go) location.assign(result.go); // a full load, so nothing of the person before stays on a shared tablet
  }, [result, keep]);
  return (
    <form ref={form} className="form" action={send} onSubmit={(e) => {
      e.preventDefault();
      if (ask && !confirm(ask)) return;
      const data = new FormData(e.currentTarget);
      startTransition(() => send(data));
    }}>
      {children}
      {result.error && <p className="message error" role="alert">{t(result.error)}</p>}
      {result.done && !silent && <p className="message" role="status">{t("done.saved")}</p>}
      <button className={quiet ? "button quiet" : "button"} disabled={busy || Boolean(result.go)}>{t(button)}</button>
    </form>
  );
}

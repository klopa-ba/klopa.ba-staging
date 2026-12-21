"use client";
import { useOptimistic, useTransition } from "react";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import type { Action } from "./ActionForm";
import { toast } from "./toast";

type Props = { lang: Lang; action: Action; fields: Record<string, string>; on: boolean; name: string; yes: TextKey; no: TextKey; /** What to say after switching on and off. */ said?: [TextKey, TextKey] };

/** A switch that saves at once. The action gets the fields and "on". */
export function Toggle({ lang, action, fields, on: saved, name, yes, no, said }: Props) {
  const t = translator(lang), [on, setOn] = useOptimistic(saved), [busy, start] = useTransition();
  const change = () => start(async () => {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    data.set("on", String(!on));
    setOn(!on);
    const { error } = await action({}, data);
    toast(t(error ?? (said ? said[on ? 1 : 0] : "done.saved")), Boolean(error));
  });
  return <label className="toggle"><input type="checkbox" role="switch" checked={on} disabled={busy} onChange={change} aria-label={name} /><i /><span>{t(on ? yes : no)}</span></label>;
}

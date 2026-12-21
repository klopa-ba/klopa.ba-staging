"use client";
import { useActionState, useEffect } from "react";
import { translator, type Lang } from "@/i18n/texts";
import { confirmCodeAction, startProtectionAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";

/** First the password, then the picture for the app, then the first code. */
export function ProtectForm({ lang }: { lang: Lang }) {
  const t = translator(lang);
  const [start, send, busy] = useActionState(startProtectionAction, {});
  useEffect(() => { if (start.go) location.assign(start.go); }, [start]);
  if (!start.picture)
    return (
      <form action={send} className="form">
        <p>{t("protect.text")}</p>
        <Field label={t("sign.password")} name="password" type="password" autoComplete="current-password" />
        {start.error && <p className="message error" role="alert">{t(start.error)}</p>}
        <button className="button" disabled={busy}>{t("protect.start")}</button>
      </form>
    );
  return (
    <>
      <p>{t("protect.scan")}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- made for this person only, never stored */}
      <img src={start.picture} alt="QR" width={220} height={220} />
      <p>{t("protect.key")} <span className="key">{start.key}</span></p>
      <p>{t("protect.backup")}</p>
      <ul className="codes">{start.backupCodes?.map((c) => <li key={c}>{c}</li>)}</ul>
      <p>{t("protect.enter")}</p>
      <ActionForm lang={lang} action={confirmCodeAction} button="code.confirm">
        <Field label={t("code.code")} name="code" inputMode="numeric" autoComplete="one-time-code" />
      </ActionForm>
    </>
  );
}

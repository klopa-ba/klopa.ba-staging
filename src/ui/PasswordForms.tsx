"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fill, translator, type Lang } from "@/i18n/texts";
import { askPasswordEmailAction, confirmPasswordEmailAction, forgotPasswordAction, removePasswordEmailAction, resetPasswordAction, saveMyPasswordAction } from "@/server/actions";
import { useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";

type Props = { lang: Lang };
const CODE = { name: "code", inputMode: "numeric", maxLength: 7, autoComplete: "one-time-code" } as const;

/** Sign-in page of a shop: username, then the code from the email and a new password. */
export function ForgotPassword({ lang }: Props) {
  const t = translator(lang), [name, setName] = useState(""), [step, setStep] = useState<"name" | "code" | "done">("name");
  return (
    <section className="panel stack login-box">
      <h2>{t("password.forgot")}</h2>
      {step === "name" ? <>
        <p>{t("password.forgotText")}</p>
        <ActionForm key="name" lang={lang} button="password.sendCode" said="password.sent" keep action={async (before, data) => {
          const result = await forgotPasswordAction(before, data);
          if (result.done) { setName(String(data.get("username")).trim().toLowerCase()); setStep("code"); }
          return result;
        }}><Field label={t("sign.username")} name="username" defaultValue={name} maxLength={60} autoComplete="username" autoCapitalize="none" spellCheck={false} /></ActionForm>
        <p className="sm muted">{t("password.noEmail")}</p>
      </> : step === "code" ? <>
        <p>{fill(t("password.maybeSent"), { n: name })}</p>
        <ActionForm key="code" lang={lang} button="password.save" said="password.changed" keep action={async (before, data) => {
          const result = await resetPasswordAction(before, data);
          if (result.done) setStep("done");
          return result;
        }}>
          <input type="hidden" name="username" value={name} />
          <Field label={t("login.code")} {...CODE} />
          <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} maxLength={128} autoComplete="new-password" />
        </ActionForm>
        <p className="sm muted">{t("password.noEmail")}</p>
        <div><button type="button" className="link" onClick={() => setStep("name")}>{t("password.again")}</button></div>
      </> : <p className="notice" role="status">{t("password.doneText")}</p>}
      <div><Link className={step === "done" ? "btn" : "link"} href="/sign-in">{t("password.toSignIn")}</Link></div>
    </section>
  );
}

/** The own page of owners and staff: where the code for a forgotten password goes. */
export function PasswordEmail({ lang, email }: Props & { email: string | null }) {
  const t = translator(lang), router = useRouter(), [run, busy] = useAction(lang), [asked, setAsked] = useState("");
  return (
    <section className="panel stack login-box" style={{ marginTop: 16 }}>
      <div><h2>{t("password.emailTitle")}</h2><p className="sm muted">{t("password.emailText")}</p></div>
      <p className={email ? "notice" : "notice amber"}>{email ? fill(t("password.emailIs"), { n: email }) : t("password.emailNone")}</p>
      {asked ? <>
        <p>{fill(t("password.emailSent"), { n: asked })}</p>
        <ActionForm key="code" lang={lang} button="password.confirm" keep said="password.emailOk" action={async (before, data) => {
          const result = await confirmPasswordEmailAction(before, data);
          if (result.done) { setAsked(""); router.refresh(); }
          return result;
        }}><Field label={t("login.code")} {...CODE} /></ActionForm>
        <div><button type="button" className="link" onClick={() => setAsked("")}>{t("login.otherEmail")}</button></div>
      </> : <>
        <ActionForm key="email" lang={lang} button={email ? "password.changeEmail" : "password.addEmail"} said="password.sent" action={async (before, data) => {
          const result = await askPasswordEmailAction(before, data);
          if (result.done) setAsked(String(data.get("email")).trim().toLowerCase());
          return result;
        }}>
          <Field label={t("login.email")} name="email" type="email" maxLength={120} autoComplete="email" />
          <Field label={t("password.current")} name="own" type="password" maxLength={128} autoComplete="current-password" />
        </ActionForm>
        {email && <div><button type="button" className="link" disabled={busy} onClick={() => run(removePasswordEmailAction, {}, () => router.refresh())}>{t("password.removeEmail")}</button></div>}
      </>}
    </section>
  );
}

/** Profile of a customer: the first password, or another one. */
export function MyPassword({ lang, has }: Props & { has: boolean }) {
  const t = translator(lang), router = useRouter();
  return (
    <section className="panel stack">
      <div><h2>{t("password.title")}</h2><p className="sm muted">{t(has ? "password.mineOn" : "password.mineOff")}</p></div>
      <ActionForm key={String(has)} lang={lang} action={saveMyPasswordAction} button={has ? "password.save" : "password.set"} said="password.changed" onDone={() => router.refresh()}>
        <div className="field-row">
          {has && <Field label={t("password.current")} name="current" type="password" maxLength={128} autoComplete="current-password" />}
          <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} maxLength={128} autoComplete="new-password" />
        </div>
      </ActionForm>
    </section>
  );
}

"use client";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ActionResult } from "@/core/accounts";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { askCodeAction, checkCodeAction, firstDetailsAction, forgotMyPasswordAction, passwordSignInAction, resetMyPasswordAction, startGoogleAction } from "@/server/actions";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { toast } from "./toast";

/** Somebody who signed in, but did not fill in the name and phone yet. From Google we already know the name. */
export type Half = { email: string; name: string };
type Box = { lang: Lang; half?: Half };
type Step = { at: "email" } | { at: "code"; email: string; code?: string } | { at: "password" | "forgot"; email: string } | { at: "last"; email: string; name?: string };

/** Is "Continue with Google" switched on? SiteFrame says it for the whole page. */
const GoogleIsOn = createContext(false);
export const GoogleSwitch = ({ on, children }: { on: boolean; children: ReactNode }) => <GoogleIsOn value={on}>{children}</GoogleIsOn>;

/** Opens the sign-in page of Google. Afterwards the person is back on this page (AfterGoogle). */
function GoogleButton({ lang }: { lang: Lang }) {
  const t = translator(lang), [busy, start] = useTransition(), [wrong, setWrong] = useState<TextKey>();
  const go = () => start(async () => {
    const data = new FormData();
    data.set("back", location.pathname + location.search);
    const { url, error } = await startGoogleAction({}, data);
    if (url) location.assign(url);
    else setWrong(error ?? "login.googleFailed");
  });
  return <><button type="button" className="btn light block" disabled={busy} onClick={go}><b className="g-mark" aria-hidden="true">G</b>{t("login.google")}</button>{wrong && <p className="form-error" role="alert">{t(wrong)}</p>}<p className="or"><span>{t("login.or")}</span></p></>;
}

/** One form of the sign-in. Everything typed stays after a mistake. Each step has its own key, so nothing typed moves into the next one. */
function Form({ lang, button, block, beside, onSend, children }: { lang: Lang; button: TextKey; block?: boolean; beside?: ReactNode; onSend: (data: FormData) => Promise<ActionResult>; children: ReactNode }) {
  const t = translator(lang), [busy, start] = useTransition(), [wrong, setWrong] = useState<TextKey>();
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation(); // the window may be opened from inside another form
    const data = new FormData(e.currentTarget);
    start(async () => { setWrong(undefined); setWrong((await onSend(data)).error); });
  };
  const submit = <button type="submit" className={`btn ${block ? "block" : ""}`} disabled={busy}>{t(button)}</button>;
  return <form method="post" className="stack" noValidate onSubmit={send}>{children}{wrong && <p className="form-error" role="alert">{t(wrong)}</p>}{block ? submit : <div className="modal-foot">{beside}{submit}</div>}</form>;
}

/** Sends the code for a new password to the email of the account. */
function Forgot({ lang, email, onSent }: { lang: Lang; email: string; onSent: () => void }) {
  const t = translator(lang), [busy, start] = useTransition(), [wrong, setWrong] = useState<TextKey>();
  const send = () => start(async () => {
    const data = new FormData();
    data.set("email", email);
    const { error } = await forgotMyPasswordAction({}, data);
    if (error) setWrong(error); else onSent();
  });
  return <div className="stack tight"><div><button type="button" className="link" disabled={busy} onClick={send}>{t("password.forgotAsk")}</button></div>{wrong && <p className="form-error" role="alert">{t(wrong)}</p>}</div>;
}

/** Email, then the code or the password, and the first time also the name and phone. The first step is a part of the page or a window. */
function useSteps({ lang, half, now }: Box & { /** Opens the last step at once. */ now?: boolean }, onClose?: () => void) {
  const t = translator(lang), router = useRouter(), google = useContext(GoogleIsOn), [step, setStep] = useState<Step>(now && half ? { at: "last", ...half } : { at: "email" });
  const enter = (name: string) => { setStep({ at: "email" }); onClose?.(); toast(fill(t("guest.welcome"), { n: name.trim().split(/\s+/)[0] })); router.refresh(); };
  /** Signed in: greet, or ask for what is missing. */
  const arrive = (person: { name: string; ready: boolean } | undefined, email: string) => { if (person) { if (person.ready) enter(person.name); else setStep({ at: "last", email }); } };
  const other = <button type="button" className="btn light" onClick={() => setStep({ at: "email" })}>{t("login.otherEmail")}</button>;
  const first = (
    <div className="stack login-box">
      {half ? <button type="button" className="btn block" onClick={() => setStep({ at: "last", ...half })}>{t("login.lastTitle")}</button> : (
        <>{google && <GoogleButton lang={lang} />}
        <Form lang={lang} button="login.send" block onSend={async (data) => {
          const { error, code, password } = await askCodeAction({}, data), email = String(data.get("email")).trim().toLowerCase();
          if (!error) setStep(password ? { at: "password", email } : { at: "code", email, code });
          return { error };
        }}><Field label={t("login.email")} name="email" type="email" maxLength={120} autoComplete="email" hint={t("login.test")} /></Form></>
      )}
    </div>
  );
  const later = step.at === "code" ? (
    <Modal lang={lang} title={t("login.codeTitle")} onClose={() => setStep({ at: "email" })}>
      <Form key="code" lang={lang} button="login.check" beside={other} onSend={async (data) => {
        const { error, person } = await checkCodeAction({}, data);
        arrive(person, step.email);
        return { error };
      }}>
        <p>{fill(t("login.codeText"), { n: step.email })}</p>
        <input type="hidden" name="email" value={step.email} />
        <Field label={t("login.code")} name="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" autoFocus hint={step.code ? fill(t("login.onScreen"), { n: step.code }) : t("login.sent")} />
      </Form>
    </Modal>
  ) : step.at === "password" ? (
    <Modal lang={lang} title={t("login.passwordTitle")} sub={step.email} onClose={() => setStep({ at: "email" })}>
      <Form key="password" lang={lang} button="sign.in" beside={other} onSend={async (data) => {
        const { error, person } = await passwordSignInAction({}, data);
        arrive(person, step.email);
        return { error };
      }}>
        <input type="hidden" name="email" value={step.email} />
        <Field label={t("sign.password")} name="password" type="password" maxLength={128} autoComplete="current-password" autoFocus />
      </Form>
      <Forgot lang={lang} email={step.email} onSent={() => setStep({ at: "forgot", email: step.email })} />
    </Modal>
  ) : step.at === "forgot" ? (
    <Modal lang={lang} title={t("password.forgot")} sub={step.email} onClose={() => setStep({ at: "email" })}>
      <Form key="forgot" lang={lang} button="password.save" beside={other} onSend={async (data) => {
        const { error, person } = await resetMyPasswordAction({}, data);
        arrive(person, step.email);
        return { error };
      }}>
        <p>{t("login.sent")}</p>
        <input type="hidden" name="email" value={step.email} />
        <Field label={t("login.code")} name="code" inputMode="numeric" maxLength={7} autoComplete="one-time-code" autoFocus />
        <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" maxLength={128} autoComplete="new-password" />
      </Form>
    </Modal>
  ) : step.at === "last" ? (
    <Modal lang={lang} title={t("login.lastTitle")} sub={step.email} onClose={() => { setStep({ at: "email" }); onClose?.(); router.refresh(); }}>
      <Form key="last" lang={lang} button="login.finish" onSend={async (data) => { const result = await firstDetailsAction({}, data); if (!result.error) enter(String(data.get("name"))); return result; }}>
        <p className="muted">{t("login.lastText")}</p>
        <div className="field-row"><Field label={t("book.name")} name="name" defaultValue={step.name} maxLength={60} autoComplete="name" /><Field label={t("shop.phone")} name="phone" type="tel" maxLength={20} autoComplete="tel" placeholder="061 555 110" /></div>
        {!step.name && <Field label={t("login.passwordMaybe")} hint={t("login.passwordHint")} name="password" type="password" required={false} maxLength={128} autoComplete="new-password" />}
        <label className="check"><input type="checkbox" name="offers" />{t("msg.optIn")}</label>
        <label className="check"><input type="checkbox" name="news" />{t("nl.optIn")}</label>
      </Form>
    </Modal>
  ) : null;
  return { first, later };
}

/** The sign-in as a part of a page. */
export function SignInBox(props: Box) {
  const { first, later } = useSteps(props);
  return <>{first}{later}</>;
}

function SignInWindow({ onClose, wrong, ...props }: Box & { onClose: () => void; now?: boolean; wrong?: TextKey }) {
  const t = translator(props.lang), { first, later } = useSteps(props, onClose);
  return later ?? <Modal lang={props.lang} title={t("guest.signIn")} sub={t("login.sub")} onClose={onClose}>{wrong && <p className="form-error" role="alert">{t(wrong)}</p>}{first}</Modal>;
}

/** The first moment after Google, when the address of the page has "?google=": a greeting, the last step, or what went wrong. */
export function AfterGoogle({ lang, half, name }: Box & { name?: string }) {
  const inBrowser = useSyncExternalStore(() => () => {}, () => true, () => false); // a window cannot be drawn on the server
  const asked = useSearchParams().get("google"), result = inBrowser ? asked : null, greet = result === "ok" && name;
  const done = () => { const url = new URL(location.href); url.searchParams.delete("google"); history.replaceState(null, "", url); };
  useEffect(() => {
    if (!greet) return;
    toast(fill(translator(lang)("guest.welcome"), { n: greet.trim().split(/\s+/)[0] }));
    done();
  }, [greet, lang]);
  if (result === "ok" && half) return <SignInWindow lang={lang} half={half} now onClose={done} />;
  if (!name && (result === "staff" || result === "failed")) return <SignInWindow lang={lang} half={half} wrong={result === "staff" ? "login.staff" : "login.googleFailed"} onClose={done} />;
  return null;
}

/** A button that opens the sign-in as a window. */
export function SignInButton({ label = "guest.signIn", look = "", icon, link, ...props }: Box & { label?: TextKey; look?: string; icon?: boolean; /** Looks like a link inside a sentence. */ link?: boolean }) {
  const t = translator(props.lang), [open, setOpen] = useState(false);
  return <><button type="button" className={link ? "link" : `btn ${look}`} onClick={() => setOpen(true)}>{icon && <Icon name="user" />}{t(label)}</button>{open && <SignInWindow {...props} onClose={() => setOpen(false)} />}</>;
}

"use client";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/core/accounts";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { askCodeAction, checkCodeAction, firstDetailsAction } from "@/server/actions";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { toast } from "./toast";

type Box = { lang: Lang; /** The email of somebody who signed in, but did not fill in the name and phone yet. */ half?: string };
type Step = { at: "email" } | { at: "code"; email: string; code?: string } | { at: "last"; email: string };

/** One form of the sign-in. Everything typed stays after a mistake. */
function Form({ lang, button, block, beside, onSend, children }: { lang: Lang; button: TextKey; block?: boolean; beside?: ReactNode; onSend: (data: FormData) => Promise<ActionResult>; children: ReactNode }) {
  const t = translator(lang), [busy, start] = useTransition(), [wrong, setWrong] = useState<TextKey>();
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation(); // the window may be opened from inside another form
    const data = new FormData(e.currentTarget);
    start(async () => { setWrong(undefined); setWrong((await onSend(data)).error); });
  };
  const submit = <button type="submit" className={`btn ${block ? "block" : ""}`} disabled={busy}>{t(button)}</button>;
  return <form className="stack" noValidate onSubmit={send}>{children}{wrong && <p className="form-error" role="alert">{t(wrong)}</p>}{block ? submit : <div className="modal-foot">{beside}{submit}</div>}</form>;
}

/** Email, then the code, and the first time also the name and phone. The first step is a part of the page or a window. */
function useSteps({ lang, half }: Box, onClose?: () => void) {
  const t = translator(lang), router = useRouter(), [step, setStep] = useState<Step>({ at: "email" });
  const enter = (name: string) => { setStep({ at: "email" }); onClose?.(); toast(fill(t("guest.welcome"), { n: name.trim().split(/\s+/)[0] })); router.refresh(); };
  const first = (
    <div className="stack login-box">
      {half ? <button type="button" className="btn block" onClick={() => setStep({ at: "last", email: half })}>{t("login.lastTitle")}</button> : (
        <Form lang={lang} button="login.send" block onSend={async (data) => {
          const { error, code } = await askCodeAction({}, data);
          if (!error) setStep({ at: "code", email: String(data.get("email")).trim().toLowerCase(), code });
          return { error };
        }}><Field label={t("login.email")} name="email" type="email" maxLength={120} autoComplete="email" hint={t("login.test")} /></Form>
      )}
    </div>
  );
  const later = step.at === "code" ? (
    <Modal lang={lang} title={t("login.codeTitle")} onClose={() => setStep({ at: "email" })}>
      <Form lang={lang} button="login.check" beside={<button type="button" className="btn light" onClick={() => setStep({ at: "email" })}>{t("login.otherEmail")}</button>} onSend={async (data) => {
        const { error, person } = await checkCodeAction({}, data);
        if (person) { if (person.ready) enter(person.name); else setStep({ at: "last", email: step.email }); }
        return { error };
      }}>
        <p>{fill(t("login.codeText"), { n: step.email })}</p>
        <input type="hidden" name="email" value={step.email} />
        <Field label={t("login.code")} name="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" autoFocus hint={step.code && fill(t("login.onScreen"), { n: step.code })} />
      </Form>
    </Modal>
  ) : step.at === "last" ? (
    <Modal lang={lang} title={t("login.lastTitle")} sub={step.email} onClose={() => { setStep({ at: "email" }); router.refresh(); }}>
      <Form lang={lang} button="login.finish" onSend={async (data) => { const result = await firstDetailsAction({}, data); if (!result.error) enter(String(data.get("name"))); return result; }}>
        <p className="muted">{t("login.lastText")}</p>
        <div className="field-row"><Field label={t("book.name")} name="name" maxLength={60} autoComplete="name" /><Field label={t("shop.phone")} name="phone" type="tel" maxLength={20} autoComplete="tel" placeholder="061 555 110" /></div>
        <label className="check"><input type="checkbox" name="offers" />{t("msg.optIn")}</label>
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

function SignInWindow({ onClose, ...props }: Box & { onClose: () => void }) {
  const t = translator(props.lang), { first, later } = useSteps(props, onClose);
  return later ?? <Modal lang={props.lang} title={t("guest.signIn")} sub={t("login.sub")} onClose={onClose}>{first}</Modal>;
}

/** A button that opens the sign-in as a window. */
export function SignInButton({ label = "guest.signIn", look = "", icon, ...props }: Box & { label?: TextKey; look?: string; icon?: boolean }) {
  const t = translator(props.lang), [open, setOpen] = useState(false);
  return <><button type="button" className={`btn ${look}`} onClick={() => setOpen(true)}>{icon && <Icon name="user" />}{t(label)}</button>{open && <SignInWindow {...props} onClose={() => setOpen(false)} />}</>;
}

import { TEXTS, translator, type Lang, type TextKey } from "@/i18n/texts";
import type { readLog } from "@/server/accounts";
import { changePasswordAction, confirmCodeAction, signInAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";
import { PortalFrame } from "./PortalFrame";

/* Pages that Business and Admin share. */

export function SignInPage({ lang, portal }: { lang: Lang; portal: "business" | "admin" }) {
  const t = translator(lang);
  return (
    <PortalFrame lang={lang} label={t(`${portal}.name`)}>
      <h1>{t("sign.in")}</h1>
      <div className="box narrow">
        <ActionForm lang={lang} action={signInAction} button="sign.in">
          <Field label={t("sign.username")} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} />
          <Field label={t("sign.password")} name="password" type="password" autoComplete="current-password" />
        </ActionForm>
        {portal === "business" && <p className="muted">{t("sign.help")}</p>}
      </div>
    </PortalFrame>
  );
}

export function CodePage({ lang }: { lang: Lang }) {
  const t = translator(lang);
  return (
    <PortalFrame lang={lang} label={t("admin.name")}>
      <h1>{t("code.title")}</h1>
      <div className="box narrow">
        <p>{t("code.text")}</p>
        <ActionForm lang={lang} action={confirmCodeAction} button="code.confirm">
          <Field label={t("code.code")} name="code" autoComplete="one-time-code" autoCapitalize="none" />
        </ActionForm>
      </div>
    </PortalFrame>
  );
}

export function PasswordBox({ lang }: { lang: Lang }) {
  const t = translator(lang);
  return (
    <>
      <h1>{t("password.title")}</h1>
      <div className="box narrow">
        <ActionForm lang={lang} action={changePasswordAction} button="password.save">
          <Field label={t("password.current")} name="current" type="password" autoComplete="current-password" />
          <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
        </ActionForm>
      </div>
    </>
  );
}

export function LogBox({ lang, lines }: { lang: Lang; lines: Awaited<ReturnType<typeof readLog>> }) {
  const t = translator(lang);
  const time = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs-BA", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Sarajevo" });
  return (
    <>
      <h1>{t("log.title")}</h1>
      <div className="box">
        {!lines.length && <p className="muted">{t("log.none")}</p>}
        <ul className="log">
          {lines.map((l) => {
            const key = `log.${l.action}`, d = l.details as { username?: string; about?: string }, about = d.about ?? d.username;
            return (
              <li key={l.id}>
                <strong>{key in TEXTS ? t(key as TextKey) : l.action}{about && `: ${about}`}</strong>
                <span className="muted">{[time.format(l.at), l.who, l.business].filter(Boolean).join(" · ")}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

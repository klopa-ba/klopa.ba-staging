import Link from "next/link";
import { TEXTS, translator, type Lang, type TextKey } from "@/i18n/texts";
import type { readLog } from "@/server/accounts";
import { changePasswordAction, confirmCodeAction, signInAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";
import { SmallFrame } from "./frames";
import { Empty, WorkTitle } from "./kit";

/* Pages that Business and Admin share. */

export function SignInPage({ lang, portal }: { lang: Lang; portal: "business" | "admin" }) {
  const t = translator(lang);
  return (
    <SmallFrame lang={lang} title={t(`${portal}.name`)}>
      <section className="panel stack login-box">
        <h2>{t("sign.in")}</h2>
        <ActionForm lang={lang} action={signInAction} button="sign.in">
          <Field label={t("sign.username")} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} />
          <Field label={t("sign.password")} name="password" type="password" autoComplete="current-password" />
        </ActionForm>
        {portal === "business" && <p><Link className="link" href="/sign-in/forgot">{t("password.forgotAsk")}</Link></p>}
      </section>
    </SmallFrame>
  );
}

export function CodePage({ lang }: { lang: Lang }) {
  const t = translator(lang);
  return (
    <SmallFrame lang={lang} title={t("code.title")}>
      <section className="panel stack login-box">
        <p>{t("code.text")}</p>
        <ActionForm lang={lang} action={confirmCodeAction} button="code.confirm">
          <Field label={t("code.code")} name="code" autoComplete="one-time-code" autoCapitalize="none" />
        </ActionForm>
      </section>
    </SmallFrame>
  );
}

export function PasswordBox({ lang }: { lang: Lang }) {
  const t = translator(lang);
  return (
    <>
      <WorkTitle title={t("password.title")} />
      <section className="panel login-box">
        <ActionForm lang={lang} action={changePasswordAction} button="password.save">
          <Field label={t("password.current")} name="current" type="password" autoComplete="current-password" />
          <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
        </ActionForm>
      </section>
    </>
  );
}

export function LogBox({ lang, lines }: { lang: Lang; lines: Awaited<ReturnType<typeof readLog>> }) {
  const t = translator(lang);
  const time = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs-BA", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Sarajevo" });
  return (
    <>
      <WorkTitle title={t("log.title")} />
      {!lines.length ? <Empty title={t("log.none")} text="" /> : (
        <section className="panel">
          {lines.map((l) => {
            const key = `log.${l.action}`, d = l.details as { username?: string; about?: string; key?: string; to?: string };
            const about = [...[d.key, d.to].filter((k) => k && k in TEXTS).map((k) => t(k as TextKey)), d.about ?? d.username].filter(Boolean).join(", ");
            return (
              <div key={l.id} className="list-line wrap">
                <span className="grow"><strong>{key in TEXTS ? t(key as TextKey) : l.action}</strong>{about && `: ${about}`}<br /><small>{[l.who, l.business].filter(Boolean).join(" · ")}</small></span>
                <small className="num">{time.format(l.at)}</small>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}

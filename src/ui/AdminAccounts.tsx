"use client";
import { useState } from "react";
import Link from "next/link";
import type { Role } from "@/core/accounts";
import { translator, type Lang } from "@/i18n/texts";
import { createAdminAction, setAdminPasswordAction, setOwnerPasswordAction, switchAdminAction, switchShopAccountAction } from "@/server/actions";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Pill } from "./kit";
import { Modal } from "./Modal";

type Account = { id: string; name: string; username: string; role: Role | "admin"; disabled: boolean; shops: string[]; app: boolean };

/** Opens the window for one more Admin. */
export function NewAdmin({ lang }: { lang: Lang }) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false);
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}><Icon name="plus" />{t("accounts.newAdmin")}</button>
      {open && (
        <Modal lang={lang} title={t("accounts.newAdmin")} onClose={close}>
          <p className="notice amber">{t("accounts.adminText")}</p>
          <ActionForm lang={lang} action={createAdminAction} button="accounts.addAdmin" onDone={close} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            <Field label={t("accounts.adminName")} name="name" minLength={2} maxLength={60} autoComplete="off" />
            <Field label={t("sign.username")} hint={t("accounts.adminHint")} name="username" maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} />
            <Password lang={lang} />
            <Own lang={lang} />
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

/** The new password can be shown, because somebody has to pass it on without a mistake. */
function Password({ lang }: { lang: Lang }) {
  const t = translator(lang), [seen, setSeen] = useState(false);
  return (
    <div>
      <Field label={t("accounts.newPassword")} hint={t("accounts.tell")} name="password" type={seen ? "text" : "password"} minLength={10} maxLength={128} autoComplete="new-password" autoCapitalize="none" spellCheck={false} />
      <label className="check"><input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} /> {t("accounts.show")}</label>
    </div>
  );
}
const Own = ({ lang }: { lang: Lang }) => <Field label={translator(lang)("accounts.own")} hint={translator(lang)("accounts.ownHint")} name="own" type="password" maxLength={128} autoComplete="current-password" />;

/** Everybody who can sign in, for Admin. */
export function AccountList({ lang, me, accounts }: { lang: Lang; me: string; accounts: Account[] }) {
  const t = translator(lang), [open, setOpen] = useState<string>(), close = () => setOpen(undefined), one = accounts.find((a) => a.id === open);
  return (
    <>
      <div className="table-wrap"><table>
        <thead><tr><th>{t("accounts.name")}</th><th>{t("accounts.role")}</th><th>{t("accounts.shops")}</th><th>{t("accounts.status")}</th><th /></tr></thead>
        <tbody>
          {accounts.map((a) => (
            <tr key={a.id}>
              <td><strong>{a.name}</strong><small>{a.username}</small></td>
              <td>{t(`role.${a.role}`)}</td>
              <td>{a.shops.join(", ") || "–"}</td>
              <td>{a.disabled ? <Pill tone="red">{t("accounts.isOff")}</Pill> : a.role === "admin" && !a.app ? <Pill tone="amber">{t("accounts.noApp")}</Pill> : <Pill tone="green">{t("accounts.isOn")}</Pill>}</td>
              <td className="right">{a.id === me
                ? <Link className="link" href="/password">{t("password.title")} ({t("accounts.you")})</Link>
                : <button type="button" className="btn light small" aria-label={`${t("accounts.change")}: ${a.name}`} onClick={() => setOpen(a.id)}>{t("accounts.change")}</button>}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {one && (
        <Modal lang={lang} title={one.name} sub={`${one.username} · ${t(`role.${one.role}`)}`} onClose={close}>
          {one.role === "admin" && <p className="notice amber">{t("accounts.adminReset")}</p>}
          <ActionForm lang={lang} action={one.role === "admin" ? setAdminPasswordAction : setOwnerPasswordAction} button="accounts.setPassword" onDone={close}>
            <input type="hidden" name="user" value={one.id} />
            <Password lang={lang} />
            {one.role === "admin" && <Own lang={lang} />}
          </ActionForm>
          {one.role === "admin" ? (
            <ActionForm lang={lang} action={switchAdminAction} button={one.disabled ? "accounts.on" : "accounts.off"} look={one.disabled ? "green" : "danger"} onDone={close}>
              <input type="hidden" name="user" value={one.id} /><input type="hidden" name="disabled" value={String(!one.disabled)} />
              {!one.disabled && <p className="sm muted">{t("accounts.offAsk")}</p>}
              <Own lang={lang} />
            </ActionForm>
          ) : (
            <div><ActionButton lang={lang} action={switchShopAccountAction} fields={{ user: one.id, disabled: String(!one.disabled) }} label={one.disabled ? "accounts.on" : "accounts.off"} look={one.disabled ? "green" : "danger"}
              ask={one.disabled ? undefined : { title: `${t("accounts.off")}: ${one.name}`, text: t("accounts.offAsk") }} said="done.saved" /></div>
          )}
        </Modal>
      )}
    </>
  );
}

"use client";
import { useState } from "react";
import { STAFF_ROLES, type Role } from "@/core/accounts";
import { translator, type Lang } from "@/i18n/texts";
import { changeAccessAction, createAccountAction, setPasswordAction, switchAccountAction } from "@/server/actions";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Checks } from "./Checks";
import { Field, Select } from "./Field";
import { Icon } from "./Icon";
import { Pill, WorkTitle } from "./kit";
import { Modal } from "./Modal";

type Shop = { id: string; name: string };
type Account = { id: string; name: string; username: string | null; role: Role; disabled: boolean; branches: Shop[] };

/** People and shared tablets of the business. */
export function Accounts({ lang, shops, accounts }: { lang: Lang; shops: Shop[]; accounts: Account[] }) {
  const t = translator(lang), [open, setOpen] = useState<string>(), close = () => setOpen(undefined), one = accounts.find((a) => a.id === open);
  const back = <button type="button" className="btn light" onClick={close}>{t("app.back")}</button>;
  const access = (a?: Account) => (
    <>
      <Select label={t("accounts.role")} name="role" defaultValue={a?.role ?? "waiter"}>{STAFF_ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</Select>
      <Checks label={t("accounts.shops")} name="branches" chosen={shops.length === 1 ? [shops[0].id] : a?.branches.map((b) => b.id)} options={shops.map((s) => ({ id: s.id, text: s.name }))} />
    </>
  );
  return (
    <>
      <WorkTitle title={t("accounts.title")} sub={t("accounts.text")}><button type="button" className="btn" onClick={() => setOpen("new")}><Icon name="plus" />{t("accounts.new")}</button></WorkTitle>
      <div className="table-wrap"><table>
        <thead><tr><th>{t("accounts.name")}</th><th>{t("accounts.role")}</th><th>{t("accounts.shops")}</th><th /></tr></thead>
        <tbody>
          {accounts.map((a) => (
            <tr key={a.id}>
              <td><strong>{a.name}</strong><small>{a.username}</small></td>
              <td>{t(`role.${a.role}`)} {a.disabled && <Pill tone="red">{t("accounts.isOff")}</Pill>}</td>
              <td>{a.role === "owner" ? "–" : a.branches.map((b) => b.name).join(", ")}</td>
              <td className="right">{a.role !== "owner" && <button type="button" className="btn light small" aria-label={`${t("accounts.change")}: ${a.name}`} onClick={() => setOpen(a.id)}>{t("accounts.change")}</button>}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {open === "new" && (
        <Modal lang={lang} title={t("accounts.new")} onClose={close}>
          <ActionForm lang={lang} action={createAccountAction} button="accounts.create" onDone={close} beside={back}>
            <Field label={t("accounts.name")} name="name" minLength={2} maxLength={60} autoComplete="off" />
            <Field label={t("sign.username")} hint={t("accounts.usernameHint")} name="username" maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} />
            <Field label={t("sign.password")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
            {access()}
          </ActionForm>
        </Modal>
      )}
      {one && (
        <Modal lang={lang} title={one.name} sub={one.username} onClose={close}>
          <ActionForm lang={lang} action={changeAccessAction} button="accounts.save" keep onDone={close}><input type="hidden" name="user" value={one.id} />{access(one)}</ActionForm>
          <hr />
          <ActionForm lang={lang} action={setPasswordAction} button="accounts.setPassword" look="light" onDone={close}>
            <input type="hidden" name="user" value={one.id} />
            <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
          </ActionForm>
          <div className="modal-foot">{back}<ActionButton lang={lang} action={switchAccountAction} fields={{ user: one.id, disabled: String(!one.disabled) }} label={one.disabled ? "accounts.on" : "accounts.off"} look={one.disabled ? "green" : "danger"} /></div>
        </Modal>
      )}
    </>
  );
}

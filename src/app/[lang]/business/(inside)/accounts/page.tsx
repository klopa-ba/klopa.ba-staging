import { STAFF_ROLES, type Role } from "@/core/accounts";
import { translator, type Lang } from "@/i18n/texts";
import { requireOwner } from "@/server/access";
import { listAccounts } from "@/server/accounts";
import { changeAccessAction, createAccountAction, setPasswordAction, switchAccountAction } from "@/server/actions";
import { listMyShops } from "@/server/my-shops";
import { ActionForm } from "@/ui/ActionForm";
import { Field } from "@/ui/Field";

export const instant = false; // private page: read fresh for each person

type Shop = { id: string; name: string };

export default async function AccountsPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireOwner(), { lang } = await params, t = translator(lang);
  const shops = await listMyShops(me.id), accounts = await listAccounts(me.id);
  return (
    <>
      <h1>{t("accounts.title")}</h1>
      <p className="muted">{t("accounts.text")}</p>
      <details className="box">
        <summary>{t("accounts.new")}</summary>
        <ActionForm lang={lang} action={createAccountAction} button="accounts.create">
          <Field label={t("accounts.name")} name="name" minLength={2} maxLength={60} autoComplete="off" />
          <Field label={t("sign.username")} hint={t("accounts.usernameHint")} name="username" maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} />
          <Field label={t("sign.password")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
          <Access lang={lang} shops={shops} />
        </ActionForm>
      </details>
      <ul className="cards">
        {accounts.map((a) => (
          <li key={a.id} className="box">
            <div>
              <h2>{a.name}</h2>
              <p className="muted">{a.username}</p>
            </div>
            <ul className="pills">
              <li>{t(`role.${a.role}`)}</li>
              {a.branches.map((b) => <li key={b.id}>{b.name}</li>)}
              {a.disabled && <li className="stop">{t("accounts.isOff")}</li>}
            </ul>
            {a.role !== "owner" && (
              <details>
                <summary>{t("accounts.change")}</summary>
                <div>
                  <ActionForm lang={lang} action={changeAccessAction} button="accounts.save">
                    <input type="hidden" name="user" value={a.id} />
                    {/* The key makes the fields show the saved values after a change. */}
                    <Access key={a.role + a.branches.map((b) => b.id)} lang={lang} shops={shops} role={a.role} chosen={a.branches} />
                  </ActionForm>
                  <ActionForm lang={lang} action={setPasswordAction} button="accounts.setPassword" quiet>
                    <input type="hidden" name="user" value={a.id} />
                    <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
                  </ActionForm>
                  <ActionForm lang={lang} action={switchAccountAction} button={a.disabled ? "accounts.on" : "accounts.off"} quiet>
                    <input type="hidden" name="user" value={a.id} />
                    <input type="hidden" name="disabled" value={String(!a.disabled)} />
                  </ActionForm>
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Access({ lang, shops, role = "waiter", chosen = [] }: { lang: Lang; shops: Shop[]; role?: Role; chosen?: Shop[] }) {
  const t = translator(lang);
  return (
    <>
      <label className="field">
        <span>{t("accounts.role")}</span>
        <select name="role" defaultValue={role}>{STAFF_ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</select>
      </label>
      <fieldset>
        <legend>{t("accounts.shops")}</legend>
        {shops.map((s) => (
          <label key={s.id} className="check">
            <input type="checkbox" name="branches" value={s.id} defaultChecked={shops.length === 1 || chosen.some((c) => c.id === s.id)} />{s.name}
          </label>
        ))}
      </fieldset>
    </>
  );
}

import { say } from "@/ui/kit";
import { saveCompanyAction, setOwnerPasswordAction } from "@/server/actions";
import { dataChoices, readCompany } from "@/server/admin-shops";
import { shopForAdmin } from "@/server/manage-shops";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionForm } from "@/ui/ActionForm";
import { Checks } from "@/ui/Checks";
import { DetailFields, Field, Select } from "@/ui/Field";

export const instant = false; // private page: read fresh for each person

/** Everything about a shop that Admin can change: what guests see, the contact and the billing details. */
export default async function DataPage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props), [c, { city, used, cities, types }, { owners }] = await Promise.all([readCompany(me.id, shop.id), dataChoices(me.id, shop.id), shopForAdmin(me.id, shop.id)]);
  return (
    <>
      <ActionForm lang={lang} action={saveCompanyAction} button="shop.save" keep>
        <input type="hidden" name="branch" value={shop.id} />
        <div className="grid-2" style={{ margin: 0 }}>
          <div className="stack">
            <section className="panel stack">
              <h2>{t("shop.info")}</h2>
              <Select label={t("admin.city")} name="city" defaultValue={city}>{cities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
              <DetailFields lang={lang} shop={shop} />
            </section>
            <section className="panel stack"><Checks label={t("cat.types")} hint={t("data.typesText")} name="types" look="grid" chosen={used} options={types.map((x) => ({ id: x.id, text: say(lang, x) }))} /></section>
          </div>
          <div className="stack">
            <section className="panel stack">
              <div><h2>{t("crm.contact")}</h2><p className="sm muted">{t("crm.contactText")}</p></div>
              <div className="field-row"><Field label={t("crm.person")} name="person" defaultValue={c.person} maxLength={60} required={false} /><Field label={t("crm.email")} name="email" type="email" defaultValue={c.email} maxLength={120} required={false} /></div>
            </section>
            <section className="panel stack">
              <div><h2>{t("crm.billing")}</h2><p className="sm muted">{t("crm.billingText")}</p></div>
              <Field label={t("crm.company")} name="firm" defaultValue={c.company} maxLength={80} required={false} />
              <Field label={t("crm.address")} name="bill_address" defaultValue={c.address} maxLength={100} required={false} />
              <div className="field-row"><Field label={t("crm.jib")} name="jib" defaultValue={c.jib} inputMode="numeric" maxLength={20} required={false} /><Field label={t("crm.vatNo")} name="vat_no" defaultValue={c.vat_no} inputMode="numeric" maxLength={20} required={false} /></div>
            </section>
            <section className="panel stack">
              <h2>{t("data.look")}</h2>
              <div className="field-row"><Field label={t("data.logo")} name="logo" defaultValue={shop.logo_text} maxLength={2} /><Field label={t("data.color")} name="color" type="color" className="input" defaultValue={shop.color} /><Field label={t("data.cover")} name="cover_color" type="color" className="input" defaultValue={shop.cover_color} /></div>
            </section>
          </div>
        </div>
      </ActionForm>
      <section className="panel stack" style={{ marginTop: 24 }}>
        <h2>{t("admin.owners")}</h2>
        {owners.map((o) => (
          <details key={o.id}>
            <summary className="link">{o.name} ({o.username})</summary>
            <ActionForm lang={lang} action={setOwnerPasswordAction} button="accounts.setPassword" look="light">
              <input type="hidden" name="user" value={o.id} />
              <Field label={t("accounts.newPassword")} hint={t("accounts.passwordHint")} name="password" type="password" minLength={10} autoComplete="new-password" />
            </ActionForm>
          </details>
        ))}
      </section>
    </>
  );
}

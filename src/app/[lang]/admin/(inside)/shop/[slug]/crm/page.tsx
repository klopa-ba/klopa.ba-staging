import Link from "next/link";
import { CONTACT_VIEWS, fitsContact } from "@/core/contacts";
import { fill, TEXTS, type TextKey } from "@/i18n/texts";
import { addNoteAction, deleteNoteAction, finishReminderAction, setReminderAction } from "@/server/actions";
import { readCompany, shopHistory } from "@/server/admin-shops";
import { readContacts } from "@/server/contacts";
import { openShop, type ShopProps } from "@/server/shop-page";
import { ActionButton } from "@/ui/ActionButton";
import { ActionForm } from "@/ui/ActionForm";
import { ContactForm } from "@/ui/ContactForm";
import { ContactItem } from "@/ui/ContactItem";
import { Field, TextField } from "@/ui/Field";
import { Icon, type IconName } from "@/ui/Icon";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person

const FIRST = 25, FIRST_CONTACTS = 10;

/** Contacts with Klopa, notes, the reminder, and everything that happened with the shop. */
export default async function CrmPage(props: ShopProps & { searchParams: Promise<{ all?: string; view?: string; q?: string | string[] }> }) {
  const { me, lang, t, shop } = await openShop(props), [list, c, contacts, query] = await Promise.all([shopHistory(me.id, shop.id), readCompany(me.id, shop.id), readContacts(me.id, shop.id), props.searchParams]);
  const view = CONTACT_VIEWS.find((v) => v === query.view) ?? "all", q = typeof query.q === "string" ? query.q.trim() : "", all = query.all === "history", found = contacts.list.filter((x) => fitsContact(x, view, q)), first = query.all === "contacts" ? found : found.slice(0, FIRST_CONTACTS), n = contacts.list.filter((x) => x.state === "open").length;
  const more = (what: string) => `?${new URLSearchParams({ ...(view === "all" ? {} : { view }), ...(q && { q }), all: what })}`;
  const shown = all ? list : list.slice(0, FIRST), when = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Sarajevo" });
  const branch = <input type="hidden" name="branch" value={shop.id} />;
  const line = (h: (typeof list)[number]): { icon: IconName; tone: string; title: string; text: string } => {
    if (h.what === "note") return { icon: "edit", tone: "amber", title: t("crm.note"), text: h.text };
    if (h.what === "services") return { icon: "tags", tone: "green", title: t("log.shop_services"), text: `${h.services.map((s) => t(`service.${s}` as TextKey)).join(", ")} · ${t(h.listed ? "services.market" : "shops.link")}${h.who && ` · ${h.who}`}` };
    const key = `log.${h.action}`, about = (h.details as { about?: string }).about ?? "";
    return { icon: "history", tone: "", title: key in TEXTS ? t(key as TextKey) : h.action, text: [about.replace(` (${shop.name})`, "").replace(shop.name, ""), h.who].filter(Boolean).join(" · ") };
  };
  return (
    <div className="grid-2 wide-left">
      <div className="stack">
      <section className={`panel ${n ? "attention" : ""}`}>
        <div className="panel-head"><div><h2>{t("contact.title")}</h2><p>{fill(t("contact.sub"), { n: contacts.firm })}</p></div><a className="btn small to-form" href="#new-contact">{t("contact.new")}</a></div>
        {contacts.list.length > 0 && (
          <SearchForm path={`/shop/${shop.slug}/crm`} views={{ name: "view", label: t("contact.state"), chosen: view, usual: "all", options: CONTACT_VIEWS.map((id) => ({ id, text: `${t(`contact.${id}`)}${id === "open" && n ? ` (${n})` : ""}` })) }}>
            <input className="input grow" type="search" name="q" defaultValue={q} placeholder={t("contact.search")} aria-label={t("contact.search")} />
          </SearchForm>
        )}
        {first.map((x) => <ContactItem key={`${x.id}-${x.state}`} lang={lang} c={x} branch={shop.id} />)}
        {!found.length && <p className="muted sm">{t(contacts.list.length ? "contact.noneFound" : "contact.none")}</p>}
        {found.length > first.length && <Link className="btn light block" href={more("contacts")} scroll={false}>{fill(t("crm.more"), { n: found.length - first.length })}</Link>}
      </section>
      <section className="panel">
        <div className="panel-head"><div><h2>{t("crm.history")}</h2><p>{t("crm.historyText")}</p></div></div>
        {shown.map((h) => {
          const x = line(h);
          return (
            <div key={h.id} className="list-line crm-line">
              <span className={`feed-ic ${x.tone}`}><Icon name={x.icon} /></span><span className="grow"><strong>{x.title}</strong>{x.text && <><br /><span>{x.text}</span></>}</span><small className="num">{when.format(h.at)}</small>
              {h.what === "note" && <ActionButton lang={lang} action={deleteNoteAction} fields={{ branch: shop.id, id: h.id }} label="crm.delete" icon="trash" small ask={{ title: `${t("crm.delete")}?`, text: t("crm.deleteText") }} said="done.deleted" />}
            </div>
          );
        })}
        {!list.length && <p className="muted sm">{t("adm.noChanges")}</p>}
        {list.length > shown.length && <Link className="btn light block" href={more("history")} scroll={false}>{fill(t("crm.more"), { n: list.length - shown.length })}</Link>}
      </section>
      </div>
      <div className="stack">
        <section className="panel stack" id="new-contact">
          <h2>{t("contact.new")}</h2>
          <ContactForm lang={lang} branch={shop.id} people={contacts.people} />
        </section>
        <section className="panel stack">
          <h2>{t("crm.add")}</h2>
          <ActionForm lang={lang} action={addNoteAction} button="shop.save">
            {branch}
            <TextField label={t("crm.text")} name="text" maxLength={400} />
          </ActionForm>
        </section>
        <section className="panel stack">
          <div><h2>{t("crm.remind")}</h2><p className="sm muted">{t("crm.remindText")}</p></div>
          <ActionForm key={String(Boolean(c.remind_on))} lang={lang} action={setReminderAction} button="shop.save" look="light" keep>
            {branch}
            <Field label={t("crm.date")} name="day" type="date" defaultValue={c.remind_on ?? ""} />
            <Field label={t("crm.text")} name="text" defaultValue={c.remind_text} maxLength={160} />
          </ActionForm>
          {c.remind_on && <div><ActionButton lang={lang} action={finishReminderAction} fields={{ branch: shop.id }} label="crm.done" look="light" /></div>}
        </section>
      </div>
    </div>
  );
}

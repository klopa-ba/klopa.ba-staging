import Link from "next/link";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { deleteApplicationAction, rejectApplicationAction } from "@/server/actions";
import { listApplications } from "@/server/applications";
import { ActionForm } from "@/ui/ActionForm";

export const instant = false; // private page: read fresh for each person

/** Shops that applied with the form on the guest website. */
export default async function ApplicationsPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), { open, decided, types } = await listApplications(me.id);
  const day = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeZone: "Europe/Sarajevo" });
  const typeName = (id: string) => { const x = types.find((y) => y.id === id); return x ? (lang === "en" ? x.name_en : x.name_bs) : id; };
  return (
    <>
      <h1>{t("apply.list")}</h1>
      {!open.length && <p className="muted">{t("apply.none")}</p>}
      {open.map((a) => (
        <section key={a.id} className="box application">
          <h2>{a.name}</h2>
          <p>{a.address}, {a.city}</p>
          <p>{t("apply.owner")}: {a.owner}{a.company && `, ${a.company}`} · <a className="link" href={`tel:${a.phone.replace(/[^+0-9]/g, "")}`}>{a.phone}</a></p>
          <p>{a.types.map(typeName).join(", ")}</p>
          {a.description && <p>{a.description}</p>}
          <ul className="pills">
            {a.services.map((s) => <li key={s}>{t(`service.${s}` as TextKey)}</li>)}
            {!a.listed && <li className="warn">{t("shops.link")}</li>}
          </ul>
          <p className="muted">{t("apply.received")}: {day.format(a.created_at)}</p>
          <div className="row">
            <Link href={`/new?application=${a.id}`} className="button">{t("apply.accept")}</Link>
            <ActionForm lang={lang} action={rejectApplicationAction} button="apply.reject" ask={`${t("apply.rejectAsk")} ${a.name}`} quiet silent><input type="hidden" name="id" value={a.id} /></ActionForm>
          </div>
        </section>
      ))}
      {decided.length > 0 && (
        <section className="box">
          <h2>{t("apply.decided")}</h2>
          <ul className="rows">
            {decided.map((a) => (
              <li key={a.id}>
                <div>
                  <p>{a.slug ? <Link href={`/shop/${a.slug}`} className="link">{a.name}</Link> : a.name}, {a.city}</p>
                  <p className="muted">{t(`apply.${a.status}` as TextKey)}{a.decided_at && `, ${day.format(a.decided_at)}`} · {a.owner}, {a.phone}</p>
                </div>
                <ActionForm lang={lang} action={deleteApplicationAction} button="apply.delete" ask={t("apply.deleteAsk")} quiet silent><input type="hidden" name="id" value={a.id} /></ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

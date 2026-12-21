import Link from "next/link";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { deleteApplicationAction } from "@/server/actions";
import { listApplications } from "@/server/applications";
import { ActionButton } from "@/ui/ActionButton";
import { ApplicationLine } from "@/ui/ApplicationLine";
import { Count, Empty, Pill, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

/** Shops that applied with the form on the guest website. */
export default async function ApplicationsPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), { open, decided, types } = await listApplications(me.id);
  const day = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeZone: "Europe/Sarajevo" });
  return (
    <>
      <WorkTitle title={t("apply.list")} />
      {open.length ? <section className="panel spaced attention"><h2 style={{ marginBottom: 8 }}>{t("admin.newOnes")} <Count n={open.length} /></h2>{open.map((a) => <ApplicationLine key={a.id} lang={lang} a={a} types={types} />)}</section>
        : <Empty title={t("apply.none")} text="" />}
      {decided.length > 0 && (
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>{t("apply.decided")}</h2>
          {decided.map((a) => (
            <div key={a.id} className="list-line wrap">
              <div className="grow" style={{ minWidth: 190 }}>{a.slug ? <Link href={`/shop/${a.slug}`} className="link strong">{a.name}</Link> : <strong>{a.name}</strong>}<br /><small>{a.city}. {a.owner}, {a.phone}{a.decided_at && `. ${day.format(a.decided_at)}`}</small></div>
              <Pill tone={a.status === "accepted" ? "green" : ""}>{t(`apply.${a.status}` as TextKey)}</Pill>
              <ActionButton lang={lang} action={deleteApplicationAction} fields={{ id: a.id }} label="apply.delete" about={a.name} look="light small" ask={{ title: t("apply.delete"), text: t("apply.deleteAsk") }} said="done.deleted" />
            </div>
          ))}
        </section>
      )}
    </>
  );
}

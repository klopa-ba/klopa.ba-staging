import Link from "next/link";
import { CHANGES, versionAt } from "@/i18n/changes";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { doneSuggestions } from "@/server/suggestions";
import { Pill, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

const AREAS = ["web", "business", "admin"] as const;

export default async function ChangesPage({ params, searchParams }: { params: Promise<{ lang: Lang }>; searchParams: Promise<{ area?: string }> }) {
  const me = await requireAdmin(), done = await doneSuggestions(me.id);
  const chosen = (await searchParams).area, { lang } = await params, t = translator(lang), en = lang === "en", area = AREAS.find((a) => a === chosen);
  return (
    <>
      <WorkTitle title={t("changes.title")} sub={t("changes.text")} />
      <nav className="row wrap log-filter" aria-label={t("changes.title")}>{[undefined, ...AREAS].map((a) => <Link key={a ?? "all"} className={`chip ${a === area ? "active" : ""}`} aria-current={a === area ? "true" : undefined} href={a ? `/changes?area=${a}` : "/changes"}>{t(a ? `area.${a}` : "changes.all")}</Link>)}</nav>
      <ol className="log-line">
        {CHANGES.map((c, i) => ({ c, i, items: c.items.filter((x) => !area || x.area === area), own: done.filter((s) => s.version === versionAt(i) && (!area || s.portal === area)) })).filter((x) => x.items.length || x.own.length).map(({ c, i, items, own }) => (
          <li key={c.title[1]} id={`v${versionAt(i)}`} className={i ? "" : "fresh"}>
            <div className="log-when"><time dateTime={c.date}>{c.date.split("-").reverse().join(".")}.</time><small>{en ? "No." : "Br."} {versionAt(i)}</small></div>
            <section className="panel">
              <h2>{c.title[en ? 1 : 0]}</h2>
              <ul className="log-items">{items.map((x) => <li key={x.en}><span className="log-tags"><Pill tone={x.area === "web" ? "blue" : x.area === "admin" ? "amber" : "green"}>{t(`area.${x.area}`)}</Pill></span><p>{x[lang]}</p></li>)}</ul>
              {own.length > 0 && (
                <div className="log-done">
                  <h3>{t("changes.done")} ({own.length})</h3>
                  <ul>{own.map((s) => <li key={s.id}><Link className="link" href={`/suggestions?status=all&q=%23${s.number}`}>#{s.number}</Link><div><p>{s.text}</p><small>{t(`area.${s.portal as (typeof AREAS)[number]}`)} › {s.place}</small></div></li>)}</ul>
                </div>
              )}
            </section>
          </li>
        ))}
      </ol>
    </>
  );
}

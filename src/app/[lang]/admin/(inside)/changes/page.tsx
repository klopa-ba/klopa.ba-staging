import Link from "next/link";
import { CHANGES } from "@/i18n/changes";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { Pill, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

const AREAS = ["web", "business", "admin"] as const;

export default async function ChangesPage({ params, searchParams }: { params: Promise<{ lang: Lang }>; searchParams: Promise<{ area?: string }> }) {
  await requireAdmin();
  const chosen = (await searchParams).area, { lang } = await params, t = translator(lang), en = lang === "en", area = AREAS.find((a) => a === chosen);
  return (
    <>
      <WorkTitle title={t("changes.title")} sub={t("changes.text")} />
      <nav className="row wrap log-filter" aria-label={t("changes.title")}>{[undefined, ...AREAS].map((a) => <Link key={a ?? "all"} className={`chip ${a === area ? "active" : ""}`} aria-current={a === area ? "true" : undefined} href={a ? `/changes?area=${a}` : "/changes"}>{t(a ? `area.${a}` : "changes.all")}</Link>)}</nav>
      <ol className="log-line">
        {CHANGES.map((c, i) => ({ c, i, items: c.items.filter((x) => !area || x.area === area) })).filter((x) => x.items.length).map(({ c, i, items }) => (
          <li key={c.title[1]} className={i ? "" : "fresh"}>
            <div className="log-when"><time dateTime={c.date}>{c.date.split("-").reverse().join(".")}.</time><small>{en ? "No." : "Br."} {CHANGES.length - i}</small></div>
            <section className="panel">
              <h2>{c.title[en ? 1 : 0]}</h2>
              <ul className="log-items">{items.map((x) => <li key={x.en}><span className="log-tags"><Pill tone={x.area === "web" ? "blue" : x.area === "admin" ? "amber" : "green"}>{t(`area.${x.area}`)}</Pill></span><p>{x[lang]}</p></li>)}</ul>
            </section>
          </li>
        ))}
      </ol>
    </>
  );
}

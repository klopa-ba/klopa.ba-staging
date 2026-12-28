import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { NEWS_A_DAY } from "@/core/newsletter";
import { requireAdmin } from "@/server/access";
import { readAdWaiting } from "@/server/marketing";
import { readNewsletters } from "@/server/newsletter";
import { WorkTitle } from "@/ui/kit";
import { MarketingTabs } from "@/ui/MarketingTabs";
import { LetterButton, LetterItem } from "@/ui/Newsletter";

export const instant = false; // private page: read fresh for each person

/** Klopa writes a newsletter, tries it and sends it to everybody who agreed. */
export default async function NewsletterPage({ params }: { params: Promise<{ lang: Lang }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), [waiting, n] = await Promise.all([readAdWaiting(me.id), readNewsletters(me.id)]);
  const kpi = (label: string, value: number, note: string) => <div className="kpi"><span>{label}</span><b className="num">{value}</b><small>{note}</small></div>;
  return (
    <>
      <WorkTitle title={t("adm.marketing")} sub={t("mk.sub.newsletter")}><LetterButton lang={lang} shops={n.shops} /></WorkTitle>
      <MarketingTabs lang={lang} at="newsletter" waiting={waiting} />
      {!n.on && <p className="notice amber spaced">{t("nl.off")}</p>}
      <div className="kpis">
        {kpi(t("nl.agreed"), n.agreed, t("nl.agreedNote"))}
        {kpi(t("nl.reached"), n.reached, t("nl.reachedNote"))}
        {kpi(t("nl.today"), n.leftToday, fill(t("nl.todayNote"), { n: NEWS_A_DAY }))}
      </div>
      <section className="panel">
        <div className="panel-head"><div><h2>{t("nl.all")}</h2><p>{t("nl.allSub")}</p></div></div>
        {n.list.map((x) => <LetterItem key={x.id} lang={lang} letter={x} shops={n.shops} people={plural(lang, n.reached, "customers")} ready={n.on && n.reached > 0} on={n.on} />)}
        {!n.list.length && <p className="muted sm">{t("nl.none")}</p>}
      </section>
    </>
  );
}

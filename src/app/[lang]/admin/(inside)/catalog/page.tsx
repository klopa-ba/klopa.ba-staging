import Link from "next/link";
import { FILTER_TEXT, FILTERS, LIST_KINDS } from "@/core/admin-input";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { switchFilterAction } from "@/server/actions";
import { readCatalog } from "@/server/catalog";
import { readSettings } from "@/server/settings";
import { CatalogList } from "@/ui/CatalogList";
import { Icon, type IconName } from "@/ui/Icon";
import { Pill, WorkTitle } from "@/ui/kit";
import { Toggle } from "@/ui/Toggle";

export const instant = false; // private page: read fresh for each person

const TABS = { cities: "pin", types: "store", foods: "menu", cuisines: "globe", filters: "filter" } as const satisfies Record<string, IconName>;
const RULES = ["city", "services", "types", "foods", "between"] as const;

/** Towns, business types, food groups, cuisines and the filters of the home page. */
export default async function CatalogPage({ params, searchParams }: { params: Promise<{ lang: Lang }>; searchParams: Promise<{ list?: string }> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), wanted = (await searchParams).list, [catalog, { filters_off }] = await Promise.all([readCatalog(me.id), readSettings(me.id)]);
  const kind = LIST_KINDS.find((k) => k === wanted) ?? (wanted === "filters" ? wanted : "cities");
  const tabs = (
    <nav className="shop-tabs mkt-tabs" aria-label={t("cat.title")}><div>
      {(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => <Link key={k} className={`shop-tab ${k === kind ? "active" : ""}`} aria-current={k === kind ? "page" : undefined} href={k === "cities" ? "/catalog" : `/catalog?list=${k}`}><Icon name={TABS[k]} />{t(`cat.${k}`)} <small>{k === "filters" ? FILTERS.length - filters_off.length : catalog[k].length}</small></Link>)}
    </div></nav>
  );
  if (kind !== "filters") return <CatalogList key={kind} lang={lang} kind={kind} catalog={catalog}>{tabs}</CatalogList>;
  return (
    <>
      <WorkTitle title={t("cat.title")} sub={t("cat.sub.filters")} />
      {tabs}
      <div className="grid-2">
        <section className="panel stack">
          <div><h2>{t("cat.filterOn")}</h2><p className="sm muted">{t("cat.filterOnText")}</p></div>
          <div>{FILTERS.map((id) => { const name = t(FILTER_TEXT[id]); return <div key={id} className="list-line"><div className="grow"><strong>{name}</strong><br /><small>{t(`cat.filter.${id}`)}</small></div><Toggle lang={lang} action={switchFilterAction} fields={{ id }} on={!filters_off.includes(id)} name={name} yes="cat.visible" no="cat.hidden" /></div>; })}</div>
        </section>
        <section className="panel stack">
          <h2>{t("cat.rules")}</h2>
          <div>{RULES.map((k) => { const or = k === "types" || k === "foods"; return <div key={k} className="list-line"><div className="grow"><strong>{t(`cat.rule.${k}`)}</strong><br /><small>{t(`cat.rule.${k}Text` as TextKey)}</small></div><Pill tone={or ? "blue" : "green"}>{t(or ? "cat.or" : "cat.and")}</Pill></div>; })}</div>
          <p className="sm muted">{t("cat.rulesText")}</p>
        </section>
      </div>
    </>
  );
}

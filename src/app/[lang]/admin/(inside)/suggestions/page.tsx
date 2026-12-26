import { PORTALS } from "@/config/portals";
import { localTime } from "@/core/hours";
import { OPEN, PRIORITIES, STATUSES, TYPES } from "@/core/suggestions";
import { CHANGES, versionAt } from "@/i18n/changes";
import { fill, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { switchSettingAction } from "@/server/actions";
import { suggestionsAreOn } from "@/server/settings";
import { MOST_SHOWN, readSuggestions } from "@/server/suggestions";
import { Empty, WorkTitle } from "@/ui/kit";
import { SearchForm } from "@/ui/SearchForm";
import { AddSuggestion, SuggestionList } from "@/ui/SuggestionList";
import { Toggle } from "@/ui/Toggle";

export const instant = false; // private page: read fresh for each person
type Query = Partial<Record<"status" | "portal" | "type" | "priority" | "q" | "sort" | "open", string | string[]>>;

/** Everything that was written with the light bulb or by hand, to plan the changes. */
export default async function SuggestionsPage({ params, searchParams }: { params: Promise<{ lang: Lang }>; searchParams: Promise<Query> }) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams;
  const one = <T extends string>(list: readonly T[], x: unknown) => list.find((v) => v === x), q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const f = { status: one(["open", "unread", "all", ...STATUSES] as const, query.status) ?? "open", portal: one(PORTALS, query.portal), type: one(TYPES, query.type), priority: one(PRIORITIES, query.priority), newest: query.sort === "new", q };
  const [s, on] = await Promise.all([readSuggestions(me.id, f), suggestionsAreOn()]);
  // The bell opens one suggestion: "?q=%2312&open=talk".
  const first = q.startsWith("#") && s.list.length === 1 ? one(["info", "talk"] as const, query.open) : undefined;
  const tab = (id: typeof f.status, n: number) => ({ id, text: `${t(`sg.status.${id}`)} (${n})` });
  return (
    <>
      <WorkTitle title={t("adm.suggestions")} sub={t("sg.sub")}><AddSuggestion lang={lang} /></WorkTitle>
      <SearchForm path="/suggestions" views={{ name: "status", label: t("admin.filter"), chosen: f.status, options: [tab("open", OPEN.reduce((n, x) => n + s.count[x], 0)), tab("unread", s.unread), ...STATUSES.map((x) => tab(x, s.count[x])), tab("all", STATUSES.reduce((n, x) => n + s.count[x], 0))] }}>
        <input className="input grow" type="search" name="q" defaultValue={q} maxLength={80} placeholder={t("sg.search")} aria-label={t("sg.search")} />
        <select className="input" name="portal" aria-label={t("sg.portal")} defaultValue={f.portal ?? ""}><option value="">{t("sg.anyPortal")}</option>{PORTALS.map((x) => <option key={x} value={x}>{t(`sg.portal.${x}`)}</option>)}</select>
        <select className="input" name="type" aria-label={t("sg.type")} defaultValue={f.type ?? ""}><option value="">{t("sg.anyType")}</option>{TYPES.map((x) => <option key={x} value={x}>{t(`sg.type.${x}`)}</option>)}</select>
        <select className="input" name="priority" aria-label={t("sg.priority")} defaultValue={f.priority ?? ""}><option value="">{t("sg.anyPriority")}</option>{PRIORITIES.map((x) => <option key={x} value={x}>{t(`sg.priority.${x}`)}</option>)}</select>
        <select className="input" name="sort" aria-label={t("sg.sort")} defaultValue={f.newest ? "new" : ""}><option value="">{t("sg.sort.active")}</option><option value="new">{t("sg.sort.new")}</option></select>
      </SearchForm>
      {s.list.length ? <SuggestionList key={first ? `${s.list[0].id} ${first}` : ""} lang={lang} list={s.list} today={localTime(new Date()).day} first={first} versions={CHANGES.map((c, i) => ({ number: versionAt(i), title: c.title[lang === "en" ? 1 : 0] }))} /> : <Empty title={t(s.all ? "sg.noneFound" : "sg.none")} text={s.all ? "" : t("sg.noneText")} />}
      {s.found > MOST_SHOWN && <small className="under">{fill(t("msg.shownN"), { a: MOST_SHOWN, b: s.found })}</small>}
      <section className="panel sg-switch"><div className="toggle-line"><div><p>{t("plat.suggestions")}</p><small>{t("plat.suggestionsText")}</small></div><Toggle lang={lang} action={switchSettingAction} fields={{ name: "suggestions" }} on={on} name={t("plat.suggestions")} yes="plat.on" no="plat.off" /></div></section>
    </>
  );
}

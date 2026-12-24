import Link from "next/link";
import { fitsRequest, readRequestFilter, REQUEST_STATUS, REQUEST_TYPES, SOURCES } from "@/core/requests";
import { fill, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readRequests } from "@/server/requests";
import { Count, Empty, WorkTitle } from "@/ui/kit";
import { RequestItem } from "@/ui/RequestItem";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const FIRST = 30;

/** All requests in one place: new shops, and what existing shops ask for. Waiting ones first. */
export default async function RequestsPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams, filter = readRequestFilter(query), { list, prices, types } = await readRequests(me.id);
  const found = list.filter((r) => fitsRequest(r, filter)), open = found.filter((r) => r.status === "pending"), done = found.filter((r) => r.status !== "pending"), shown = query.all ? done : done.slice(0, FIRST);
  const waiting = (from: (typeof SOURCES)[number]) => list.filter((r) => fitsRequest(r, { from, type: "", status: "open", q: "" })).length, both = !filter.status;
  const more = new URLSearchParams(Object.entries({ ...filter, from: filter.from === "all" ? "" : filter.from, all: "1" }).filter(([, v]) => v));
  const item = (r: (typeof list)[number]) => <RequestItem key={`${r.id}-${r.status}`} lang={lang} r={r} prices={prices} types={types} />;
  return (
    <>
      <WorkTitle title={t("apply.list")} sub={t("reqs.sub")} />
      <SearchForm path="/applications" views={{ name: "from", label: t("reqs.source"), chosen: filter.from, usual: "all", options: SOURCES.map((id) => ({ id, text: `${t(`reqs.${id}`)}${waiting(id) ? ` (${waiting(id)})` : ""}` })) }}>
        <input className="input grow" type="search" name="q" defaultValue={filter.q} placeholder={t("reqs.search")} aria-label={t("reqs.search")} />
        {filter.from !== "new" && <select className="input" name="type" aria-label={t("reqs.allTypes")} defaultValue={filter.type}><option value="">{t("reqs.allTypes")}</option>{REQUEST_TYPES.map((id) => <option key={id} value={id}>{t(`reqs.type.${id}`)}</option>)}</select>}
        <select className="input" name="status" aria-label={t("admin.filter")} defaultValue={filter.status}><option value="">{t("admin.allStatuses")}</option>{REQUEST_STATUS.map((id) => <option key={id} value={id}>{t(`reqs.${id}`)}</option>)}</select>
      </SearchForm>
      {!found.length ? <Empty title={t(list.length ? "reqs.none" : "apply.none")} text="" /> : (
        <div className="stack">
          {(open.length > 0 || both) && <section className={`panel ${open.length ? "attention" : ""}`}><h2 style={{ marginBottom: 8 }}>{t("reqs.open")} <Count n={open.length} /></h2>{open.map(item)}{!open.length && <p className="muted sm">{t("reqs.noneOpen")}</p>}</section>}
          {done.length > 0 && <section className="panel"><h2 style={{ marginBottom: 8 }}>{t("reqs.done")}</h2>{shown.map(item)}{done.length > shown.length && <Link className="btn light block" href={`?${more}`} scroll={false}>{fill(t("crm.more"), { n: done.length - shown.length })}</Link>}</section>}
        </div>
      )}
    </>
  );
}

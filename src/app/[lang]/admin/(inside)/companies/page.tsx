import Link from "next/link";
import { plain } from "@/core/menu";
import { plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readCompanies } from "@/server/companies";
import { ShopsView } from "@/ui/CompanyParts";
import { Empty, Pill, STATUS_TONE, VenueLogo, WorkTitle } from "@/ui/kit";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ q?: string | string[]; only?: string | string[] }> };

/** Shops grouped by the business they belong to, with its owners. */
export default async function CompaniesPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams, q = typeof query.q === "string" ? query.q.trim() : "", many = query.only === "many", all = await readCompanies(me.id);
  const several = all.filter((c) => c.shops.length > 1).length, found = all.filter((c) => (!many || c.shops.length > 1) && c.words.includes(plain(q)));
  return (
    <>
      <WorkTitle title={t("shops.objects")} sub={t("firm.sub")}><ShopsView lang={lang} chosen="companies" /></WorkTitle>
      <SearchForm path="/companies" views={{ name: "only", label: t("firm.title"), chosen: many ? "many" : "", usual: "", options: [{ id: "", text: `${t("firm.all")} (${all.length})` }, { id: "many", text: `${t("firm.many")} (${several})` }] }}>
        <input className="input grow" type="search" name="q" defaultValue={q} placeholder={t("firm.search")} aria-label={t("firm.search")} />
      </SearchForm>
      {!found.length && <Empty title={t("firm.none")} text="" />}
      <div className="stack">
        {found.map((c) => (
          <section key={c.id} className="panel">
            <div className="panel-head wrap"><div><h2><Link href={`/companies/${c.id}`}>{c.name}</Link></h2><p>{t("firm.owner")}: {c.owners.map((o) => o.name).join(", ") || t("firm.noOwner")} · {plural(lang, c.shops.length, "shops")}</p>{c.twin && <Pill tone="amber">{t("firm.twin")}</Pill>}</div><Link className="btn light small" href={`/companies/${c.id}`} aria-label={`${t("firm.open")}: ${c.name}`}>{t("firm.open")}</Link></div>
            {c.shops.map((s) => <div key={s.id} className="list-line"><VenueLogo shop={s} small /><span className="grow"><Link className="link strong" href={`/shop/${s.slug}`}>{s.name}</Link><br /><small>{s.address}, {s.city}</small></span><Pill tone={STATUS_TONE[s.status]}>{t(`status.${s.status}` as TextKey)}</Pill></div>)}
          </section>
        ))}
      </div>
    </>
  );
}

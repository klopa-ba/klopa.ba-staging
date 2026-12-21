import { plain } from "@/core/menu";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { listAllAccounts } from "@/server/accounts";
import { AccountList, NewAdmin } from "@/ui/AdminAccounts";
import { Empty, WorkTitle } from "@/ui/kit";
import { SearchForm } from "@/ui/SearchForm";
import { Segment } from "@/ui/Segment";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ q?: string | string[]; only?: string | string[] }> };
const VIEWS = ["all", "owner", "staff", "admin", "off"] as const;

/** Everybody who can sign in: a new password, turning off, and one more Admin. Owners add their own staff. */
export default async function AllAccountsPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams, q = typeof query.q === "string" ? query.q.trim() : "", only = VIEWS.find((v) => v === query.only) ?? "all";
  const list = await listAllAccounts(me.id), wanted = plain(q);
  const fits = (v: string) => list.filter((a) => v === "all" || (v === "off" ? a.disabled : v === (a.role === "owner" || a.role === "admin" ? a.role : "staff")));
  const found = fits(only).filter((a) => !q || [a.name, a.username, ...a.shops].some((x) => plain(x).includes(wanted)));
  const link = (v: string) => `/accounts?${new URLSearchParams({ ...(q ? { q } : {}), ...(v === "all" ? {} : { only: v }) })}`;
  return (
    <>
      <WorkTitle title={t("accounts.title")} sub={t("accounts.allText")}><NewAdmin lang={lang} /></WorkTitle>
      <div className="filter-bar"><Segment label={t("accounts.title")} chosen={only} options={VIEWS.map((v) => ({ id: v, text: `${t(`accounts.view.${v}`)} (${fits(v).length})`, href: link(v) }))} /></div>
      <SearchForm path="/accounts">
        <input type="hidden" name="only" value={only === "all" ? "" : only} />
        <input className="input grow" type="search" name="q" defaultValue={q} placeholder={t("accounts.search")} aria-label={t("accounts.search")} />
      </SearchForm>
      {found.length ? <AccountList lang={lang} me={me.id} accounts={found} /> : <Empty title={t("accounts.none")} text="" />}
    </>
  );
}

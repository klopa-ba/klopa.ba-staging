import { formatMoney, plain } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { decideCustomerAction } from "@/server/actions";
import { readCustomers } from "@/server/customers";
import { ActionButton } from "@/ui/ActionButton";
import { Empty, Pill, WorkTitle } from "@/ui/kit";
import { SearchForm } from "@/ui/SearchForm";
import { Segment } from "@/ui/Segment";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ q?: string | string[]; only?: string | string[] }> };
const VIEWS = ["all", "reported", "risky", "blocked"] as const;

/** Customers with a profile and everybody who reserved or ordered by phone, by phone number. Klopa blocks a number in all shops, a shop only in its own. */
export default async function CustomersPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams, q = typeof query.q === "string" ? query.q.trim() : "", only = VIEWS.find((v) => v === query.only) ?? "all";
  const { limit, list } = await readCustomers(me.id), wanted = plain(q), digits = q.replace(/\D/g, "");
  const found = list.filter((c) => (only === "all" || c[only]) && (!q || plain(c.name).includes(wanted) || (digits !== "" && (c.key.includes(digits) || c.phone.replace(/\D/g, "").includes(digits)))));
  const link = (v: string) => `/customers?${new URLSearchParams({ ...(q ? { q } : {}), ...(v === "all" ? {} : { only: v }) })}`;
  return (
    <>
      <WorkTitle title={t("cust.title")} sub={fill(t("cust.sub"), { n: limit })} />
      <div className="filter-bar"><Segment label={t("cust.title")} chosen={only} options={VIEWS.map((v) => ({ id: v, text: `${t(`cust.${v}`)}${v === "reported" ? ` (${list.filter((c) => c.reported).length})` : ""}`, href: link(v) }))} /></div>
      <SearchForm path="/customers">
        <input type="hidden" name="only" value={only === "all" ? "" : only} />
        <input className="input grow" type="search" name="q" defaultValue={q} placeholder={t("cust.search")} aria-label={t("cust.search")} />
      </SearchForm>
      {!found.length ? <Empty title={t("cust.none")} text="" /> : (
        <div className="table-wrap"><table>
          <thead><tr><th>{t("book.name")}</th><th className="right">{t("cust.orders")}</th><th className="right">{t("cust.spent")}</th><th className="right">{t("cust.cancelled")}</th><th className="right">{t("cust.noshow")}</th><th className="right">{t("service.reservations")}</th><th>{t("admin.filter")}</th><th /></tr></thead>
          <tbody>
            {found.map((c) => {
              const fields = (decision: string) => ({ key: c.key, name: c.name, decision });
              return (
                <tr key={c.key}>
                  <td><strong>{c.name}</strong>{c.account && <> <Pill tone="blue">{t("cust.account")}</Pill></>}<small><span className="num">{c.phone}</span>{c.town && ` · ${c.town}`}</small>{c.inShops.map((b, i) => <small key={i}>{fill(t(b.reported ? "cust.reportedBy" : "cust.blockedBy"), { n: b.shop })}{b.note && `: „${b.note}“`}</small>)}</td>
                  <td className="right num">{c.orders}</td><td className="right num">{formatMoney(c.spent)}</td><td className="right num">{c.cancelled}</td><td className="right num">{c.noshow}</td><td className="right num">{c.bookings}{c.missed > 0 && <small>{t("cust.missed")}: {c.missed}</small>}</td>
                  <td>{c.blocked ? <Pill tone="red">{t("cust.blockedOne")}</Pill> : c.risky ? <Pill tone="amber">{t("cust.riskyOne")}</Pill> : <Pill tone="green">{t("cust.ok")}</Pill>}</td>
                  <td className="right"><div className="row wrap" style={{ justifyContent: "end" }}>
                    {c.reported && <ActionButton lang={lang} action={decideCustomerAction} fields={fields("leave")} label="cust.leave" about={c.name} look="light small" said="done.saved" />}
                    {c.blocked ? <ActionButton lang={lang} action={decideCustomerAction} fields={fields("unblock")} label="cust.unblock" about={c.name} look="light small" said="done.saved" />
                      : <ActionButton lang={lang} action={decideCustomerAction} fields={fields("block")} label="cust.block" about={c.name} look="danger small" said="done.saved" ask={{ title: fill(t("cust.blockTitle"), { n: c.name }), text: fill(t("cust.blockText"), { n: c.noshow }) }} />}
                  </div></td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      )}
    </>
  );
}

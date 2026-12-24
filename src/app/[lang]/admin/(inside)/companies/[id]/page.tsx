import Link from "next/link";
import { notFound } from "next/navigation";
import { plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readCompanies } from "@/server/companies";
import { Icon } from "@/ui/Icon";
import { Pill, STATUS_TONE, VenueLogo, WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person

/** One business: its owners and all of its shops. */
export default async function CompanyPage({ params }: { params: Promise<{ lang: Lang; id: string }> }) {
  const me = await requireAdmin(), { lang, id } = await params, t = translator(lang), c = (await readCompanies(me.id)).find((x) => x.id === id);
  if (!c) notFound();
  const bills = new Set(c.shops.filter((s) => s.company || s.jib).map((s) => `${s.company}|${s.jib}`)), day = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "bs", { dateStyle: "medium", timeZone: "Europe/Sarajevo" });
  return (
    <>
      <Link href="/companies" className="back"><Icon name="back" />{t("firm.title")}</Link>
      <WorkTitle title={c.name} sub={`${plural(lang, c.shops.length, "shops")}. ${t("crm.since")}: ${day.format(c.created)}`} />
      {c.twin && <p className="notice amber spaced">{t("firm.twinText")}</p>}
      <section className="panel spaced">
        <h2 style={{ marginBottom: 8 }}>{t("firm.owners")}</h2>
        {c.owners.map((o) => <div key={o.id} className="list-line"><span className="grow"><strong>{o.name}</strong><br /><small>{o.username}</small></span>{o.disabled && <Pill tone="red">{t("accounts.isOff")}</Pill>}</div>)}
        {!c.owners.length && <p className="muted sm">{t("firm.noOwner")}</p>}
        {c.others.length > 0 && <p className="notice more">{t("firm.others")} {c.others.map((x, i) => <span key={x.id}>{i > 0 && ", "}<Link className="link" href={`/companies/${x.id}`}>{x.name}</Link></span>)}. {t("firm.othersText")}</p>}
      </section>
      <section className="panel">
        <h2 style={{ marginBottom: 8 }}>{t("firm.shops")}</h2>
        {bills.size > 1 && <p className="notice amber">{t("firm.billsDiffer")}</p>}
        {!c.shops.length ? <p className="muted sm">{t("common.nothing")}</p> : <div className="table-wrap"><table>
          <thead><tr><th>{t("order.shop")}</th><th>{t("shops.services")}</th><th>{t("crm.billing")}</th><th>{t("admin.filter")}</th><th /></tr></thead>
          <tbody>{c.shops.map((s) => (
            <tr key={s.id}>
              <td><div className="row nowrap"><VenueLogo shop={s} small /><div><Link className="link strong" href={`/shop/${s.slug}`}>{s.name}</Link><small>{s.address}, {s.city}</small><small className="num">{s.phone}</small></div></div></td>
              <td>{s.services.map((x) => t(`service.${x}`)).join(", ")}<small>{t(s.listed ? "shops.listed" : "shops.link")}</small></td>
              <td>{s.company || <span className="muted">{t("data.missing")}</span>}{s.jib && <small className="num">{t("crm.jib")}: {s.jib}</small>}</td>
              <td><Pill tone={STATUS_TONE[s.status]}>{t(`status.${s.status}` as TextKey)}</Pill></td>
              <td className="right"><Link className="btn light small" href={`/shop/${s.slug}`} aria-label={`${t("admin.details")}: ${s.name}`}>{t("admin.details")}</Link></td>
            </tr>
          ))}</tbody>
        </table></div>}
      </section>
    </>
  );
}

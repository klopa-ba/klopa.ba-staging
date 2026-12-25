import Link from "next/link";
import { redirect } from "next/navigation";
import { roleIn } from "@/core/accounts";
import { plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireMember } from "@/server/access";
import { sharedInvoices } from "@/server/invoices";
import { listMyShops } from "@/server/my-shops";
import { readTogether } from "@/server/together";
import { InvoiceTable } from "@/ui/Bill";
import { Pill, STATUS_TONE, VenueLogo, WorkTitle } from "@/ui/kit";
import { TogetherView } from "@/ui/TogetherView";

export const instant = false; // private page: read fresh for each person

/** All shops of this person in one place, with their numbers together for the owner and the manager. A person with one shop goes straight into it. */
export default async function BusinessPage({ params, searchParams }: { params: Promise<{ lang: Lang }>; searchParams: Promise<{ shops?: string; days?: string }> }) {
  const me = await requireMember(), { lang } = await params, t = translator(lang), shops = await listMyShops(me.id);
  if (shops.length === 1) redirect(`/shop/${shops[0].slug}`);
  const [together, invoices] = await Promise.all([readTogether(me.id, await searchParams), sharedInvoices(me.id)]), several = new Set(invoices.map((i) => i.firm)).size > 1;
  /** A shared invoice opens in one of its shops that the owner still has. */
  const mine = invoices.filter((i) => i.together!.some((x) => shops.some((s) => s.id === x.id)));
  return (
    <>
      <WorkTitle title={t("shops.mine")} sub={`${plural(lang, shops.length, "shops")}. ${t("shops.mineText")}`} />
      {together && <TogetherView lang={lang} d={together} />}
      <section className="panel">
        {shops.map((s) => {
          const role = roleIn(me.roles, s);
          return (
            <div key={s.id} className="list-line wrap">
              <VenueLogo shop={s} small />
              <div className="grow" style={{ minWidth: 190 }}><Link className="link strong" href={`/shop/${s.slug}`}>{s.name}</Link><br /><small>{s.address}, {s.city}{role && `. ${t(`role.${role}`)}`}</small></div>
              <Pill tone={STATUS_TONE[s.status]}>{t(`status.${s.status}` as TextKey)}</Pill>
              {!s.listed && <Pill>{t("shops.link")}</Pill>}
              <Link className="btn light small" href={`/shop/${s.slug}/menu`}>{t("shop.menu")}</Link>
              <Link className="btn small" href={`/shop/${s.slug}`}>{t("nav.overview")}</Link>
            </div>
          );
        })}
      </section>
      {mine.length > 0 && <section className="panel" style={{ marginTop: 16 }}><div className="panel-head"><div><h2>{t("firm.invoices")}</h2><p>{t("firm.invoicesText")}</p></div></div><InvoiceTable lang={lang} list={mine} named={several} path={(i) => `/shop/${shops.find((s) => i.together!.some((x) => x.id === s.id))!.slug}/billing`} /></section>}
    </>
  );
}

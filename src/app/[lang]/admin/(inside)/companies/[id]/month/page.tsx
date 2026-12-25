import Link from "next/link";
import { notFound } from "next/navigation";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readCompanies } from "@/server/companies";
import { companyMonth } from "@/server/invoices";
import { InvoiceTable, MonthDoc } from "@/ui/Bill";
import { Icon } from "@/ui/Icon";
import { Empty, WorkTitle } from "@/ui/kit";
import { MonthPick, PrintInvoice } from "@/ui/PlanForms";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang; id: string }>; searchParams: Promise<{ month?: string | string[] }> };

/** What a company costs in one month, for all of its shops together. Always there and always up to date, whether the invoices are shared, separate or not made yet. */
export default async function CompanyMonthPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang, id } = await params, t = translator(lang), c = (await readCompanies(me.id)).find((x) => x.id === id), wanted = (await searchParams).month;
  if (!c) notFound();
  const m = await companyMonth(me.id, id, typeof wanted === "string" ? wanted : undefined);
  return (
    <>
      <Link className="back" href={`/companies/${id}`}><Icon name="back" />{c.name}</Link>
      <WorkTitle title={t("firm.month")} sub={t("firm.monthText")}>{m.shops.length > 0 && <PrintInvoice lang={lang} />}</WorkTitle>
      <MonthPick lang={lang} months={m.months} chosen={m.month} path={`/companies/${id}/month`} />
      {m.shops.length ? <MonthDoc lang={lang} data={m} /> : <Empty title={t("firm.monthNone")} text="" />}
      {m.invoices.length > 0 && <section className="panel" style={{ marginTop: 16, maxWidth: 820 }}><h2 style={{ marginBottom: 10 }}>{t("firm.monthInvoices")}</h2><InvoiceTable lang={lang} list={m.invoices} path="/invoices" named /></section>}
    </>
  );
}

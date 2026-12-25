import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { formatMoney } from "@/core/menu";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { deleteInvoiceAction, removeInvoiceLineAction, sendInvoiceAction, setInvoicePaidAction } from "@/server/actions";
import { readInvoice } from "@/server/invoices";
import { ActionButton } from "@/ui/ActionButton";
import { InvoiceDoc, InvoicePill } from "@/ui/Bill";
import { Icon } from "@/ui/Icon";
import { WorkTitle } from "@/ui/kit";
import { InvoiceLineForm, PrintInvoice } from "@/ui/PlanForms";

export const instant = false; // private page: read fresh for each person

/** One invoice. A draft can get more lines, a sent invoice can only be marked as paid. */
export default async function InvoicePage({ params }: { params: Promise<{ lang: Lang; id: string }> }) {
  const me = await requireAdmin(), { lang, id } = await params, t = translator(lang), i = z.uuid().safeParse(id).success ? await readInvoice(me.id, id) : null;
  if (!i) notFound();
  const draft = i.status === "draft";
  return (
    <>
      <Link className="back" href={`/invoices?month=${i.month}`}><Icon name="back" />{t("adm.invoices")}</Link>
      <WorkTitle title={`${t("inv.one")} ${i.no}`} sub={i.shop}>
        <InvoicePill lang={lang} status={i.shown} />
        {i.together ? <Link className="btn light" href={`/companies/${i.firm}`}>{t("firm.open")}</Link> : <Link className="btn light" href={`/shop/${i.slug}/package`}>{t("tab.package")}</Link>}
        <PrintInvoice lang={lang} />
        {draft && <><ActionButton lang={lang} action={deleteInvoiceAction} fields={{ id }} label="inv.delete" look="danger" ask={{ title: t("inv.deleteTitle"), text: t("inv.deleteText") }} /><ActionButton lang={lang} action={sendInvoiceAction} fields={{ id }} label="inv.send" icon="send" ask={{ title: `${t("inv.sendOneTitle")} ${i.shop}, ${formatMoney(i.sum.total)}`, text: t("inv.sendOneText"), look: "" }} /></>}
        {i.status === "sent" && <ActionButton lang={lang} action={setInvoicePaidAction} fields={{ id, paid: "true" }} label="inv.pay" look="green" />}
        {i.status === "paid" && <ActionButton lang={lang} action={setInvoicePaidAction} fields={{ id, paid: "false" }} label="inv.unpay" look="light" />}
      </WorkTitle>
      {i.missing && <p className="notice spaced">{t(i.together ? "inv.missingFirm" : "inv.missing")} <Link className="link" href={i.together ? `/companies/${i.firm}` : `/shop/${i.slug}/data`}>{t("dash.do")}</Link></p>}
      {i.ownMissing && <p className="notice spaced">{t("inv.ownMissing")} <Link className="link" href="/settings">{t("dash.do")}</Link></p>}
      <InvoiceDoc lang={lang} invoice={i} beside={draft ? (l, n) => l.kind === "manual" && <ActionButton lang={lang} action={removeInvoiceLineAction} fields={{ id, n: String(n), was: l.text }} label="inv.deleteLine" about={l.text} icon="trash" small /> : undefined} />
      {draft && <InvoiceLineForm lang={lang} id={id} shops={i.together} />}
    </>
  );
}

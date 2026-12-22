import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import type { Lang } from "@/i18n/texts";
import { readInvoice } from "@/server/invoices";
import { openShop, type ShopProps } from "@/server/shop-page";
import { InvoiceDoc, InvoicePill } from "@/ui/Bill";
import { Icon } from "@/ui/Icon";
import { WorkTitle } from "@/ui/kit";
import { PrintInvoice } from "@/ui/PlanForms";

export const instant = false; // private page: read fresh for each person

type Props = Omit<ShopProps, "params"> & { params: Promise<{ lang: Lang; slug: string; id: string }> };

/** One invoice from Klopa, to read and print. A draft does not exist for the shop. */
export default async function ShopInvoicePage(props: Props) {
  const { me, lang, t, shop, role, base } = await openShop(props, true), { id } = await props.params;
  if (role !== "owner") redirect(base);
  const i = z.uuid().safeParse(id).success ? await readInvoice(me.id, id, shop.id) : null;
  if (!i?.sent) notFound();
  return (
    <>
      <Link className="back" href={`${base}/billing`}><Icon name="back" />{t("biz.billing")}</Link>
      <WorkTitle title={`${t("inv.one")} ${i.no}`}><InvoicePill lang={lang} status={i.shown} /><PrintInvoice lang={lang} /></WorkTitle>
      <InvoiceDoc lang={lang} invoice={i} />
    </>
  );
}

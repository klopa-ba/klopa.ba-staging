import Link from "next/link";
import { orderNo } from "@/core/orders";
import { COMPLAINT_STATUS } from "@/core/reviews";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readComplaints } from "@/server/reviews";
import { COMPLAINT_TONE, Empty, Pill, WorkTitle } from "@/ui/kit";
import { dateText } from "@/ui/order-text";
import { ComplaintDetails } from "@/ui/Reviews";
import { Segment } from "@/ui/Segment";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ only?: string | string[] }> };

/** What customers reported about their orders. The answer stands beside the order of the customer. */
export default async function ComplaintsPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), wanted = (await searchParams).only, only = COMPLAINT_STATUS.find((s) => s === wanted), list = await readComplaints(me.id, only);
  return (
    <>
      <WorkTitle title={t("adm.complaints")} sub={t("complaint.sub")} />
      <div className="filter-bar"><Segment label={t("adm.complaints")} chosen={only ?? "all"} options={[{ id: "all", text: t("cust.all"), href: "/complaints" }, ...COMPLAINT_STATUS.map((s) => ({ id: s, text: t(`complaint.status.${s}`), href: `/complaints?only=${s}` }))]} /></div>
      {!list.length ? <Empty title={t("complaint.none")} text="" /> : (
        <div className="table-wrap"><table>
          <thead><tr><th>{t("order.date")}</th><th>{t("complaint.subject")}</th><th>{t("order.shop")}</th><th>{t("order.guest")}</th><th>{t("order.no")}</th><th>{t("admin.filter")}</th><th /></tr></thead>
          <tbody>{list.map((c) => (
            <tr key={c.id}>
              <td className="num">{dateText(c.at)}</td><td><strong>{t(`complaint.${c.subject}`)}</strong><small>{c.text.length > 60 ? `${c.text.slice(0, 58)}…` : c.text}</small></td>
              <td>{c.shop}</td><td>{c.name}</td><td><Link className="link" href={`/orders?${new URLSearchParams({ q: orderNo(c.number), shop: c.slug, days: "0" })}`}>{orderNo(c.number)}</Link></td>
              <td><Pill tone={COMPLAINT_TONE[c.status]}>{t(`complaint.status.${c.status}`)}</Pill></td><td className="right"><ComplaintDetails lang={lang} complaint={c} number={orderNo(c.number)} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}

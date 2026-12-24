import Link from "next/link";
import { CASE_STATUS } from "@/core/cases";
import { orderNo } from "@/core/orders";
import { readComplaints } from "@/server/cases";
import { openShop, type ShopProps } from "@/server/shop-page";
import { CaseButtons, CaseItem, topicText } from "@/ui/CaseItem";
import { Empty, WorkTitle } from "@/ui/kit";
import { channelText } from "@/ui/Reports";
import { clock } from "@/ui/RequestHistory";
import type { Channel } from "@/core/orders";
import { Segment } from "@/ui/Segment";

export const instant = false; // private page: read fresh for each person

/** Problems that customers reported about their orders in this shop. The owner and manager answer. Admin only looks. */
export default async function ShopComplaintsPage(props: ShopProps) {
  const { me, lang, t, shop, role, base } = await openShop(props, true), wanted = (await props.searchParams)?.only, only = CASE_STATUS.find((s) => s === wanted), { list, counts } = await readComplaints(me.id, shop.id, only), when = clock(lang), path = `${base}/complaints`, may = Boolean(role) && !props.as;
  return (
    <>
      <WorkTitle title={t("biz.complaints")} sub={t("biz.complaintsSub")} />
      <div className="filter-bar"><Segment label={t("admin.filter")} chosen={only ?? "all"} options={[{ id: "all", text: t("case.all"), href: path }, ...CASE_STATUS.map((s) => ({ id: s, text: t(`case.view.${s}`), href: `${path}?only=${s}`, n: s === "resolved" ? 0 : counts[s] }))]} /></div>
      {!may && <p className="notice spaced">{t("complaint.adminLooks")}</p>}
      {!list.length ? <Empty title={t("complaint.none")} text={t(only ? "case.noneHere" : "complaint.noneText")} /> : (
        <section className="panel">{list.map((c) => (
          <CaseItem key={c.id} lang={lang} title={topicText(lang, c.subject, false)} about={<>{orderNo(c.number)} · <span className="num">{when.format(c.at)}</span></>} text={c.text} status={c.status} steps={c.steps} noSteps={c.status === "open" ? undefined : t("complaint.oldKlopa")} rows={[
            ["case.order", <Link key="order" className="link" href={`${base}/history?q=${orderNo(c.number)}&days=0`}>{orderNo(c.number)}, {channelText(lang, c.channel as Channel)}</Link>],
            c.name !== "" && ["order.guest", c.name],
            c.resolution !== "" && ["case.lastAnswer", <span key="answer" className="wrap-text">{c.resolution}</span>],
          ]}>{may && <CaseButtons lang={lang} id={c.id} status={c.status} about={`${topicText(lang, c.subject, false)}, ${orderNo(c.number)}`} />}</CaseItem>
        ))}</section>
      )}
    </>
  );
}

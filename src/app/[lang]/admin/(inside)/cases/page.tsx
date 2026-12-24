import Link from "next/link";
import { CASE_STATUS } from "@/core/cases";
import { orderNo } from "@/core/orders";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readCases } from "@/server/cases";
import { CaseButtons, CaseItem, topicText } from "@/ui/CaseItem";
import { Empty, WorkTitle } from "@/ui/kit";
import { answerText, clock } from "@/ui/RequestHistory";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** What shops and customers report to Klopa. Admin takes it, answers and closes it. */
export default async function CasesPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams, when = clock(lang);
  const status = CASE_STATUS.find((s) => s === query.only), source = (["shop", "customer"] as const).find((s) => s === query.from), mine = query.who === "me", { list, counts } = await readCases(me.id, { status, source, mine });
  return (
    <>
      <WorkTitle title={t("case.title")} sub={t("case.sub")} />
      <SearchForm path="/cases" views={{ name: "only", label: t("admin.filter"), chosen: status ?? "all", usual: "all", place: "first", options: [{ id: "all", text: t("case.all") }, ...CASE_STATUS.map((s) => ({ id: s, text: `${t(`case.view.${s}`)} (${counts[s]})` }))] }}>
        <select key={`f${source}`} className="input" name="from" aria-label={t("case.sender")} defaultValue={source ?? ""}><option value="">{t("case.fromAll")}</option><option value="shop">{t("case.fromShop")}</option><option value="customer">{t("case.fromCustomer")}</option></select>
        <select key={`w${mine}`} className="input" name="who" aria-label={t("contact.takenBy")} defaultValue={mine ? "me" : ""}><option value="">{t("case.anyAdmin")}</option><option value="me">{t("case.mine")}</option></select>
      </SearchForm>
      {!list.length ? <Empty title={t("complaint.none")} text={t(status || source || mine ? "case.noneHere" : "case.noneText")} /> : (
        <section className="panel">{list.map((c) => {
          const title = topicText(lang, c.topic, true), last = c.steps.findLast((s) => s.step === "done");
          return (
            <CaseItem key={c.id} lang={lang} title={title} about={<>{c.source === "shop" ? c.shop : t("case.customer")} · <span className="num">{when.format(c.at)}</span></>} text={c.text} status={c.status} steps={c.steps} rows={[
              ["case.sender", <>{c.sender || t("req.unknown")}, {t(c.source === "shop" ? "case.ofShop" : "case.customer").toLowerCase()}{(c.phone ?? c.shopPhone) && <><br /><small className="num">{c.source === "shop" ? c.shopPhone : c.phone}</small></>}</>],
              c.shop !== null && ["order.shop", <Link key="shop" className="link" href={`/shop/${c.slug}`}>{c.shop}</Link>],
              c.number !== null && ["case.order", <Link key="order" className="link" href={`/orders?${new URLSearchParams({ q: orderNo(c.number), shop: c.slug!, days: "0" })}`}>{orderNo(c.number)}</Link>],
              c.topic === "outside" && ["case.secret", t("case.secretText")],
              ["contact.takenBy", c.takenBy ?? t("contact.nobody")],
              c.resolution !== "" && c.status !== "resolved" && ["case.lastAnswer", <span key="answer" className="wrap-text">{c.resolution}</span>],
              c.answered_at !== null && ["contact.outcome", answerText(lang, <span className="wrap-text">{c.resolution}</span>, last?.at ?? c.answered_at)],
            ]}><CaseButtons lang={lang} id={c.id} status={c.status} about={title} klopa mine={c.mine} /></CaseItem>
          );
        })}</section>
      )}
    </>
  );
}

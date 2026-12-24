import { SPAN_DAYS } from "@/core/cases";
import { dayPlus } from "@/core/hours";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readQuality } from "@/server/cases";
import { Empty, WorkTitle } from "@/ui/kit";
import { QualityBody } from "@/ui/QualityView";
import { longDay } from "@/ui/Reports";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** How often customers complain about each shop. Admin only looks: the shops answer. */
export default async function ComplaintsPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams, days = SPAN_DAYS.find((d) => String(d) === query.days) ?? 30;
  const q = await readQuality(me.id, days, typeof query.shop === "string" ? query.shop : ""), { choice, span } = q;
  return (
    <>
      <WorkTitle title={t("adm.complaints")} sub={`${longDay(span.from)} – ${longDay(dayPlus(span.to, -1))} ${choice.name ? `${choice.name}. ` : ""}${t("complaint.sub")}`} />
      <SearchForm path="/complaints" views={{ name: "days", label: t("loy.period"), chosen: String(days), usual: "30", place: "first", options: SPAN_DAYS.map((d) => ({ id: String(d), text: t(`qual.days${d}`) })) }}>
        <select key={choice.shop} className="input" name="shop" aria-label={t("order.shop")} defaultValue={choice.shop}><option value="">{t("net.allShops")}</option>{choice.shops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
      </SearchForm>
      {q.shops.length ? <QualityBody lang={lang} q={q} /> : <Empty title={t("complaint.none")} text={t("qual.none")} />}
    </>
  );
}

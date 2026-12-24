import { dayPlus } from "@/core/hours";
import { REPORT_DAYS } from "@/core/reports";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { readNetwork } from "@/server/network";
import { Empty, WorkTitle } from "@/ui/kit";
import { NetworkBody } from "@/ui/NetworkView";
import { longDay } from "@/ui/Reports";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Orders, money and dishes of all shops together, and of each company or shop. */
export default async function NetworkPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), query = await searchParams, text = (x: unknown) => (typeof x === "string" ? x : "");
  const days = REPORT_DAYS.find((d) => String(d) === query.days) ?? 7, firms = query.by === "firm", r = await readNetwork(me.id, days, { firm: text(query.firm), shop: text(query.shop) }), { from, to } = r.period, { choice } = r;
  return (
    <>
      <WorkTitle title={t("net.title")} sub={`${days === 1 ? longDay(from) : `${longDay(from)} – ${longDay(dayPlus(to, -1))}`} ${choice.name ? `${choice.name}.` : t("net.sub")} ${t("tog.noToday")}`} />
      <SearchForm path="/reports" views={{ name: "days", label: t("loy.period"), chosen: String(days), usual: "7", place: "first", options: REPORT_DAYS.map((d) => ({ id: String(d), text: t(`rep.days${d}`) })) }}>
        <select key={`v${firms}`} className="input" name="by" aria-label={t("net.view")} defaultValue={firms ? "firm" : ""}><option value="">{t("net.byShop")}</option><option value="firm">{t("net.byFirm")}</option></select>
        <select key={`f${choice.firm}`} className="input" name="firm" aria-label={t("admin.business")} defaultValue={choice.firm}><option value="">{t("net.allFirms")}</option>{choice.firms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
        <select key={`s${choice.firm}${choice.shop}`} className="input" name="shop" aria-label={t("order.shop")} defaultValue={choice.shop}><option value="">{t("net.allShops")}</option>{choice.shops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
      </SearchForm>
      {r.shops.length ? <NetworkBody lang={lang} r={r} firms={firms} days={days} /> : <Empty title={t("rep.noneTitle")} text={t("net.none")} pic="coffee" />}
    </>
  );
}

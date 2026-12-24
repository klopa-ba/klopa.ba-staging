import { openZones } from "@/core/delivery";
import { readFunctions } from "@/server/billing";
import { readCodeUses, readPromotions } from "@/server/codes";
import { getArea } from "@/server/delivery";
import { getStaffProgram } from "@/server/loyalty";
import { getDaily, getMenu } from "@/server/menu";
import { openShop, type ShopProps } from "@/server/shop-page";
import { CodeUsesView, USE_DAYS } from "@/ui/CodeUses";
import { FunctionOff } from "@/ui/FunctionOff";
import { WorkTitle } from "@/ui/kit";
import { Offers } from "@/ui/Offers";
import { Segment } from "@/ui/Segment";

export const instant = false; // private page: read fresh for each person

/** Promo codes, the message on the page of the shop, and everything else that is cheaper. Only for the owner and manager. */
export default async function PromotionsPage(props: ShopProps) {
  const { me, lang, t, shop, role, base, klopa } = await openShop(props, true);
  const functions = await readFunctions(me.id, shop.id);
  if (!klopa && !functions.promotions) return <FunctionOff lang={lang} me={me.id} branch={shop.id} name="promotions" owner={role === "owner"} canAsk={!props.as} base={base} />;
  const query = await props.searchParams, uses = query?.view === "uses", path = `${base}/promotions`;
  const head = <WorkTitle title={t("biz.promotions")} sub={t(uses ? "uses.sub" : "offer.sub")}><Segment label={t("biz.promotions")} chosen={uses ? "uses" : ""} options={[{ id: "", text: t("uses.offers"), href: path }, { id: "uses", text: t("uses.title"), href: `${path}?view=uses` }]} /></WorkTitle>;
  if (uses) {
    const days = USE_DAYS.find((d) => String(d) === query?.days) ?? 30;
    return <>{head}<CodeUsesView lang={lang} base={base} days={days} d={await readCodeUses(me.id, shop.id, days, typeof query?.code === "string" ? query.code : "")} /></>;
  }
  const [data, area, menu, daily, program] = await Promise.all([readPromotions(me.id, shop.id), getArea(me.id, shop.id), getMenu(me.id, shop.id), getDaily(me.id, shop.id), getStaffProgram(me.id, shop.id)]);
  return (
    <>
      {head}
      <Offers lang={lang} program={program} loyalty={functions.loyalty && !klopa} branch={shop.id} base={base} data={data} free={shop.services.includes("delivery") ? openZones(area).filter((z) => z.free !== null) : null} dishes={[...menu.flatMap((c) => c.dishes), ...daily].filter((d) => d.old_price || d.recommended)} />
    </>
  );
}

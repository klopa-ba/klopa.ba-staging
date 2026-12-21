import { formatMoney, plain } from "@/core/menu";
import { orderSearch } from "@/core/order-input";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { listMyShops } from "@/server/my-shops";
import { searchOrders } from "@/server/orders";
import { listTowns } from "@/server/overview";
import { OrderList } from "@/ui/History";
import { WorkTitle } from "@/ui/kit";

export const instant = false; // private page: read fresh for each person
type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[]>> };

/** The orders of all shops. Admin only reads them here. */
export default async function AllOrdersPage({ params, searchParams }: Props) {
  const me = await requireAdmin(), { lang } = await params, t = translator(lang), find = orderSearch.parse(await searchParams);
  const [found, shops, towns] = await Promise.all([searchOrders(me.id, null, find, plain(find.q)), listMyShops(me.id), listTowns(me.id)]);
  return (
    <>
      <WorkTitle title={t("nav.orders")} sub={`${plural(lang, found!.n, "orders")}. ${fill(t("hist.value"), { n: formatMoney(found!.value) })}`} />
      <OrderList lang={lang} path="/orders" find={find} found={found!} admin>
        <select className="input" name="city" defaultValue={find.city} aria-label={t("admin.city")}><option value="">{t("home.allTowns")}</option>{towns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="input" name="shop" defaultValue={find.shop} aria-label={t("order.shop")}><option value="">{t("shops.objects")}</option>{shops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
      </OrderList>
    </>
  );
}

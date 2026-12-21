import { Suspense } from "react";
import { connection } from "next/server";
import { localTime } from "@/core/hours";
import { translator, type Lang } from "@/i18n/texts";
import { tableState } from "@/server/guest-orders";
import { getGuestShop } from "@/server/guest-shop";
import { CartView } from "@/ui/CartView";
import { SiteFrame } from "@/ui/frames";

export const instant = false; // the prices of this moment

export default async function CartPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return <Suspense fallback={<p className="page muted" role="status">{translator(lang)("app.loading")}</p>}><Cart lang={lang} /></Suspense>;
}

async function Cart({ lang }: { lang: Lang }) {
  await connection();
  const state = await tableState(), shop = state && (await getGuestShop(state.slug, lang)), { weekday } = localTime(new Date());
  const table = state && shop ? { state, shop: { slug: shop.slug, name: shop.name, color: shop.cover_color, groups: shop.groups, table: true }, dishes: [...shop.menu.flatMap((c) => c.dishes), ...shop.daily.filter((d) => d.weekdays!.includes(weekday))] } : null;
  return <SiteFrame lang={lang} alone={shop ? !shop.listed : false} elsewhere><title>{translator(lang)("cart.title")}</title><CartView lang={lang} table={table} /></SiteFrame>;
}

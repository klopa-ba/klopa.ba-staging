import { Suspense } from "react";
import { connection } from "next/server";
import { localTime } from "@/core/hours";
import { translator, type Lang } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { readOffers } from "@/server/codes";
import { orderingNow } from "@/server/customer-orders";
import { tableState } from "@/server/guest-orders";
import { getProgram, myCard } from "@/server/loyalty";
import { getGuestShop } from "@/server/guest-shop";
import { CartView, type CartShop } from "@/ui/CartView";
import { SiteFrame } from "@/ui/frames";

export const instant = false; // the prices of this moment
type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ shop?: string | string[] }> };

export default async function CartPage({ params, searchParams }: Props) {
  const lang = (await params).lang as Lang;
  return <Suspense fallback={<p className="page muted" role="status">{translator(lang)("app.loading")}</p>}><Cart lang={lang} searchParams={searchParams} /></Suspense>;
}

/** The cart itself is in the browser. The address says which shop it belongs to; at a table the shop is known anyway. */
async function Cart({ lang, searchParams }: { lang: Lang; searchParams: Props["searchParams"] }) {
  await connection();
  const [state, me, query] = await Promise.all([tableState(), getCustomer(), searchParams]), slug = typeof query.shop === "string" ? query.shop.slice(0, 60) : state?.slug;
  const shop = slug ? await getGuestShop(slug, lang) : null, { weekday } = localTime(new Date()), ready = me?.ready ? me : null, program = shop ? await getProgram(shop.id) : null;
  const here: CartShop | null = shop ? {
    shop: { slug: shop.slug, name: shop.name, color: shop.cover_color, groups: shop.groups, how: state?.slug === shop.slug ? "tables" : "online" },
    dishes: [...shop.menu.flatMap((c) => c.dishes), ...shop.daily.filter((d) => d.weekdays!.includes(weekday))], place: `${shop.address}, ${shop.city}`,
    table: state?.slug === shop.slug ? state : null, online: await orderingNow(shop, ready), codes: (await readOffers(shop.id)).on, loyalty: program && { program, card: ready && (await myCard(ready.id, shop.id)) },
  } : null;
  return <SiteFrame lang={lang} alone={shop ? !shop.listed : false} at="cart"><title>{translator(lang)("cart.title")}</title><CartView lang={lang} asked={slug ?? ""} here={here} me={ready && { name: ready.name, phone: ready.phone }} half={me?.half} /></SiteFrame>;
}

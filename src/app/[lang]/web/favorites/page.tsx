import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { readFind } from "@/core/find";
import { openUntil } from "@/core/hours";
import { translator, type Lang } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { myFavourites } from "@/server/customer";
import { myAddresses } from "@/server/delivery";
import { searchShops } from "@/server/shops";
import { SiteFrame } from "@/ui/frames";
import { Empty } from "@/ui/kit";
import { SignInButton } from "@/ui/SignIn";
import { VenueCard } from "@/ui/VenueCard";

export const instant = false; // private page: read fresh for each person

export default async function FavouritesPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang, t = translator(lang);
  return (
    <SiteFrame lang={lang} at="favorites">
      <title>{t("nav.favorites")}</title>
      <div className="page"><h1 className="page-title">{t("nav.favorites")}</h1><Suspense fallback={<p className="muted" role="status">{t("app.loading")}</p>}><List lang={lang} /></Suspense></div>
    </SiteFrame>
  );
}
async function List({ lang }: { lang: Lang }) {
  await connection();
  const t = translator(lang), me = await getCustomer(), my = me?.ready ? me.id : undefined, [hearts, addresses] = await Promise.all([myFavourites(my), myAddresses(my)]), now = new Date();
  const shops = hearts.size ? (await searchShops(readFind({ town: "all" }, undefined), addresses)).shops.filter((s) => hearts.has(s.id)) : [];
  if (!shops.length) return <Empty title={t("fav.noneTitle")} text={t("fav.noneText")} pic="cake">{me?.ready ? <Link className="btn" href="/">{t("cart.browse")}</Link> : <SignInButton lang={lang} half={me?.half} />}</Empty>;
  return <div className="venue-grid">{shops.map((s) => <VenueCard key={s.id} lang={lang} shop={{ ...s, until: openUntil(s.hours, s.closedDays, now) }} viewer={{ hearts, guest: false }} />)}</div>;
}

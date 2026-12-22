import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { countFilters, readFind, sortShops } from "@/core/find";
import { AD_ROWS } from "@/core/marketing";
import { isOpen } from "@/core/orders";
import { trackKey } from "@/core/pickup";
import { openUntil } from "@/core/hours";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { myFavourites } from "@/server/customer";
import { myOrders } from "@/server/customer-orders";
import { myAddresses } from "@/server/delivery";
import { readFront } from "@/server/marketing";
import { searchShops } from "@/server/shops";
import { SiteFrame } from "@/ui/frames";
import { Highlights, placed } from "@/ui/Highlights";
import { HomeSearch } from "@/ui/HomeSearch";
import { Empty, say } from "@/ui/kit";
import { VenueCard } from "@/ui/VenueCard";

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function HomePage({ params, searchParams }: Props) {
  const { lang } = await params;
  return <SiteFrame lang={lang} at="home"><div className="page"><Suspense fallback={<p className="muted" role="status">{translator(lang)("app.loading")}</p>}><Home lang={lang} searchParams={searchParams} /></Suspense></div></SiteFrame>;
}

const MAX = 6; // shops of one town, before a town is chosen

async function Home({ lang, searchParams }: { lang: Lang; searchParams: Props["searchParams"] }) {
  await connection(); // "open now" needs the time of this visit
  const params = await searchParams, saved = (await cookies()).get("klopa_town")?.value, t = translator(lang), now = new Date();
  const me = await getCustomer(), my = me?.ready ? me.id : undefined, addresses = await myAddresses(my), home = addresses[0];
  // The address in use decides the town. Without one the visitor chooses a town, or sees them all.
  let find = home ? { ...readFind(params, saved), town: home.city } : readFind(params, saved), result = await searchShops(find, addresses);
  // The remembered town may not exist any more.
  if (!home && find.town && !result.towns.some((x) => x.id === find.town)) result = await searchShops((find = { ...find, town: "" }));

  const viewer = { hearts: await myFavourites(my), guest: !me?.ready, half: me?.half };
  find = result.find; // without the filters that Admin switched off
  const filtered = Boolean(find.q || find.types.length || find.foods.length || countFilters(find)), town = home ? { id: home.city, name: home.town } : result.towns.find((x) => x.id === find.town);
  // Open shops first, then the order that the guest chose.
  const shops = sortShops(result.shops.map((s) => ({ ...s, until: openUntil(s.hours, s.closedDays, now) })), find.sort);
  const chosen = [...result.foods.filter((x) => x.on).map((x) => say(lang, x)), ...result.types.filter((x) => x.on).map((x) => (lang === "en" ? x.many_en : x.many_bs) || say(lang, x))].join(", ");
  // A full load, so that the text field is empty too.
  const clear = <a href={`/?town=${find.town || "all"}`} className="link">{t("home.clear")}</a>;
  const grid = (list: typeof shops) => <div className="venue-grid">{list.map((s) => <VenueCard key={s.id} lang={lang} shop={s} viewer={viewer} far={Boolean(find.dist) || find.sort === "near"} free={find.free} promo={find.promo} />)}</div>;
  const front = filtered ? null : await readFront(town?.id ?? "");
  const live = my ? (await myOrders(my)).find((o) => isOpen(o.status)) : undefined;
  return (
   <>
    {live && <Link className="notice green row between" style={{ marginBottom: 16 }} href={`/order/${live.id}`}><span><strong>{fill(t("home.live"), { n: live.shop.name })}</strong> {t(`track.now.${trackKey(live)}` as TextKey)}</span><span className="link">{t("home.track")}</span></Link>}
    <HomeSearch lang={lang} find={find} text={typeof params.q === "string" ? params.q : ""} count={shops.length} addresses={addresses} signedIn={Boolean(my)} towns={result.towns} services={result.services} off={result.off} cuisines={result.cuisines.map((x) => ({ id: x.id, text: say(lang, x) }))}
      types={result.types.map((x) => ({ id: x.id, art: x.art, text: (lang === "en" ? x.many_en : x.many_bs) || say(lang, x) }))}
      foods={result.foods.map((x) => ({ id: x.id, art: x.art, text: say(lang, x), hint: lang === "en" ? x.hint_en : x.hint_bs }))}>
      {front && !town && front.at && (front.banners.length > 0 || AD_ROWS.some((k) => placed(shops, k, front.at).length > 0)) && <p className="town-lead"><span><strong>{fill(t("town.lead"), { n: result.towns.find((x) => x.id === front.at)?.name ?? "" })}</strong> <span className="muted">{t("town.leadText")}</span></span></p>}
      {front && <Highlights lang={lang} front={front} shops={shops} />}
      {!filtered && !town ? result.towns.map((x) => ({ ...x, shops: shops.filter((s) => s.city_id === x.id) })).filter((x) => x.shops.length).sort((a, b) => Number(b.id === front?.at) - Number(a.id === front?.at)).map((x) => (
        <section key={x.id} className="section">
          <div className="section-head"><h2>{fill(t("home.townShops"), { n: x.name })}</h2><Link className="link" href={`/?town=${x.id}`}>{x.shops.length > MAX ? fill(t("home.allOf"), { n: x.shops.length }) : t("home.onlyTown")}</Link></div>
          {grid(x.shops.slice(0, MAX))}
        </section>
      )) : (
        <section className="section">
          <div className="section-head"><h2>{filtered ? `${chosen || t("home.results")} · ${plural(lang, shops.length, "shops")}` : fill(t("home.townShops"), { n: town!.name })}</h2>{filtered && clear}</div>
          {shops.length ? grid(shops) : filtered ? <Empty title={t("home.nothing")} text={t(home ? "town.none" : "home.nothingText")}>{clear}</Empty> : <Empty title={fill(t("home.townSoon"), { n: town!.name })} text={t("home.townSoonText")}>{!home && <Link className="btn light" href="/?town=all">{t("home.allTowns")}</Link>}</Empty>}
        </section>
      )}
    </HomeSearch>
   </>
  );
}

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { localTime, openUntil, WEEK } from "@/core/hours";
import { currentIn, freeFrom, lowestFee, lowestMin, openRings, zoneAt } from "@/core/delivery";
import { takesOrders } from "@/core/find";
import { inVenue, isOn } from "@/core/loyalty";
import { formatMoney } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { worksFor } from "@/core/codes";
import { readOffers } from "@/server/codes";
import { myFavourites } from "@/server/customer";
import { delivers, myAddresses } from "@/server/delivery";
import { guestBox } from "@/server/guest-bookings";
import { tableState } from "@/server/guest-orders";
import { getGuestShop } from "@/server/guest-shop";
import { getProgram, myCard } from "@/server/loyalty";
import { readShopReviews } from "@/server/reviews";
import { CopyLink } from "@/ui/CopyLink";
import { LangPick } from "@/ui/LangPick";
import { SiteFrame } from "@/ui/frames";
import { BookBox } from "@/ui/GuestBookings";
import { Heart } from "@/ui/Heart";
import { Icon } from "@/ui/Icon";
import { Cover, Pill, StarRow, Stars, VenueLogo } from "@/ui/kit";
import { MenuSeen } from "@/ui/MenuSeen";
import { MenuView } from "@/ui/MenuView";
import { dateText } from "@/ui/order-text";
import { OfferStrip } from "@/ui/Promos";
import { SignInButton } from "@/ui/SignIn";
import { StampCard, StampInvite } from "@/ui/StampCard";
import { TableBar } from "@/ui/TableBar";
import type { Way } from "@/ui/WayPicker";
import { ZoneTable } from "@/ui/Zones";
import { ZonesMap } from "@/ui/ZonesMap";

type Props = { params: Promise<{ lang: string; slug: string }> };
export const instant = false; // read on every visit, so guests never see an old price

/** What a guest sees after scanning the QR code. */
export default async function GuestShopPage({ params }: Props) {
  const lang = (await params).lang as Lang;
  return <Suspense fallback={<p className="page muted" role="status">{translator(lang)("app.loading")}</p>}><Shop lang={lang} params={params} /></Suspense>;
}

async function Shop({ lang, params }: Props & { lang: Lang }) {
  await connection();
  const t = translator(lang), shop = await getGuestShop((await params).slug, lang);
  if (!shop) notFound();
  const [box, table, me] = await Promise.all([guestBox(shop.slug), tableState(shop.slug), getCustomer()]), [hearts, reviews, offers, program, card] = await Promise.all([myFavourites(me?.ready ? me.id : undefined), readShopReviews(shop.id), readOffers(shop.id), getProgram(shop.id), me?.ready ? myCard(me.id, shop.id) : null]), pickup = shop.services.includes("pickup"), now = new Date(), { weekday, day } = localTime(now), until = openUntil(shop.hours, shop.closedDays.map((c) => c.day), now);
  // The address in the town of this shop decides what a delivery costs.
  const rides = delivers(shop.services, shop.area), online = !table && (pickup || rides), mine = await myAddresses(me?.ready ? me.id : undefined), here = currentIn(mine, shop.city_id), zone = rides ? zoneAt(shop.area, here?.at) : null, free = zone ? zone.free : freeFrom(shop.area);
  const ways: Way[] = [...(rides ? ["delivery" as const] : []), ...(pickup ? ["pickup" as const] : [])], off = ways.filter((w) => shop.paused.includes(w));
  const today = shop.closedDays.some((c) => c.day === day) ? undefined : shop.hours.find((h) => h.weekday === weekday), phone = shop.phone.replace(/[^+0-9]/g, "");
  const loyal = program && (table ? inVenue(program) : isOn(program, shop.services)) ? (me?.ready ? <StampCard lang={lang} shop={{ name: shop.name, color: shop.color }} program={program} card={card} /> : <StampInvite lang={lang} color={shop.color} program={program}><SignInButton link lang={lang} half={me?.half} /></StampInvite>) : null;
  return (
    <SiteFrame lang={lang} alone={!shop.listed} at="home">
      <title>{shop.name}</title>
      {shop.menu.length + shop.daily.length > 0 && <MenuSeen slug={shop.slug} table={Boolean(table)} />}
      <div className="page">
        {shop.listed && <Link className="back" href="/"><Icon name="back" />{t("venue.all")}</Link>}
        <div className="venue-hero"><Cover shop={shop} size="large" /></div>
        <div className="venue-top">
          <div className="row between"><VenueLogo shop={shop} /><div className="row" style={{ alignSelf: "end" }}><CopyLink lang={lang} link={`/shop/${shop.slug}`} look="icon-btn" />{shop.listed && <Heart lang={lang} shop={{ slug: shop.slug, name: shop.name }} on={hearts.has(shop.id)} guest={!me?.ready} half={me?.half} />}</div></div>
          <div className="stack tight">
            <div className="row wrap"><h1>{shop.name}</h1><Pill tone={until ? "green" : "red"}>{until ? `${t("hours.openNow")} ${until}` : t("venue.closed")}</Pill>{shop.featured && <Pill tone="amber">★ {t("venue.featured")}</Pill>}</div>
            <p>{lang === "en" ? shop.description_en || shop.description_bs : shop.description_bs}</p>
            <div className="meta">
              {(takesOrders(shop) || reviews.rating.n > 0) && <Stars lang={lang} rating={reviews.rating} />}
              <span><Icon name="pin" />{shop.address}, {shop.city}</span>
              <span><Icon name="phone" /><a href={`tel:${phone}`}>{shop.phone}</a></span>
              {([["Instagram", shop.instagram], ["Facebook", shop.facebook]] as const).map(([site, name]) => name && <span key={site}><Icon name="link" /><a href={`https://www.${site.toLowerCase()}.com/${name}`} target="_blank" rel="noopener nofollow">{site}</a></span>)}
              {shop.hours.length > 0 && <span><Icon name="clock" />{today ? `${t("venue.today")} ${today.opens}–${today.closes}` : t("venue.closedToday")}</span>}
            </div>
            {online && (
              <div className="meta">
                {rides && <span><Icon name="bike" />{zone ? `${fill(t("zone.yours"), { n: zone.n })}: ${formatMoney(zone.fee)}, ${fill(t("venue.min"), { n: formatMoney(zone.min) })}` : here ? t("zone.notHere") : `${fill(t("venue.from"), { n: formatMoney(lowestFee(shop.area)!) })}, ${fill(t("venue.min"), { n: formatMoney(lowestMin(shop.area)!) })}`}</span>}
                {pickup && <span><Icon name="bag" />{t("type.pickup")}</span>}
              </div>
            )}
          </div>
        </div>
        {/* The browser keeps the page before this one, so these targets carry the name of the shop. */}
        <nav className="row wrap profile-nav" aria-label={shop.name}>{box.on && <a className="btn small light" href={`#profile-reserve-${shop.slug}`}><Icon name="calendar" />{t("service.reservations")}</a>}{ways.map((w) => online && <a key={w} className="btn small light" href={`#profile-menu-${shop.slug}`}><Icon name={w === "delivery" ? "bike" : "bag"} />{t(`service.${w}`)}</a>)}<a className="btn small light" href={`#profile-menu-${shop.slug}`}><Icon name="menu" />{t("shop.menu")}</a><a className="btn small light" href={`#profile-hours-${shop.slug}`}><Icon name="clock" />{t("hours.title")}</a></nav>
        {online && !shop.accepting ? <p className="notice red">{t("venue.pausedNotice")}</p> : online && off.map((w) => <p key={w} className="notice red">{t(w === "delivery" ? "checkout.pausedDelivery" : "checkout.paused")}</p>)}
        {online && mine.length > 0 && !here && <p className="notice amber town-note">{fill(t("town.other"), { a: shop.city, b: mine[0].town })}</p>}
        {table && <TableBar lang={lang} state={table} />}
        <BookBox lang={lang} shop={shop} box={box} />
        {shop.menu.length + shop.daily.length > 0 && <LangPick lang={lang} shop={shop} />}
        <OfferStrip lang={lang} shop={{ slug: shop.slug, name: shop.name }} table={Boolean(table)} ways={online ? ways : []} tables={shop.services.includes("tables")} free={online && rides && !(here && !zone) ? free : null} codes={offers.codes} notice={offers.notice && worksFor(offers.notice.place, online ? "pickup" : "tables") ? (lang === "en" ? offers.notice.text_en || offers.notice.text_bs : offers.notice.text_bs || offers.notice.text_en) : ""} />
        {!table && loyal}
        <div className="mix-catalog">
          <MenuView lang={lang} id={`profile-menu-${shop.slug}`} shop={{ slug: shop.slug, name: shop.name, color: shop.cover_color, groups: shop.groups, how: table ? "tables" : online ? "online" : "" }} menu={shop.menu.filter((c) => c.dishes.length)} daily={shop.daily.filter((d) => d.weekdays!.includes(weekday))} day={t(`day.${weekday as 0}`)} dailyLink={`/shop/${shop.slug}/daily`} />
          {table && loyal && <div style={{ marginTop: 20 }}>{loyal}</div>}
          <section className="panel" id={`profile-hours-${shop.slug}`} style={{ marginTop: 20 }}>
            <h2 style={{ marginBottom: 12 }}>{t("hours.title")}</h2>
            {!shop.hours.length ? <p className="muted sm">{t("hours.missing")}</p> : (
              <ul className="hours-list">
                {WEEK.map((d) => { const h = shop.hours.find((x) => x.weekday === d); return <li key={d} className={d === weekday ? "today" : ""}><span>{t(`day.${d}`)}</span><span className="num">{h ? `${h.opens}–${h.closes}` : t("hours.closed")}</span></li>; })}
                {shop.closedDays.map((c) => <li key={c.day}><span>{c.day.split("-").reverse().join(".")}.{c.label && ` ${c.label}`}</span><span>{t("hours.closed")}</span></li>)}
              </ul>
            )}
          </section>
          {rides && <section className="panel" style={{ marginTop: 20 }}><h2 style={{ marginBottom: 12 }}>{t("venue.zones")}</h2><ZonesMap lang={lang} shop={{ name: shop.name, city: shop.city_id }} area={{ shop: shop.area.shop, rings: openRings(shop.area) }} pin={here?.at} /><ZoneTable lang={lang} area={shop.area} prep={shop.prep_minutes} mine={zone} /></section>}
          {(takesOrders(shop) || reviews.rating.n > 0 || (reviews.google && reviews.link)) && (
            <section className="panel" id={`profile-reviews-${shop.slug}`} style={{ marginTop: 20 }}>
              <div className="panel-head"><h2>{t("biz.reviews")}</h2><Stars lang={lang} rating={reviews.rating} /></div>
              {reviews.google && reviews.link && <p style={{ marginBottom: 10 }}><Link className="link" href={`/shop/${shop.slug}/rate`}>{t("rate.link")}</Link></p>}
              {reviews.latest.map((r) => (
                <div key={r.id} className="review"><div className="row between"><strong>{r.name}</strong><small>{dateText(r.at.getTime())}</small></div><div><StarRow n={r.stars} /></div>{r.text && <p>{r.text}</p>}{r.reply && <p className="reply"><strong>{shop.name}:</strong> {r.reply}</p>}</div>
              ))}
              {!reviews.latest.length && <p className="muted sm">{t("venue.noReviews")}</p>}
            </section>
          )}
        </div>
      </div>
    </SiteFrame>
  );
}

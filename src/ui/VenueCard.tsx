import Link from "next/link";
import { kmText } from "@/core/delivery";
import { takesOrders } from "@/core/find";
import { formatMoney } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";
import type { searchShops } from "@/server/shops";
import { Heart } from "./Heart";
import { dealText } from "./promo-text";
import { Icon } from "./Icon";
import type { Half } from "./SignIn";
import { Cover, Pill, say, SERVICE_ICON, Stars, VenueLogo } from "./kit";

export type FoundShop = Awaited<ReturnType<typeof searchShops>>["shops"][number] & { until: string | null };
/** Who looks at the cards: their favourites, or a guest. */
export type Viewer = { hearts: Set<string>; guest: boolean; half?: Half };

/** One shop in the search and among the favourites. */
export function VenueCard({ lang, shop: s, viewer, far, free, promo }: { lang: Lang; shop: FoundShop; viewer: Viewer; /** The guest asked for the distance or for offers with a filter. */ far?: boolean; free?: boolean; promo?: boolean }) {
  const t = translator(lang), r = s.ride, km = far ? s.km : null;
  // In lists an offer is shown only when the shop pays for it, or when the guest asked for offers with a filter.
  const paid = (kind: "delivery" | "deals") => Boolean(s.ads[kind] || s.ads.featured || (kind === "delivery" ? free : promo)), ride = paid("delivery") && r && !r.out && r.free !== null ? r.free : null, code = paid("deals") && s.code, inside = paid("deals") && s.insideCode, sale = promo && s.deal;
  return (
    <article className={`venue-card ${s.until ? "" : "closed"}`}>
      <Heart lang={lang} shop={{ slug: s.slug, name: s.name }} on={viewer.hearts.has(s.id)} guest={viewer.guest} half={viewer.half} />
      <Cover shop={s} size="small" />
      <div className="badges">{s.ads.featured && <Pill tone="amber">★ {t("venue.featured")}</Pill>}{!s.until && <Pill tone="red">{t("venue.closed")}</Pill>}</div>
      <div className="body">
        <div className="row"><VenueLogo shop={s} small /><div className="grow"><h3><Link href={`/shop/${s.slug}`}>{s.name}</Link></h3><small>{s.types[0] ? `${say(lang, s.types[0])}, ` : ""}{s.city}</small></div>{(takesOrders(s) || s.rating.n > 0) && <span className="sm"><Stars lang={lang} rating={s.rating} /></span>}</div>
        <div className="meta">{s.until && <span><Icon name="clock" />{t("hours.openNow")} {s.until}</span>}{takesOrders(s) && <span><Icon name="clock" />{fill(t("venue.about"), { n: r && !r.out ? r.minutes : s.prep_minutes })}</span>}{km !== null && <span><Icon name="pin" />{kmText(km)} km</span>}
          {r && (r.out ? <span><Icon name="bike" />{t("zone.notHere")}</span> : <><span><Icon name="bike" />{r.zone ? formatMoney(r.fee) : fill(t("venue.from"), { n: formatMoney(r.fee) })}</span><span>{fill(t("venue.min"), { n: formatMoney(r.min) })}</span></>)}
          {s.services.filter((k) => k !== "delivery").map((k) => <span key={k}><Icon name={SERVICE_ICON[k]} />{t(`service.${k as "menu"}`)}</span>)}{s.loyalty && <span className="gift"><Icon name="gift" />{t("venue.loyalty")}</span>}</div>
        {(sale || ride !== null || code || inside) && <div className="offers">{sale && <span><Icon name="percent" />{say(lang, sale)} {formatMoney(sale.price)}</span>}{ride !== null && <span><Icon name="bike" />{fill(t("free.from"), { n: formatMoney(ride) })}</span>}{code && <span><Icon name="percent" />{dealText(lang, code)}</span>}{inside && <span className="in-venue"><Icon name="table" />{t("place.only")}: {dealText(lang, inside)}</span>}</div>}
        {s.dishes.length > 0 && <p className="hit">{s.dishes.slice(0, 3).map((d) => say(lang, d)).join(", ")}{s.dishes.length > 3 && ` +${s.dishes.length - 3}`}</p>}
      </div>
    </article>
  );
}

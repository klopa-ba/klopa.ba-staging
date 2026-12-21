import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import type { searchShops } from "@/server/shops";
import { Heart } from "./Heart";
import { Icon } from "./Icon";
import type { Half } from "./SignIn";
import { Cover, Pill, say, SERVICE_ICON, VenueLogo } from "./kit";

export type FoundShop = Awaited<ReturnType<typeof searchShops>>["shops"][number] & { until: string | null };
/** Who looks at the cards: their favourites, or a guest. */
export type Viewer = { hearts: Set<string>; guest: boolean; half?: Half };

/** One shop in the search and among the favourites. */
export function VenueCard({ lang, shop: s, viewer }: { lang: Lang; shop: FoundShop; viewer: Viewer }) {
  const t = translator(lang);
  return (
    <article className={`venue-card ${s.until ? "" : "closed"}`}>
      <Heart lang={lang} shop={{ slug: s.slug, name: s.name }} on={viewer.hearts.has(s.id)} guest={viewer.guest} half={viewer.half} />
      <Cover shop={s} size="small" />
      <div className="badges">{!s.until && <Pill tone="red">{t("venue.closed")}</Pill>}</div>
      <div className="body">
        <div className="row"><VenueLogo shop={s} small /><div className="grow"><h3><Link href={`/shop/${s.slug}`}>{s.name}</Link></h3><small>{s.types[0] ? `${say(lang, s.types[0])}, ` : ""}{s.city}</small></div></div>
        <div className="meta">{s.until && <span><Icon name="clock" />{t("hours.openNow")} {s.until}</span>}{s.services.map((k) => <span key={k}><Icon name={SERVICE_ICON[k]} />{t(`service.${k as "menu"}`)}</span>)}</div>
        {s.dishes.length > 0 && <p className="hit">{s.dishes.slice(0, 3).map((d) => say(lang, d)).join(", ")}{s.dishes.length > 3 && ` +${s.dishes.length - 3}`}</p>}
      </div>
    </article>
  );
}

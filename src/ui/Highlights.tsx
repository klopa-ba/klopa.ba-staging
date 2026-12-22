import type { AdKind, AdRow as RowKind } from "@/core/marketing";
import { formatMoney } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";
import type { Front } from "@/server/marketing";
import { AdLink, AdRow, AdsSeen } from "./AdRows";
import { BannerBox, BannerInside } from "./Banner";
import { Cover, say, Stars, VenueLogo } from "./kit";
import { dealText } from "./promo-text";
import type { FoundShop } from "./VenueCard";

/** Shops with this place, in their order. Without a town only the first one of every town. */
export function placed(shops: FoundShop[], kind: AdKind, town: string): FoundShop[] {
  const list = shops.filter((s) => s.ads[kind] && (!town || s.city_id === town)).sort((a, b) => a.ads[kind]! - b.ads[kind]!);
  return town ? list : list.filter((s, i) => list.findIndex((x) => x.city_id === s.city_id) === i);
}

/** Banners and rows at the top of the home page. An offer that is over leaves its row by itself. */
export function Highlights({ lang, front, shops }: { lang: Lang; front: Front; shops: FoundShop[] }) {
  const t = translator(lang);
  const offer = (s: FoundShop, kind: RowKind) => {
    if (kind === "featured") return say(lang, { name_bs: s.description_bs, name_en: s.description_en });
    if (kind === "delivery") return s.ride && s.ride.free !== null ? fill(t("free.from"), { n: formatMoney(s.ride.free) }) : null;
    return s.deal ? <>{say(lang, s.deal)} <b className="num">{formatMoney(s.deal.price)}</b> <s className="num">{formatMoney(s.deal.old_price)}</s></> : s.code ? `${dealText(lang, s.code)}: ${s.code.code}` : null;
  };
  const rows = front.rows.map((kind) => ({ kind, list: placed(shops, kind, front.at).filter((s) => kind === "brand" || offer(s, kind) !== null) })).filter((r) => r.list.length);
  const seen = [...front.banners.flatMap((b) => (b.slug ? [`${b.slug}:banner`] : [])), ...rows.flatMap((r) => r.list.map((s) => `${s.slug}:${r.kind}`))];
  return (
    <>
      <AdsSeen places={seen} />
      {front.banners.length > 0 && <div className="banners">{front.banners.map((b) => (b.slug ? <AdLink key={b.id} slug={b.slug} kind="banner" className="banner" style={{ background: b.color }}><BannerInside lang={lang} banner={b} paid /></AdLink> : <BannerBox key={b.id} lang={lang} banner={b} />))}</div>}
      {rows.map(({ kind, list }) => (
        <AdRow key={kind} lang={lang} kind={kind}>
          {list.map((s) => kind === "brand" ? <AdLink key={s.id} slug={s.slug} kind={kind} className="brand-tile"><VenueLogo shop={s} /><span>{s.name}</span></AdLink> : (
            <AdLink key={s.id} slug={s.slug} kind={kind} className={`slide ${s.until ? "" : "closed"}`}>
              <Cover shop={s} size="small" />
              <span className="slide-body"><span className="row between nowrap"><strong>{s.name}</strong><span className="sm"><Stars lang={lang} rating={s.rating} /></span></span><small>{s.city}{!s.until && `, ${t("venue.closed").toLowerCase()}`}</small><span className="slide-offer">{offer(s, kind)}</span></span>
            </AdLink>
          ))}
        </AdRow>
      ))}
    </>
  );
}

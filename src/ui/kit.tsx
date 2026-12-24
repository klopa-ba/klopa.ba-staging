import type { ReactNode } from "react";
import type { CaseStatus } from "@/core/cases";
import { formatMoney, type Label } from "@/core/menu";
import { avgText, type Rating } from "@/core/reviews";
import { translator, type Lang } from "@/i18n/texts";
import { Art, Icon, type IconName } from "./Icon";
import { Photo } from "./Photo";

/* Small parts with the same names and classes as in the prototype (js/core/ui.js). */

export type Tone = "" | "green" | "amber" | "red" | "blue" | "accent";
export const Pill = ({ tone = "", children }: { tone?: Tone; children: ReactNode }) => <span className={`pill ${tone}`}>{children}</span>;
export const Count = ({ n }: { n: number }) => (n ? <span className="count">{n > 99 ? "99+" : n}</span> : null);

export const Logo = () => (
  <span className="logo">
    {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG needs no image optimisation */}
    <img className="logo-word" src="/logo.svg" alt="Klopa" />
    {/* eslint-disable-next-line @next/next/no-img-element -- only in the narrow menu of the order board */}
    <img className="logo-mark" src="/icon.svg" alt="" loading="lazy" />
  </span>
);

export const VenueLogo = ({ shop, small }: { shop: { color: string; logo_text: string }; small?: boolean }) => (
  <span className={`venue-logo ${small ? "sm" : ""}`} style={{ background: shop.color }} aria-hidden="true">{shop.logo_text}</span>
);

/** The cover photo, or three drawings on the colour of the shop. */
export const Cover = ({ shop, size }: { shop: { cover_color: string; art: string[]; cover: string | null }; size: "small" | "large" }) => (
  <div className="cover" style={{ background: shop.cover_color }}>{shop.cover ? <Photo id={shop.cover} size={size} alt="" /> : shop.art.map((a, i) => <Art key={i} spec={a} />)}</div>
);

export const Thumb = ({ dish, small }: { dish: { photo?: string | null; art: string }; small?: boolean }) => (
  <span className={`thumb ${small ? "sm" : ""}`}>{dish.photo ? <Photo id={dish.photo} size="small" alt="" /> : <Art spec={dish.art} />}</span>
);

export const Empty = ({ title, text, pic = "bowl", children }: { title: string; text: string; pic?: string; children?: ReactNode }) => (
  <div className="empty"><Art spec={pic} /><h3>{title}</h3><p>{text}</p>{children}</div>
);

export { WorkTitle } from "./WorkTitle";

const LABEL_TONE: Record<Label, Tone> = { hot: "red", vegetarian: "green", vegan: "green", gluten_free: "blue", new: "blue", for_two: "amber" };
type Labelled = { highlight_bs: string; highlight_en: string; labels: Label[] };
export function LabelPills({ dish: d, lang }: { dish: Labelled; lang: Lang }) {
  const t = translator(lang), highlight = lang === "en" ? d.highlight_en || d.highlight_bs : d.highlight_bs;
  if (!highlight && !d.labels.length) return null;
  return <span className="labels">{highlight && <span className="pill highlight">{highlight}</span>}{d.labels.map((l) => <Pill key={l} tone={LABEL_TONE[l]}>{l === "hot" && <Icon name="flame" />}{t(`label.${l}`)}</Pill>)}</span>;
}

/** The price, with the old one crossed out after it. */
export const Price = ({ dish: d, lang }: { dish: { price: number; old_price: number | null }; lang: Lang }) => (
  <>{formatMoney(d.price)}{d.old_price ? <> <s aria-label={`${translator(lang)("menu.was")} ${formatMoney(d.old_price)}`}>{formatMoney(d.old_price)}</s></> : null}</>
);

/** "★ 4,8 (12)", or that the shop is new. */
export const Stars = ({ lang, rating: r }: { lang: Lang; rating: Rating }) => (r.n ? <span><span className="stars">★ {avgText(lang, r.avg)}</span> <span className="muted">({r.n})</span></span> : <span className="muted">{translator(lang)("venue.new")}</span>);
export const StarRow = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n}/5`}>{"★".repeat(n)}{"☆".repeat(5 - n)}</span>;

export const CASE_TONE: Record<CaseStatus, Tone> = { open: "red", progress: "amber", resolved: "green" };

export const SERVICE_ICON: Record<string, IconName> = { menu: "menu", reservations: "calendar", tables: "table", pickup: "bag", delivery: "bike" };
export const STATUS_TONE: Record<string, Tone> = { active: "green", pending: "amber", suspended: "red", rejected: "" };

export const say = (lang: Lang, x: { name_bs: string; name_en: string }) => (lang === "en" ? x.name_en || x.name_bs : x.name_bs);

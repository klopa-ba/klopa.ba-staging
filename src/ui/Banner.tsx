import { translator, type Lang } from "@/i18n/texts";
import { Art } from "./Icon";

export type BannerLook = { title_bs: string; title_en: string; text_bs: string; text_en: string; art: string; color: string; photo: string | null };
/** The inside of a banner: title, one line of text, and a photo or a drawing. */
export function BannerInside({ lang, banner: b, paid }: { lang: Lang; banner: BannerLook; paid?: boolean }) {
  const t = translator(lang), en = lang === "en";
  return (
    <>
      {paid && <small className="banner-ad">{t("home.ad")}</small>}
      <strong>{(en && b.title_en) || b.title_bs}</strong><span>{(en && b.text_en) || b.text_bs}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small JPEG from our own database */}
      {b.photo ? <img className="shot" src={b.photo} alt="" /> : <Art spec={b.art} />}
    </>
  );
}
export const BannerBox = ({ mini, ...props }: { lang: Lang; banner: BannerLook; paid?: boolean; mini?: boolean }) => <div className={`banner ${mini ? "mini" : ""}`} style={{ background: props.banner.color }}><BannerInside {...props} /></div>;

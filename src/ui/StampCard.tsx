import type { CSSProperties, ReactNode } from "react";
import { isFull, showNo, type Program } from "@/core/loyalty";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { Icon } from "./Icon";
import { goalText, rewardText, ruleText } from "./loyalty-text";
import { ShowCard } from "./ShowCard";

type Props = { lang: Lang; shop: { name: string; color: string }; program: Program;
  /** The card of the guest, or null before the first stamp. `id` is empty in the preview for the shop. */ card: { id: string; no: string; status: string; stamps: number } | null };

/** The loyalty card as the guest sees it. */
export function StampCard({ lang, shop, program: p, card }: Props) {
  const t = translator(lang), stop = card?.status === "blocked", ready = isFull(card, p.goal), shown = Math.min(card?.stamps ?? 0, p.goal), count = fill(t("loy.count"), { a: shown, b: p.goal });
  return (
    <section className={`stamp-card ${ready ? "ready" : ""}`} style={{ "--card": shop.color } as CSSProperties}>
      <div className="row between"><strong>{shop.name}</strong><span className="sm">{count}</span></div>
      <div className="stamps" role="img" aria-label={count}>{Array.from({ length: p.goal }, (_, i) => <i key={i} className={`${i < shown ? "on" : ""} ${i === p.goal - 1 ? "last" : ""}`}>{i === p.goal - 1 ? <Icon name="gift" /> : i < shown && <Icon name="check" />}</i>)}</div>
      <p className="sm">{stop ? <strong>{t("card.blockedGuest")}</strong> : ready ? <><strong>{t("loy.ready")}</strong> {rewardText(lang, p)}. {t(`loy.readyHow.${p.useIn}`)}</> : <>{fill(t("loy.left"), { n: plural(lang, p.goal - shown, "stamps") })} <strong>{rewardText(lang, p)}</strong></>}</p>
      <small>{ruleText(lang, p)}</small>
      {card?.id && !stop && <ShowCard lang={lang} id={card.id} shop={shop.name} no={showNo(card.no)} count={count} />}
    </section>
  );
}
/** For guests without a profile. `children` is the link to sign in. */
export const StampInvite = ({ lang, color, program: p, children }: { lang: Lang; color: string; program: Program; children: ReactNode }) => (
  <section className="stamp-card" style={{ "--card": color } as CSSProperties}><div className="row"><Icon name="gift" /><strong>{goalText(lang, p)}</strong></div><p className="sm">{translator(lang)("loy.guestText")} {children}</p><small>{ruleText(lang, p)}</small></section>
);

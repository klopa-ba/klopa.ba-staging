import type { LogKind } from "@/core/loyalty";
import { showNo } from "@/core/loyalty";
import { formatMoney } from "@/core/menu";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import type { LineView } from "@/server/loyalty";
import { orderDate } from "./order-text";
import type { Tone } from "./kit";

/* How cards and lines of the loyalty log are written. For the page and for the window of one card. */

export const LOG_TONE: Record<LogKind, Tone | "accent"> = { stamp: "green", manual: "blue", plus: "amber", minus: "amber", reward: "accent", back: "", new: "green", block: "red", open: "green", swap: "amber", remove: "red", undo: "amber", rules: "", refused: "red" };
export const cardTone = (c: { status: string; stamps: number }, goal: number): Tone => (c.status === "blocked" ? "red" : c.status === "active" && c.stamps >= goal ? "green" : "");
/** Who did it. Lines without an account came from an order, or from the guest in the cart. */
export const byText = (lang: Lang, x: { role: string; who: string }) => (x.role === "auto" ? translator(lang)("staff.auto") : x.role === "guest" ? translator(lang)("staff.guest") : x.who);
export const changeText = (n: number) => (n ? `${n > 0 ? "+" : "−"}${Math.abs(n)}` : "");
/** Refused tries keep the name of a text, people write their own reason. */
export const whyText = (lang: Lang, l: Pick<LineView, "what" | "why">) => (l.what === "refused" ? translator(lang)(l.why as TextKey).replace(/\.$/, "") : l.what === "swap" ? `${translator(lang)("card.old")}: ${l.why}` : l.why);
export function noteText(lang: Lang, l: LineView) {
  const t = translator(lang);
  return [whyText(lang, l), l.bill && `${t("loy.bill")} ${l.bill}`, l.spent !== null && formatMoney(l.spent), l.value !== null && `${t("loy.worth")} ${formatMoney(l.value)}`, l.ref !== null && fill(t("loy.ref"), { n: l.ref }), l.late && t("loy.lateNote")].filter(Boolean).join(", ");
}
export const logTitle = (lang: Lang, l: LineView) => `${fill(translator(lang)("loy.ref"), { n: l.n })}: ${translator(lang)(`loy.log.${l.what}`)}${l.no && `, ${showNo(l.no)}`}, ${byText(lang, l)}`;

export function LogLines({ lang, list }: { lang: Lang; list: LineView[] }) {
  const t = translator(lang);
  return list.map((l) => { const note = noteText(lang, l); return <div key={l.id} className={`list-line ${l.undone ? "undone" : ""}`}><span className="grow"><strong>{t(`loy.log.${l.what}`)}</strong>{note && <><br /><small>{note}</small></>}</span><small className="right">{byText(lang, l)}<br />{orderDate(l.at)}</small><b className="num log-d">{changeText(l.change)}</b></div>; });
}

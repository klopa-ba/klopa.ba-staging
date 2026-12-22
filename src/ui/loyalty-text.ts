import type { Program } from "@/core/loyalty";
import { formatMoney } from "@/core/menu";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { say } from "./kit";
import { percentText } from "./promo-text";

/* How a loyalty programme is written, for guests and for the shop. */

/** "10,00 KM popusta", "Cheesecake gratis" */
export function rewardText(lang: Lang, p: Pick<Program, "kind" | "value" | "dish">) {
  const t = translator(lang);
  return p.kind === "percent" ? fill(t("loy.rewardPercent"), { n: percentText(p.value) }) : p.kind === "amount" ? fill(t("loy.rewardAmount"), { n: formatMoney(p.value) }) : p.dish ? fill(t("loy.rewardDish"), { n: say(lang, p.dish) }) : t("loy.rewardGone");
}
/** Where stamps are earned, and where the reward is used when that is a different place. */
export function ruleText(lang: Lang, p: Program) {
  const t = translator(lang);
  return `${fill(t(`loy.rule.${p.earnIn}`), { n: formatMoney(p.minSpend) })}${p.useIn === p.earnIn ? "" : ` ${t(`loy.useRule.${p.useIn}`)}`}`;
}
/** "8 pečata do nagrade: 10,00 KM popusta" */
export const goalText = (lang: Lang, p: Program) => `${fill(translator(lang)("loy.guestTitle"), { n: plural(lang, p.goal, "stamps") })} ${rewardText(lang, p)}`;
/** The rules in one line, for the log. */
export const rulesLine = (lang: Lang, p: Program) => `${plural(lang, p.goal, "stamps")}, ${formatMoney(p.minSpend)}, ${rewardText(lang, p)}`;

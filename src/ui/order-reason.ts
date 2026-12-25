import { translator, type Lang, type TextKey } from "@/i18n/texts";

/** Why there was no food, in the words of the customer's language: what the shop wrote, or what went wrong on the side of the customer. */
export const reasonText = (lang: Lang, o: { status?: string; reason: string | null; reasonText: string; issueType?: string | null }) => (o.issueType && o.issueType !== "other" ? translator(lang)(`ended.${o.issueType}` as TextKey) : o.reason && o.reason !== "other" ? [translator(lang)(`reject.${o.reason}` as TextKey), o.reasonText].filter(Boolean).join(": ") : o.reasonText);

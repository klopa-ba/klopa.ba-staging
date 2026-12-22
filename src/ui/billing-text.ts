import { extrasOf, isFree, openLines, packageOf, type Line, type Package, type Prices, type Shop } from "@/core/billing";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";

/* Texts about packages and invoices, for pages on the server and in the browser. Without Intl names, so both show the same. */

const MONTHS = { bs: ["Januar", "Februar", "Mart", "April", "Maj", "Juni", "Juli", "August", "Septembar", "Oktobar", "Novembar", "Decembar"], en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] };
/** "Novembar 2026" */
export const monthName = (lang: Lang, month: string) => `${MONTHS[lang][Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
/** "1.11.2026." */
export const dateText = (day: string) => `${day.split("-").reverse().map(Number).join(".")}.`;

const named = (lang: Lang, p: Pick<Package, "name_bs" | "name_en">) => (lang === "en" ? p.name_en || p.name_bs : p.name_bs);
export const packageName = (lang: Lang, id: string, p: Prices) => { const x = p.packages.find((y) => y.id === id); return x ? named(lang, x) : id; };
export const serviceName = (lang: Lang, id: string) => translator(lang)(`svc.${id}` as TextKey);
/** "Paket Prodaja" or "Rezervacije". */
export const lineName = (lang: Lang, l: { kind: string; ref: string }, p: Prices) => (l.kind === "package" ? `${translator(lang)("sub.package")} ${packageName(lang, l.ref, p)}` : serviceName(lang, l.ref));
/** The same on an invoice, which keeps its own copy of the name. */
export const billedName = (lang: Lang, l: { kind: string; ref: string; name_bs: string; name_en: string }) => (l.kind === "package" ? `${translator(lang)("sub.package")} ${named(lang, l)}` : serviceName(lang, l.ref));

/** "Prodaja + Izvještaji" or "Po izboru: Digitalni meni, Rezervacije". */
export function planText(lang: Lang, lines: Line[], p: Prices) {
  const t = translator(lang), pack = packageOf(lines), extras = extrasOf(lines), all = openLines(lines);
  if (pack) return [packageName(lang, pack, p), ...extras.map((x) => serviceName(lang, x))].join(" + ");
  return all.length ? `${t("sub.custom")}: ${all.map((l) => serviceName(lang, l.ref)).join(", ")}` : t("sub.none");
}
/** The same for a narrow table: "Po izboru (2)". */
export const planShort = (lang: Lang, lines: Line[], p: Prices) => (packageOf(lines) || !openLines(lines).length ? planText(lang, lines, p) : `${translator(lang)("sub.custom")} (${openLines(lines).length})`);
/** "Besplatno do 22.3.2027." or nothing. */
export const freeText = (lang: Lang, s: Shop, today: string, months: number) => { const t = translator(lang); return s.status === "pending" ? (months ? fill(t("plan.freeMonths"), { n: months }) : "") : isFree(s, today) ? fill(t("plan.freeUntil"), { n: dateText(s.freeUntil!) }) : ""; };

export const FUNCTION_TEXT = { daily: "daily.title", languages: "lang.title", google: "biz.google", promotions: "biz.promotions", loyalty: "biz.loyalty", reports: "biz.reports", messages: "msg.title", marketing: "mkt.title", cash: "nav.cash" } as const;
export function askText(lang: Lang, r: { kind: string; ref: string }, p: Prices) {
  const t = translator(lang);
  if (r.kind === "package") return lineName(lang, r, p);
  if (r.kind === "function") return fill(t("ask.module"), { n: t(FUNCTION_TEXT[r.ref as keyof typeof FUNCTION_TEXT]) });
  return fill(t(r.kind === "on" ? "ask.on" : "ask.off"), { n: serviceName(lang, r.ref) });
}

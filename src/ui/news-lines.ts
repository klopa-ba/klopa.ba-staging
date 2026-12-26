import { formatMoney } from "@/core/menu";
import { orderNo } from "@/core/orders";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { whenLabel } from "@/i18n/when";
import type { CustomerNews } from "@/server/customer-news";
import type { News } from "@/server/overview";
import type { readShopNews } from "@/server/shop-news";
import { monthName } from "./billing-text";
import type { IconName } from "./Icon";
import { say } from "./kit";
import { rewardText } from "./loyalty-text";
import { reasonText } from "./order-reason";

/* The words of the news, for the whole page and for the window under the bell. */

export type NewsLine = { id: string; at: number; href: string; icon: IconName; /** A colour of `.feed-ic`. */ tone: string; /** In place of the icon. */ logo?: { color: string; logo_text: string }; title: string; text: string; /** A promo code. */ code?: string; fresh: boolean };
export type ShopNews = Awaited<ReturnType<typeof readShopNews>>[number];

export function customerLine(lang: Lang, n: CustomerNews, today: string): NewsLine {
  const t = translator(lang);
  const text = (n.alert ? [`${n.shop}: ${n.alert.dish ? fill(t("alert.saleText"), { n: say(lang, n.alert.dish), a: formatMoney(n.alert.dish.price), b: formatMoney(n.alert.dish.old_price) }) : fill(t("alert.deliveryText"), { n: formatMoney(n.alert.free!) })}`] : n.message ? [`${n.shop}: ${n.text}`] : n.program ? [`${n.shop}: ${rewardText(lang, n.program)}`] : n.textKey ? [t(n.textKey)] : n.text !== undefined ? [n.text] : n.booking ? [`${n.shop}: ${whenLabel(lang, n.booking.at, today)}, ${plural(lang, n.booking.guests, "guests")}`, n.booking.reason && t(`book.reason.${n.booking.reason}` as TextKey)] : [`${n.shop}, ${n.order}`, reasonText(lang, { reason: n.reason ?? null, reasonText: n.reasonText ?? "", issueType: n.issue })]).filter(Boolean).join(". ");
  return { id: n.id, at: n.at, href: n.href, icon: n.icon, tone: n.tone, logo: (n.message ?? n.alert)?.logo, title: n.message ? n.message.title : fill(t(n.title), { n: n.shop }), text, code: n.message?.code || undefined, fresh: n.fresh };
}

export function adminLine(lang: Lang, n: News & { fresh: boolean }): NewsLine {
  return { id: n.id, at: n.at.getTime(), href: n.href, icon: n.icon, tone: n.tone, title: fill(translator(lang)(n.title), { n: n.n ?? "" }), text: (n.status ? `${translator(lang)(`sg.status.${n.status}`)}. ` : "") + n.text + (n.many ? ` (${plural(lang, n.many.n, n.many.of)})` : ""), fresh: n.fresh };
}

/** `base` is the address of the shop. */
export function shopLine(lang: Lang, n: ShopNews, base: string, today: string): NewsLine {
  const t = translator(lang);
  const tone = n.kind === "cancelled" || n.kind === "rejected" || n.kind === "complaint" || n.kind === "loyalty" || n.kind === "warned" || (n.kind === "ad" && !n.yes) || (n.kind === "review" && n.stars < 4) ? "red" : ["order", "pickup", "delivery", "booking", "approved", "told", "ad", "helped", "answered"].includes(n.kind) ? "green" : n.kind === "sent" ? "blue" : "amber";
  const title = n.kind === "ad" ? t(`feed.promo.${n.yes ? "approved" : "rejected"}`) : n.kind === "told" ? t("feed.alert") : n.kind === "warned" ? t(`feed.abuse.${n.answer}`) : n.kind === "booking" ? fill(t("alert.booking"), { n: whenLabel(lang, n.when, today) }) : n.kind === "pickup" || n.kind === "delivery" ? t(`feed.order.${n.kind}`) : n.kind === "cancelled" ? t("feed.cancelled") : n.kind === "invoice" ? fill(t("feed.invoice"), { n: n.no }) : n.kind === "approved" || n.kind === "rejected" ? t(`feed.ask.${n.kind}`) : n.kind === "review" ? fill(t("feed.review"), { n: n.stars }) : n.kind === "sent" ? fill(t("feed.sent"), { n: plural(lang, n.n, "customers") }) : n.kind === "feedback" || n.kind === "complaint" || n.kind === "helped" || n.kind === "answered" || n.kind === "loyalty" ? t(`feed.${n.kind}`) : fill(t(`alert.${n.kind}`), { n: "table" in n ? n.table : "" });
  const text = n.kind === "ad" ? [`${t(`mkt.kind.${n.place}`)}: ${plural(lang, n.days, "days")}`, n.reason].filter(Boolean).join(". ") : n.kind === "told" ? `${t(n.about === "delivery" ? "alert.favDelivery" : "alert.favSale")}: ${plural(lang, n.n, "customers")}` : n.kind === "warned" ? `${t(`guard.kind.${n.why}`)}: „${n.words}“` : n.kind === "booking" ? `${n.name}, ${plural(lang, n.guests, "guests")}` : n.kind === "order" || n.kind === "pickup" || n.kind === "delivery" || n.kind === "cancelled" ? [orderNo(n.number), n.name, formatMoney(n.total)].filter(Boolean).join(", ") : n.kind === "invoice" ? `${monthName(lang, n.month)}, ${formatMoney(n.total)}` : n.kind === "loyalty" ? fill(t(`loy.alert.${n.alert}`), { w: n.who, n: n.n }) : n.kind === "approved" || n.kind === "rejected" ? [t(n.about === "services" ? "setup.title" : "biz.billing"), n.other && t("req.other"), n.reason].filter(Boolean).join(". ") : "text" in n ? n.text : "";
  return { id: n.id, at: n.at.getTime(), href: `${base}/${n.page}`, icon: n.icon, tone, title, text, fresh: n.fresh };
}

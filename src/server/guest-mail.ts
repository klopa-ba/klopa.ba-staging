import "server-only";
import { after } from "next/server";
import { emailKey, inboxOf } from "@/config/email";
import { formatMoney } from "@/core/menu";
import { orderNo } from "@/core/orders";
import { MIN } from "@/core/hours";
import { fill, isLang, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { timeLabel, whenLabel } from "@/i18n/when";
import { systemDb } from "@/db";
import { reasonText } from "@/ui/order-reason";
import { website } from "./links";
import { sendMail } from "./mail";

/* The answers that guests also get by email, with the words from the bell. The email goes out after the page has answered, so
   nobody waits for it, and a failed email never undoes a step. Everything is read again then: a change that did not happen sends nothing. */

const BOOKING_STEPS = ["confirmed", "declined", "cancelled"];
/** An email may be read tomorrow, so it never says "today". */
const dateOf = (lang: Lang, at: number) => whenLabel(lang, at, "2000-01-01");
const langOf = (x: string): Lang => (isLang(x) ? x : "bs");

/** One email for each order, when the shop answers it: the receipt, or why not. All later steps are only in the app, so nobody gets too many emails. */
export async function tellOrder(o: { id: string; status: string; channel: string; customer_id: string | null }, status: string) {
  if (!emailKey() || !o.customer_id || o.channel === "tables" || o.status !== "new" || !["accepted", "preparing", "rejected"].includes(status)) return;
  const site = await website();
  after(() => mailOrder(o.id, status, site));
}
async function mailOrder(id: string, status: string, site: string) {
  const o = await systemDb().selectFrom("orders as o").innerJoin("branches as b", "b.id", "o.branch_id").innerJoin("customers as c", "c.user_id", "o.customer_id").innerJoin("users as u", "u.id", "o.customer_id")
    .select(["o.number", "o.channel", "o.status", "o.reason", "o.reason_text", "o.total", "o.fee", "o.code", "o.code_cut", "o.reward_cut", "o.due_at", "o.zone_minutes", "o.scheduled_at", "o.address as to", "b.name as shop", "b.address", "b.phone", "u.email", "c.lang"]).where("o.id", "=", id).executeTakeFirst();
  if (!o || !inboxOf(o.email)) return;
  // The kitchen may be a step further already. An order that was refused or cancelled in the meantime needs no receipt.
  if (status === "rejected" ? o.status !== "rejected" : ["new", "rejected", "cancelled", "unfulfilled", "noshow"].includes(o.status)) return;
  const lang = langOf(o.lang), t = translator(lang), no = orderNo(o.number), link = { text: t("mail.order"), href: `${site}/order/${id}` };
  if (status === "rejected") {
    const title = t("track.now.rejected");
    return void (await sendMail({ use: "news", to: o.email, subject: `${title}: ${o.shop}, ${no}`, text: [`${title}.`, `${o.shop}, ${no}`, reasonText(lang, { reason: o.reason, reasonText: o.reason_text })].filter(Boolean), link }));
  }
  const items = await systemDb().selectFrom("order_items").select(["name_bs", "name_en", "qty", "unit", "options", "without"]).where("order_id", "=", id).orderBy("position").execute();
  const ride = o.channel === "delivery", title = t("track.now.accepted"), name = (x: { name_bs: string; name_en: string }) => (lang === "en" ? x.name_en || x.name_bs : x.name_bs);
  type Name = Parameters<typeof name>[0];
  const ready = o.scheduled_at?.getTime() ?? (o.due_at ? o.due_at.getTime() + (ride ? o.zone_minutes * MIN : 0) : null);
  await sendMail({
    use: "news", to: o.email, subject: `${title}: ${o.shop}, ${no}`,
    text: [`${title}.`, `${o.shop}, ${no}`, ready ? `${t(ride ? "track.etaDelivery" : "track.etaPickup")}: ${o.scheduled_at ? dateOf(lang, ready) : timeLabel(ready)}` : "", ride ? `${t("cart.delivery")}: ${o.to}` : `${t("type.pickup")}: ${o.address}`].filter(Boolean),
    bill: [
      ...items.map((i) => [`${i.qty} × ${[name(i), ...(i.options as Name[]).map(name)].join(", ")}${(i.without as Name[]).length ? ` (${t("dish.without")}: ${(i.without as Name[]).map(name).join(", ")})` : ""}`, formatMoney(i.qty * i.unit)] as [string, string]),
      ...(ride ? [[t("cart.delivery"), o.fee ? formatMoney(o.fee) : t("free.free")] as [string, string]] : []),
      ...(o.code_cut ? [[`${t("promo.one")} ${o.code}`, `−${formatMoney(o.code_cut)}`] as [string, string]] : []),
      ...(o.reward_cut ? [[t("loy.receipt"), `−${formatMoney(o.reward_cut)}`] as [string, string]] : []),
      [t("mail.toPay"), formatMoney(o.total)],
    ],
    after: [t("mail.noTax"), o.phone && fill(t("mail.call"), { n: o.phone })].filter(Boolean) as string[], link,
  });
}

export async function tellBooking(id: string, status: string) {
  if (!emailKey() || !BOOKING_STEPS.includes(status)) return;
  const site = await website();
  after(() => mailBooking(id, status, site));
}
async function mailBooking(id: string, status: string, site: string) {
  const b = await systemDb().selectFrom("bookings as r").innerJoin("branches as b", "b.id", "r.branch_id").select(["r.at", "r.guests", "r.status", "r.reason", "r.closed_by", "r.email", "r.lang", "b.name as shop", "b.slug", "b.phone", "b.address"]).where("r.id", "=", id).executeTakeFirst();
  if (!b || b.status !== status || !inboxOf(b.email) || (status !== "confirmed" && b.closed_by !== "shop")) return;
  const lang = langOf(b.lang), t = translator(lang), title = t(status === "confirmed" ? "feed.bookYes" : "feed.bookNo");
  await sendMail({
    use: "news", to: b.email, subject: `${title}: ${b.shop}`,
    text: [`${title}.`, `${b.shop}: ${dateOf(lang, b.at.getTime())}, ${plural(lang, b.guests, "guests")}`, status !== "confirmed" && b.reason ? t(`book.reason.${b.reason}` as TextKey) : "", [b.address, b.phone].filter(Boolean).join(", ")].filter(Boolean),
    link: { text: t("mail.shop"), href: `${site}/shop/${b.slug}` },
  });
}
/** Emails of guests stay only as long as an answer may be needed. */
export const forgetOldEmails = () => systemDb().updateTable("bookings").set({ email: "" }).where("email", "<>", "").where("at", "<", new Date(Date.now() - 30 * 24 * 60 * MIN)).execute();

import "server-only";
import { cache } from "react";
import { sql } from "kysely";
import { MIN } from "@/core/hours";
import { isFull, type Program } from "@/core/loyalty";
import { LOST, orderNo } from "@/core/orders";
import { outcomeOf } from "@/core/pickup";
import type { TextKey } from "@/i18n/texts";
import { systemDb } from "@/db";
import type { IconName } from "@/ui/Icon";
import type { Tone } from "@/ui/kit";
import type { Me } from "./access";
import { readMyAlerts } from "./alerts";
import { myReservations } from "./guest-bookings";
import { myCards } from "./loyalty";
import { readMyMessages } from "./messages";

/* The bell of a customer: what happened with the orders and reservations in the last 30 days. It is read from the records themselves. */

const DAYS = 30, SOON = 120 * MIN, LATER = 60 * MIN;
export type CustomerNews = { id: string; at: number; kind: "orders" | "offers"; icon: IconName; tone: Tone; title: TextKey; shop: string; href: string; fresh: boolean;
  /** Written by a person: an answer of the shop or of Klopa. */ text?: string; textKey?: TextKey; /** The reward that waits. */ program?: Program; order?: string; reason?: string | null; reasonText?: string; issue?: string | null; booking?: { at: number; guests: number; reason: string | null };
  /** A message of a shop. The title is written by the shop too. */ message?: { title: string; code: string; muted: boolean; slug: string; logo: { color: string; logo_text: string } };
  /** Free news about a favourite shop: free delivery from an amount, or a reduced dish. */ alert?: { slug: string; free: number | null; dish: { name_bs: string; name_en: string; price: number; old_price: number } | null; logo: { color: string; logo_text: string } } };
const ICON: Record<string, IconName> = { accepted: "receipt", ready: "bag", delivering: "bike", completed: "check", rejected: "x", unfulfilled: "x", noshow: "x" };

export const readMyNews = cache(async (me: Me): Promise<CustomerNews[]> => {
  const now = Date.now(), from = new Date(now - DAYS * 24 * 60 * MIN), seen = me.seenAt.getTime();
  const steps = await systemDb().selectFrom("order_log as l").innerJoin("orders as o", "o.id", "l.order_id").innerJoin("branches as b", "b.id", "o.branch_id")
    .select(["l.id", "l.at", "l.status", "o.id as order", "o.number", "o.channel", "o.reason", "o.reason_text", "o.issue_type", "o.status as now", "b.name as shop"])
    .where("o.customer_id", "=", me.id).where("o.kind", "=", "order").where("l.what", "=", "status").where("l.at", ">", from).orderBy("l.id").limit(1000).execute();
  const accepted = new Set(steps.filter((s) => s.status === "accepted").map((s) => s.order));
  const news = steps.flatMap((s): CustomerNews[] => {
    const step = s.status === "preparing" && !accepted.has(s.order) ? "accepted" : s.status ?? "";
    if (!ICON[step] || (step === "ready" && s.channel === "delivery")) return []; // food that waits for the driver is no news
    const bad = (LOST as readonly string[]).includes(step), last = step === s.now, title = step === "completed" ? (s.channel === "tables" ? "feed.done.dinein" : s.channel === "delivery" ? "feed.done.delivery" : "feed.done.pickup") : step === "ready" && s.channel === "tables" ? "track.now.readyTable" : `track.now.${last && bad ? outcomeOf({ status: step, channel: s.channel, reason: s.reason, issueType: s.issue_type }) : step}` as TextKey;
    return [{ id: s.id, at: s.at.getTime(), kind: "orders", icon: ICON[step], tone: bad ? "red" : "green", title, shop: s.shop, order: orderNo(s.number), reason: bad && last ? s.reason : null, reasonText: bad && last ? s.reason_text : "", issue: bad && last ? s.issue_type : null, href: `/order/${s.order}`, fresh: s.at.getTime() > seen }];
  });
  const replies = await systemDb().selectFrom("reviews as r").innerJoin("branches as b", "b.id", "r.branch_id").select(["r.id", "r.replied_at", "r.reply", "r.order_id", "b.name"]).where("r.customer_id", "=", me.id).where("r.replied_at", ">", from).execute();
  const solved = await systemDb().selectFrom("complaints as c").innerJoin("branches as b", "b.id", "c.branch_id").select(["c.id", "c.answered_at", "c.resolution", "c.order_id", "b.name"]).where("c.customer_id", "=", me.id).where("c.answered_at", ">", from).execute();
  const answers = [
    ...await systemDb().selectFrom("complaint_steps as s").innerJoin("complaints as c", "c.id", "s.complaint_id").innerJoin("branches as b", "b.id", "c.branch_id").select(["s.id", "s.at", "s.step", "s.text", "c.order_id", "b.name as from"]).where("c.customer_id", "=", me.id).where("s.step", "=", "answer").where("s.at", ">", from).execute(),
    ...await systemDb().selectFrom("klopa_case_steps as s").innerJoin("klopa_cases as c", "c.id", "s.case_id").select(["s.id", "s.at", "s.step", "s.text", "c.order_id", sql<string>`'Klopa'`.as("from")]).where("c.source", "=", "customer").where("c.user_id", "=", me.id).where("s.step", "in", ["answer", "done"]).where("s.at", ">", from).execute(),
  ];
  // An hour after the order, if the shop wants it and has a Google link.
  const ask = await systemDb().selectFrom("orders as o").innerJoin("branches as b", "b.id", "o.branch_id").innerJoin("google_reviews as g", "g.branch_id", "b.id").select(["o.id", "o.closed_at", "b.name", "b.slug"])
    .where("o.customer_id", "=", me.id).where("o.kind", "=", "order").where("o.status", "=", "completed").where("o.closed_at", ">", from).where("o.closed_at", "<=", new Date(now - LATER)).where("b.status", "=", "active").where("g.remind", "=", true).where("g.link", "<>", "").where(sql<boolean>`private.has_function(b.id, 'google')`).execute();
  const say = (id: string, at: number, icon: IconName, tone: Tone, title: TextKey, shop: string, href: string, more: Partial<CustomerNews>) => news.push({ id, at, kind: "orders", icon, tone, title, shop, href, fresh: at > seen, ...more });
  for (const r of replies) say(`${r.id}v`, r.replied_at!.getTime(), "star", "amber", "feed.reply", r.name, `/order/${r.order_id}`, { text: r.reply });
  for (const c of solved) say(`${c.id}c`, c.answered_at!.getTime(), "flag", "blue", "feed.complaintDone", c.name, `/order/${c.order_id}`, { text: c.resolution });
  for (const a of answers) say(a.id, a.at.getTime(), "flag", "blue", a.step === "done" ? "feed.complaintDone" : "feed.complaintAnswer", a.from, a.order_id ? `/order/${a.order_id}` : "/help", { text: a.text });
  for (const o of ask) say(`${o.id}g`, o.closed_at!.getTime() + LATER, "star", "amber", "feed.rate", o.name, `/shop/${o.slug}/rate`, { textKey: "feed.rateText" });
  for (const c of await myCards(me.id)) if (isFull(c.card, c.program.goal)) say(`${c.card.id}f`, c.lastAt, "gift", "amber", "feed.cardFull", c.shop.name, `/shop/${c.shop.slug}`, { kind: "offers", program: c.program });
  for (const m of await readMyMessages(me.id, from)) say(m.id, m.at.getTime(), "send", "", "msg.one", m.name, `/shop/${m.slug}`, { kind: "offers", text: m.text, message: { title: m.title, code: m.code, muted: m.muted, slug: m.slug, logo: { color: m.color, logo_text: m.logo_text } } });
  for (const a of await readMyAlerts(me.id, from)) say(a.id, a.at.getTime(), "heart", "", a.dish ? "alert.favSale" : "alert.favDelivery", a.name, `/shop/${a.slug}`, { kind: "offers", alert: { slug: a.slug, free: a.free, dish: a.dish, logo: { color: a.color, logo_text: a.logo_text } } });
  for (const b of await myReservations()) {
    const add = (id: string, at: number, title: TextKey, icon: IconName, tone: Tone) => { if (at > from.getTime() && at <= now) news.push({ id: b.id + id, at, kind: "orders", icon, tone, title, shop: b.shop.name, href: "/orders", fresh: at > seen, booking: { at: b.at, guests: b.guests, reason: b.reason } }); };
    if (b.answeredAt && b.yes) add("y", b.answeredAt, "feed.bookYes", "calendar", "green");
    if (b.answeredAt && b.no) add("n", b.answeredAt, "feed.bookNo", "x", "red");
    if (b.yes && b.at - SOON > b.createdAt) add("r", b.at - SOON, "feed.bookSoon", "clock", "amber");
  }
  return news.sort((a, b) => b.at - a.at);
});

import "server-only";
import { cache } from "react";
import { MIN } from "@/core/hours";
import { orderNo } from "@/core/orders";
import type { TextKey } from "@/i18n/texts";
import { systemDb } from "@/db";
import type { IconName } from "@/ui/Icon";
import type { Tone } from "@/ui/kit";
import type { Me } from "./access";
import { myReservations } from "./guest-bookings";

/* The bell of a customer: what happened with the orders and reservations in the last 30 days. It is read from the records themselves. */

const DAYS = 30, SOON = 120 * MIN;
export type CustomerNews = { id: string; at: number; kind: "orders" | "offers"; icon: IconName; tone: Tone; title: TextKey; shop: string; href: string; fresh: boolean;
  order?: string; reason?: string | null; reasonText?: string; booking?: { at: number; guests: number; reason: string | null } };
const ICON: Record<string, IconName> = { accepted: "receipt", ready: "bag", delivering: "bike", completed: "check", rejected: "x", noshow: "x" };

export const readMyNews = cache(async (me: Me): Promise<CustomerNews[]> => {
  const now = Date.now(), from = new Date(now - DAYS * 24 * 60 * MIN), seen = me.seenAt.getTime();
  const steps = await systemDb().selectFrom("order_log as l").innerJoin("orders as o", "o.id", "l.order_id").innerJoin("branches as b", "b.id", "o.branch_id")
    .select(["l.id", "l.at", "l.status", "o.id as order", "o.number", "o.channel", "o.reason", "o.reason_text", "b.name as shop"])
    .where("o.customer_id", "=", me.id).where("o.kind", "=", "order").where("l.what", "=", "status").where("l.at", ">", from).orderBy("l.id").limit(1000).execute();
  const accepted = new Set(steps.filter((s) => s.status === "accepted").map((s) => s.order));
  const news = steps.flatMap((s): CustomerNews[] => {
    const step = s.status === "preparing" && !accepted.has(s.order) ? "accepted" : s.status ?? "";
    if (!ICON[step] || (step === "ready" && s.channel === "delivery")) return []; // food that waits for the driver is no news
    const bad = step === "rejected" || step === "noshow", title = step === "completed" ? (s.channel === "tables" ? "feed.done.dinein" : s.channel === "delivery" ? "feed.done.delivery" : "feed.done.pickup") : step === "ready" && s.channel === "tables" ? "track.now.readyTable" : `track.now.${step}` as TextKey;
    return [{ id: s.id, at: s.at.getTime(), kind: "orders", icon: ICON[step], tone: bad ? "red" : "green", title, shop: s.shop, order: orderNo(s.number), reason: step === "rejected" ? s.reason : null, reasonText: step === "rejected" ? s.reason_text : "", href: `/order/${s.order}`, fresh: s.at.getTime() > seen }];
  });
  for (const b of await myReservations()) {
    const add = (id: string, at: number, title: TextKey, icon: IconName, tone: Tone) => { if (at > from.getTime() && at <= now) news.push({ id: b.id + id, at, kind: "orders", icon, tone, title, shop: b.shop.name, href: "/orders", fresh: at > seen, booking: { at: b.at, guests: b.guests, reason: b.reason } }); };
    if (b.answeredAt && b.yes) add("y", b.answeredAt, "feed.bookYes", "calendar", "green");
    if (b.answeredAt && b.no) add("n", b.answeredAt, "feed.bookNo", "x", "red");
    if (b.yes && b.at - SOON > b.createdAt) add("r", b.at - SOON, "feed.bookSoon", "clock", "amber");
  }
  return news.sort((a, b) => b.at - a.at);
});

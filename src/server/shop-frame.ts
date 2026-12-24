import "server-only";
import { sql } from "kysely";
import { canHost, canManage, canServe, type Role } from "@/core/accounts";
import { SCREENS, type Screen } from "@/core/orders";
import { asMember } from "@/db";
import { bookingsAhead } from "./bookings";
import { guestLink } from "./manage-shops";
import { newOrders } from "./orders";
import { unreadNews } from "./shop-news";

type Listed = { id: string; slug: string; name: string; status: string; services: string[]; role: Role | undefined };

/** What the menu and the head of the Business portal need to know about every shop of a person. */
export async function shopFrames(me: string, shops: Listed[]) {
  const only = shops.map((s) => s.id);
  if (!only.length) return [];
  const [ahead, orders, unread, extra, cash] = await Promise.all([
    bookingsAhead(me, only), newOrders(me), unreadNews(me, only),
    asMember(me, async (db) => new Map((await db.selectFrom("branches as b").leftJoin("order_rules as r", "r.branch_id", "b.id").select(["b.id", "b.accepting", sql<string[] | null>`r.screens`.as("screens"), sql<boolean>`private.has_function(b.id, 'daily')`.as("daily"), sql<boolean>`private.has_function(b.id, 'languages')`.as("languages"), sql<boolean>`private.has_function(b.id, 'google')`.as("google"), sql<boolean>`private.has_function(b.id, 'promotions')`.as("promotions"), sql<boolean>`private.has_function(b.id, 'loyalty')`.as("loyalty"), sql<boolean>`private.has_function(b.id, 'reports')`.as("reports_on"), sql<boolean>`private.has_function(b.id, 'cash')`.as("cash_on"), sql<boolean>`private.has_function(b.id, 'messages')`.as("messages_on"), sql<boolean>`b.listed and private.has_function(b.id, 'marketing')`.as("marketing_on"),
      // PostgreSQL shows these only to the owner and manager.
      sql<string>`(select count(*) from reviews v where v.branch_id = b.id)`.as("reviews"), sql<string>`(select count(*) from reviews v where v.branch_id = b.id and v.reply = '')`.as("unanswered"),
      sql<string>`(select count(*) from complaints c where c.branch_id = b.id)`.as("complaints"), sql<string>`(select count(*) from complaints c where c.branch_id = b.id and c.status = 'open')`.as("complaints_open")]).where("b.id", "in", only).execute()).map((b) => [b.id, b]))),
    asMember(me, async (db) => new Set((await db.selectFrom("orders").select("branch_id").distinct().where("channel", "<>", "tables").where("branch_id", "in", only).execute()).map((o) => o.branch_id))),
  ]);
  return Promise.all(shops.map(async ({ id, slug, name, status, services, role }) => {
    const mine = ahead.filter((b) => b.branch === id), open = orders.get(id), tables = services.includes("tables"), pickup = services.includes("pickup"), delivery = services.includes("delivery"), online = pickup || delivery, sells = tables || online, x = extra.get(id);
    return {
      id, slug, name, status, manages: canManage(role), link: await guestLink(slug), books: canHost(role) && (services.includes("reservations") || mine.length > 0), waiting: mine.filter((b) => b.waiting).length,
      serves: canServe(role), orders: canServe(role) && (sells || Boolean(open)), sells: canServe(role) && sells, delivery: delivery && canManage(role), drives: role === "driver" && delivery, cash: canManage(role) && (online || cash.has(id)) && (x?.cash_on ?? true), daily: x?.daily ?? false, languages: canManage(role) && (x?.languages ?? false), google: canManage(role) && (x?.google ?? false), promotions: canManage(role) && (x?.promotions ?? false), loyalty: canHost(role) && (x?.loyalty ?? false), messages: canManage(role) && sells && (x?.messages_on ?? true), marketing: canManage(role) && sells && (x?.marketing_on ?? false), reports: canManage(role) && (x?.reports_on ?? false), reviews: canManage(role) && (sells || Number(x?.reviews ?? 0) > 0), unanswered: Number(x?.unanswered ?? 0), complaints: canManage(role) && (sells || Number(x?.complaints ?? 0) > 0), complaintsOpen: Number(x?.complaints_open ?? 0), owner: role === "owner", tables: tables && canManage(role), newOrders: open?.waiting ?? 0, accepting: x?.accepting ?? true,
      screens: SCREENS.filter((s): s is Screen => (x?.screens ?? []).includes(s) && (s === "driver" ? delivery && (canServe(role) || role === "driver") : canServe(role) && (s === "kitchen" ? sells : tables))), news: role === "driver" ? null : unread.get(id) ?? { n: 0, latest: 0 },
    };
  }));
}
export type ShopFrame = Awaited<ReturnType<typeof shopFrames>>[number];

import "server-only";
import { sql } from "kysely";
import { servicesState } from "@/core/admin-input";
import { invoiceNo } from "@/core/billing";
import type { AttemptKind } from "@/core/guard";
import type { AdKind } from "@/core/marketing";
import { orderNo } from "@/core/orders";
import { asMember } from "@/db";
import type { IconName } from "@/ui/Icon";
import { toldBy } from "./alerts";
import { alertsOf } from "./loyalty";
import { gotOf } from "./messages";
import type { Tx } from "./menu";

/* The bell of a shop: what guests did in the last 14 days. PostgreSQL shows every person only what they may see. */

const NEWS_DAYS = 14;
/** Orders, calls and reservations that came from guests, and for the owner also invoices and answers about the subscription. The manager also sees answers about services, reviews, complaints messages that a colleague sent and answers of Klopa, the owner private messages. */
const events = sql`(select id, branch_id, created_at as at from orders where source = 'guest' union all select id, branch_id, closed_at from orders where source = 'guest' and status = 'cancelled' union all select id, branch_id, created_at from bookings where source = 'guest' union all select i.id, x.branch_id, i.sent_at from invoices i join invoice_shops x on x.invoice_id = i.id where i.sent_at is not null union all select id, branch_id, answered_at from plan_requests where answered_at is not null union all select id, branch_id, decided_at from service_requests where status in ('approved', 'rejected') union all select id, branch_id, at from reviews union all select id, branch_id, at from feedback union all select id, branch_id, at from complaints union all select s.id, c.branch_id, s.at from klopa_case_steps s join klopa_cases c on c.id = s.case_id where c.source = 'shop' and s.step in ('answer', 'done') union all select id, branch_id, at from messages where user_id <> private.user_id() union all select id, branch_id, answered_at from ad_campaigns where answered_at is not null and not by_klopa union all select id, branch_id, at from favourite_alerts union all select id, branch_id, answered_at from ad_attempts where status in ('warned', 'stopped'))`;

/** Unusual changes of loyalty cards, for the owner and manager of shops with a programme. */
async function loyaltyAlerts(db: Tx, branches: string[]) {
  const { rows } = await sql<{ id: string }>`select id from branches where id in (${sql.join(branches)}) and private.manages_branch(id) and private.has_function(id, 'loyalty')`.execute(db);
  return alertsOf(db, rows.map((r) => r.id));
}

export const unreadNews = (me: string, only: string[]) =>
  asMember(me, async (db) => {
    const { rows } = await sql<{ branch_id: string; n: string; latest: Date }>`select e.branch_id, count(*) as n, max(e.at) as latest from ${events} e left join shop_seen s on s.branch_id = e.branch_id and s.user_id = ${me}
      where e.branch_id in (${sql.join(only)}) and e.at > greatest(now() - make_interval(days => ${NEWS_DAYS}::integer), coalesce(s.seen_at, '-infinity')) group by e.branch_id`.execute(db);
    const news = new Map(rows.map((r) => [r.branch_id, { n: Number(r.n), latest: r.latest.getTime() }])), alerts = await loyaltyAlerts(db, only), seen = new Map((await db.selectFrom("shop_seen").select(["branch_id", "seen_at"]).where("user_id", "=", me).execute()).map((s) => [s.branch_id, s.seen_at.getTime()]));
    for (const [branch, list] of alerts) {
      const fresh = list.filter((a) => a.at > (seen.get(branch) ?? 0)), now = news.get(branch) ?? { n: 0, latest: 0 };
      if (fresh.length) news.set(branch, { n: now.n + fresh.length, latest: Math.max(now.latest, ...fresh.map((a) => a.at)) });
    }
    return news;
  });

export const readShopNews = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const since = sql<Date>`now() - make_interval(days => ${NEWS_DAYS}::integer)`, seen = (await db.selectFrom("shop_seen").select("seen_at").where("user_id", "=", me).where("branch_id", "=", branch).executeTakeFirst())?.seen_at ?? new Date(0);
    const orders = await db.selectFrom("orders").select(["id", "kind", "channel", "status", "closed_at", "name", "number", "table_name", "total", "created_at"]).where("branch_id", "=", branch).where("source", "=", "guest").where("created_at", ">", since).orderBy("created_at", "desc").limit(300).execute();
    const bookings = await db.selectFrom("bookings").select(["id", "name", "guests", "at", "created_at"]).where("branch_id", "=", branch).where("source", "=", "guest").where("created_at", ">", since).orderBy("created_at", "desc").limit(300).execute();
    const invoices = await db.selectFrom("invoices").select(["id", "sent_at", "number", "year", "month", "total"]).where("id", "in", db.selectFrom("invoice_shops").select("invoice_id").where("branch_id", "=", branch)).where("sent_at", ">", since).execute();
    const answers = await db.selectFrom("plan_requests").select(["id", "answered_at", "status", "reason"]).where("branch_id", "=", branch).where("answered_at", ">", since).execute();
    const services = await db.selectFrom("service_requests as r").leftJoin("service_history as h", "h.request_id", "r.id").select(["r.id", "r.decided_at", "r.status", "r.reason", "r.services", "r.listed", "h.services as out", "h.listed as out_listed"]).where("r.branch_id", "=", branch).where("r.status", "in", ["approved", "rejected"]).where("r.decided_at", ">", since).execute();
    const reviews = await db.selectFrom("reviews").select(["id", "at", "stars", "name", "text"]).where("branch_id", "=", branch).where("at", ">", since).execute();
    const messages = await db.selectFrom("feedback").select(["id", "at", "text"]).where("branch_id", "=", branch).where("at", ">", since).execute();
    const complaints = await db.selectFrom("complaints as c").innerJoin("orders as o", "o.id", "c.order_id").select(["c.id", "c.at", "c.text", "o.number"]).where("c.branch_id", "=", branch).where("c.at", ">", since).execute();
    const helped = await db.selectFrom("klopa_case_steps as s").innerJoin("klopa_cases as c", "c.id", "s.case_id").select(["s.id", "s.at", "s.step", "s.text"]).where("c.branch_id", "=", branch).where("c.source", "=", "shop").where("s.step", "in", ["answer", "done"]).where("s.at", ">", since).execute();
    const alerts = (await loyaltyAlerts(db, [branch])).get(branch) ?? [];
    const sent = await db.selectFrom("messages").select(["id", "at", "title", "user_id"]).where("branch_id", "=", branch).where("at", ">", since).execute(), got = await gotOf(db, sent.map((m) => m.id));
    const places = await db.selectFrom("ad_campaigns").select(["id", "answered_at", "status", "kind", "days", "reason"]).where("branch_id", "=", branch).where("by_klopa", "=", false).where("answered_at", ">", since).execute();
    const told = await db.selectFrom("favourite_alerts").select(["id", "at", "kind"]).where("branch_id", "=", branch).where("at", ">", since).execute(), people = await toldBy(db, told.map((a) => a.id));
    const warned = await db.selectFrom("ad_attempts").select(["id", "answered_at", "status", "kind", "text"]).where("branch_id", "=", branch).where("status", "in", ["warned", "stopped"]).where("answered_at", ">", since).execute();
    const icon: Record<string, IconName> = { order: "board", waiter: "bell", bill: "receipt" };
    return [
      ...orders.map((o) => ({ id: o.id, at: o.created_at, kind: o.channel === "tables" ? o.kind as "order" | "waiter" | "bill" : o.channel as "pickup" | "delivery", icon: o.channel === "tables" ? icon[o.kind] : o.channel === "delivery" ? "bike" as IconName : "bag" as IconName, name: o.name, table: o.table_name, number: o.number, total: o.total, page: "orders" })),
      ...orders.filter((o) => o.status === "cancelled").map((o) => ({ id: `${o.id}x`, at: o.closed_at!, kind: "cancelled" as const, icon: "x" as IconName, name: o.name, table: o.table_name, number: o.number, total: o.total, page: "history" })),
      ...bookings.map((b) => ({ id: b.id, at: b.created_at, kind: "booking" as const, icon: "calendar" as IconName, name: b.name, guests: b.guests, when: b.at.getTime(), page: "reservations" })),
      ...invoices.map((i) => ({ id: i.id, at: i.sent_at!, kind: "invoice" as const, icon: "receipt" as IconName, no: invoiceNo(i.number, i.year), month: i.month, total: i.total!, page: `billing/${i.id}` })),
      ...answers.map((r) => ({ id: r.id, at: r.answered_at!, kind: r.status as "approved" | "rejected", icon: "tags" as IconName, about: "plan" as const, reason: r.reason, other: false, page: "billing" })),
      ...services.map((r) => ({ id: r.id, at: r.decided_at!, kind: r.status as "approved" | "rejected", icon: "tags" as IconName, about: "services" as const, reason: r.reason, other: Boolean(r.out && servicesState(r.out, r.out_listed!, null) !== servicesState(r.services, r.listed, null)), page: "services" })),
      ...reviews.map((r) => ({ id: r.id, at: r.at, kind: "review" as const, icon: "star" as IconName, stars: r.stars, text: [r.name, r.text].filter(Boolean).join(": "), page: "reviews" })),
      ...messages.map((m) => ({ id: m.id, at: m.at, kind: "feedback" as const, icon: "edit" as IconName, text: m.text, page: "google" })),
      ...complaints.map((c) => ({ id: c.id, at: c.at, kind: "complaint" as const, icon: "flag" as IconName, text: `${orderNo(c.number)}. ${c.text}`, page: "complaints" })),
      ...helped.map((s) => ({ id: s.id, at: s.at, kind: s.step === "done" ? "helped" as const : "answered" as const, icon: "flag" as IconName, text: s.text, page: "help" })),
      ...alerts.map((a) => ({ id: a.id, at: new Date(a.at), kind: "loyalty" as const, icon: "flag" as IconName, alert: a.kind, who: a.who, n: a.n, page: "loyalty?tab=log" })),
      ...sent.map((m) => ({ id: m.id, at: m.at, kind: "sent" as const, icon: "send" as IconName, text: m.title, n: got.get(m.id) ?? 0, mine: m.user_id === me, page: "messages" })),
      ...places.map((c) => ({ id: c.id, at: c.answered_at!, kind: "ad" as const, icon: "megaphone" as IconName, yes: c.status === "approved", place: c.kind as AdKind, days: c.days, reason: c.reason, page: "marketing" })),
      ...told.map((a) => ({ id: a.id, at: a.at, kind: "told" as const, icon: "heart" as IconName, about: a.kind as "delivery" | "sale", n: people.get(a.id) ?? 0, page: "marketing" })),
      ...warned.map((a) => ({ id: a.id, at: a.answered_at!, kind: "warned" as const, icon: "flag" as IconName, answer: a.status as "warned" | "stopped", why: a.kind as AttemptKind, words: a.text, page: "marketing" })),
    ].sort((a, b) => b.at.getTime() - a.at.getTime()).map((n) => ({ ...n, fresh: n.at > seen && !(n.kind === "sent" && n.mine) }));
  });

export const markShopSeen = (me: string, branch: string) =>
  asMember(me, (tx) => tx.insertInto("shop_seen").values({ user_id: me, branch_id: branch, seen_at: new Date() }).onConflict((c) => c.columns(["user_id", "branch_id"]).doUpdateSet({ seen_at: new Date() })).execute());

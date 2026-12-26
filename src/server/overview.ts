import "server-only";
import { sql, type RawBuilder } from "kysely";
import { gotOf } from "./messages";
import type { SuggestionStatus } from "@/core/suggestions";
import type { TextKey } from "@/i18n/texts";
import { asMember } from "@/db";
import { formatMoney } from "@/core/menu";
import type { IconName } from "@/ui/Icon";
import type { Tone } from "@/ui/kit";

export const NEWS_DAYS = 14;
const TODAY = sql`(now() at time zone 'Europe/Sarajevo')::date`;

export type News = { id: string; at: Date; icon: IconName; tone: Tone; title: TextKey; /** For {n} in the title. */ n?: number | string; text: string; /** Added to the text: how many. */ many?: { n: number; of: "messages" | "customers" }; href: string; /** The new status of a suggestion. */ status?: SuggestionStatus };
/** A comment can be very long. */
const short = (x: string) => (x.length > 160 ? `${x.slice(0, 160)}…` : x);

/** What happened in the last 14 days. It is read from the records themselves, so nothing is stored twice. Only "last seen" is saved. */
export const readNews = (me: string) =>
  asMember(me, async (db) => {
    const since = sql<Date>`now() - make_interval(days => ${NEWS_DAYS}::integer)`, morning = sql<Date>`((c.remind_on + time '08:00') at time zone 'Europe/Sarajevo')`;
    const applied = await db.selectFrom("applications as a").innerJoin("cities as c", "c.id", "a.city_id").select(["a.id", "a.created_at", "a.name", "c.name as city"]).where("a.created_at", ">", since).where("a.cleared_at", "is", null).execute();
    const shops = await db.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").select(["b.id", "b.slug", "b.created_at", "b.name", "c.name as city"]).where("b.created_at", ">", since).execute();
    const asked = await db.selectFrom("service_requests as r").innerJoin("branches as b", "b.id", "r.branch_id").select(["r.id", "b.slug", "b.name", "r.at"]).where("r.at", ">", since).where("r.status", "<>", "replaced").execute();
    const plans = await db.selectFrom("plan_requests as r").innerJoin("branches as b", "b.id", "r.branch_id").select(["r.id", "b.slug", "b.name", "r.at"]).where("r.at", ">", since).execute();
    const reminders = await db.selectFrom("shop_crm as c").innerJoin("branches as b", "b.id", "c.branch_id").select(["b.id", "b.slug", "b.name", "c.remind_text", morning.as("at")])
      .where(morning, ">", since).where(morning, "<=", sql<Date>`now()`).execute();
    const customers = await db.selectFrom("customers as c").innerJoin("users as u", "u.id", "c.user_id").select(["u.id", "u.name", "c.phone", "c.created_at"]).where("c.created_at", ">", since).execute();
    const cases = await db.selectFrom("klopa_cases as c").leftJoin("branches as b", "b.id", "c.branch_id").select(["c.id", "c.source", "c.at", "c.text", "b.name"]).where("c.at", ">", since).execute();
    const bad = await db.selectFrom("reviews as r").innerJoin("branches as b", "b.id", "r.branch_id").select(["r.id", "r.at", "r.stars", "r.text", "b.name", "b.slug"]).where("r.at", ">", since).where("r.stars", "<", 3).execute();
    const bought = await db.selectFrom("message_purchases as p").innerJoin("branches as b", "b.id", "p.branch_id").select(["p.id", "p.at", "p.count", "p.price", "b.name"]).where("p.at", ">", since).execute();
    const sent = await db.selectFrom("messages as m").innerJoin("branches as b", "b.id", "m.branch_id").select(["m.id", "m.at", "m.title", "b.name"]).where("m.at", ">", since).execute(), got = await gotOf(db, sent.map((m) => m.id));
    const wanted = await db.selectFrom("ad_campaigns as a").innerJoin("branches as b", "b.id", "a.branch_id").select(["a.id", "a.asked_at", "a.price", "b.name"]).where("a.status", "=", "pending").where("a.asked_at", ">", since).execute();
    const tries = await db.selectFrom("ad_attempts as a").innerJoin("branches as b", "b.id", "a.branch_id").select(["a.id", "a.at", "a.text", "b.name"]).where("a.at", ">", since).execute();
    // Suggestions, and what the other Admins did with them. Nobody hears about the own work.
    const ideas = await db.selectFrom("suggestions").select(["id", "number", "at", "author", "text"]).where("at", ">", since).where((e) => e.or([e("author_id", "is", null), e("author_id", "<>", me)])).orderBy("at", "desc").limit(200).execute();
    const talk = await db.selectFrom("suggestion_events as e").innerJoin("suggestions as s", "s.id", "e.suggestion_id").innerJoin("users as u", "u.id", "e.user_id").leftJoin("suggestion_seen as m", (j) => j.onRef("m.suggestion_id", "=", "s.id").on("m.user_id", "=", me))
      .select(["e.id", "e.at", "e.what", "e.after", "s.number", "s.text", "u.name as who", "m.seen_at"]).where("e.what", "in", ["comment", "status"]).where("e.user_id", "<>", me).where("e.at", ">", since).orderBy("e.at", "desc").limit(200).execute();
    const read = new Set(talk.filter((e) => e.what === "comment" && e.seen_at && e.seen_at >= e.at).map((e) => e.id)), page = (n: number, tab: string) => `/suggestions?status=all&q=%23${n}&open=${tab}`;
    const seen = (await db.selectFrom("admin_seen").select("seen_at").where("user_id", "=", me).executeTakeFirst())?.seen_at ?? new Date(0);
    const news: News[] = [
      ...applied.map((a): News => ({ id: a.id, at: a.created_at, icon: "flag", tone: "amber", title: "feed.application", text: `${a.name}, ${a.city}`, href: "/applications" })),
      ...shops.map((s): News => ({ id: s.id, at: s.created_at, icon: "store", tone: "green", title: "feed.shop", text: `${s.name}, ${s.city}`, href: `/shop/${s.slug}` })),
      ...asked.map((s): News => ({ id: s.id, at: s.at, icon: "tags", tone: "amber", title: "feed.request", text: s.name, href: `/shop/${s.slug}/services` })),
      ...plans.map((s): News => ({ id: s.id, at: s.at, icon: "tags", tone: "amber", title: "feed.planAsk", text: s.name, href: `/shop/${s.slug}/package` })),
      ...customers.map((c): News => ({ id: c.id, at: c.created_at, icon: "user", tone: "green", title: "feed.newCustomer", text: `${c.name}, ${c.phone}`, href: `/customers?q=${encodeURIComponent(c.phone)}` })),
      ...cases.map((c): News => ({ id: c.id, at: c.at, icon: "flag", tone: "red", title: c.source === "shop" ? "feed.caseShop" : "feed.caseCustomer", text: [c.name, c.text].filter(Boolean).join(": "), href: "/cases" })),
      ...bad.map((r): News => ({ id: r.id, at: r.at, icon: "star", tone: "red", title: "feed.review", n: r.stars, text: [r.name, r.text].filter(Boolean).join(". "), href: `/as/${r.slug}/reviews` })),
      ...bought.map((p): News => ({ id: p.id, at: p.at, icon: "cash", tone: "green", title: "feed.bought", text: `${p.name}, ${formatMoney(p.price)}`, many: { n: p.count, of: "messages" }, href: "/messages" })),
      ...sent.map((m): News => ({ id: m.id, at: m.at, icon: "send", tone: "blue", title: "feed.sentBy", n: m.name, text: m.title, many: { n: got.get(m.id) ?? 0, of: "customers" }, href: "/messages" })),
      ...wanted.map((a): News => ({ id: a.id, at: a.asked_at, icon: "megaphone", tone: "amber", title: "feed.adAsk", text: `${a.name}, ${formatMoney(a.price)}`, href: "/marketing?tab=requests" })),
      ...tries.map((a): News => ({ id: a.id, at: a.at, icon: "flag", tone: "red", title: "feed.abuse", text: `${a.name}: „${a.text}“`, href: "/marketing?tab=rules" })),
      ...ideas.map((s): News => ({ id: s.id, at: s.at, icon: "bulb", tone: "amber", title: "feed.sgNew", n: s.number, text: `${s.author}: ${short(s.text)}`, href: page(s.number, "info") })),
      ...talk.map((e): News => (e.what === "comment" ? { id: e.id, at: e.at, icon: "chat", tone: "blue", title: "feed.sgComment", n: e.number, text: `${e.who}: ${short(e.after)}`, href: page(e.number, "talk") }
        : { id: e.id, at: e.at, icon: "bulb", tone: e.after === "rejected" ? "red" : "green", title: "feed.sgStatus", n: e.number, status: e.after as SuggestionStatus, text: `${e.who}. ${short(e.text)}`, href: page(e.number, "info") })),
      ...reminders.map((s): News => ({ id: `${s.id}m`, at: s.at, icon: "bell", tone: "amber", title: "crm.remind", text: `${s.name}: ${s.remind_text}`, href: `/shop/${s.slug}/crm` })),
    ];
    return news.sort((a, b) => b.at.getTime() - a.at.getTime()).map((n) => ({ ...n, fresh: n.at > seen && !read.has(n.id) }));
  });

export const markSeen = (me: string) =>
  asMember(me, (tx) => tx.insertInto("admin_seen").values({ user_id: me }).onConflict((c) => c.column("user_id").doUpdateSet({ seen_at: new Date() })).execute());

export const listTowns = (me: string) => asMember(me, (db) => db.selectFrom("cities").select(["id", "name"]).orderBy("position").execute());

/** The first page of Admin. The income is in src/server/billing.ts. */
export const readOverview = (me: string, days: number) =>
  asMember(me, async (db) => {
    const start = sql`(${TODAY} - ${days - 1}::integer)`, from = sql`(${start}::timestamp at time zone 'Europe/Sarajevo')`;
    const one = async (query: RawBuilder<{ n: string }>) => Number((await query.execute(db)).rows[0].n);
    const shops = await db.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").select(["b.id", "b.slug", "b.name", "b.status", "c.name as city"]).orderBy("b.name").execute();
    const types = await db.selectFrom("branch_types as x").innerJoin("business_types as t", "t.id", "x.type_id").innerJoin("branches as b", "b.id", "x.branch_id").select(["t.id", "t.name_bs", "t.name_en"]).where("b.status", "=", "active").execute();
    const perDay = await sql<{ day: string; n: string }>`select d::date::text as day, (select count(*) from audit_log l where l.branch_id is not null and l.action <> 'opened_as_shop' and (l.at at time zone 'Europe/Sarajevo')::date = d::date) as n
      from generate_series(${start}::timestamp, ${TODAY}::timestamp, interval '1 day') d order by d`.execute(db);
    const busy = await sql<{ id: string; n: string; last: Date }>`select branch_id as id, count(*) as n, max(at) as last from audit_log where branch_id is not null and action <> 'opened_as_shop' and at >= ${from} group by branch_id order by count(*) desc, max(at) desc limit 8`.execute(db);
    return {
      shops, types, perDay: perDay.rows.map((r) => ({ day: r.day, n: Number(r.n) })), busy: busy.rows.map((x) => ({ n: Number(x.n), last: x.last, shop: shops.find((s) => s.id === x.id)! })),
      sold: (await sql<{ n: string; total: string }>`select count(*) as n, coalesce(sum(total), 0) as total from orders where kind = 'order' and status = 'completed' and (issue = '' or paid_at is not null) and created_at >= ${from}`.execute(db)).rows.map((r) => ({ n: Number(r.n), total: Number(r.total) }))[0],
      customers: await one(sql`select count(*) as n from customers`),
      applied: await one(sql`select count(*) as n from applications where created_at >= ${from}`),
      dishes: await one(sql`select count(*) as n from dishes where not draft`),
      photos: await one(sql`select count(*) as n from photos`),
      accounts: await one(sql`select count(distinct m.user_id) as n from memberships m join users u on u.id = m.user_id where not u.disabled`),
      open: await db.selectFrom("applications").select(["id", "name"]).where("status", "=", "new").orderBy("created_at").execute(),
      asked: await db.selectFrom("service_requests as r").innerJoin("branches as b", "b.id", "r.branch_id").select(["b.id", "b.slug", "b.name"]).where("r.status", "=", "pending").orderBy("r.at").execute(),
      cases: await db.selectFrom("klopa_cases as c").leftJoin("branches as b", "b.id", "c.branch_id").select(["c.id", "c.source", "c.text", "b.name"]).where("c.status", "=", "open").orderBy("c.at").execute(),
      ads: await db.selectFrom("ad_campaigns as a").innerJoin("branches as b", "b.id", "a.branch_id").select(["a.id", "b.name"]).where("a.status", "=", "pending").orderBy("a.asked_at").execute(),
      tries: await db.selectFrom("ad_attempts as a").innerJoin("branches as b", "b.id", "a.branch_id").select(["a.id", "b.name"]).where("a.status", "=", "open").orderBy("a.at").execute(),
      promo: await one(sql`select (select coalesce(sum(price), 0) from ad_campaigns where status = 'approved' and answered_at >= ${from}) + (select coalesce(sum(price), 0) from message_purchases where at >= ${from}) as n`),
      reminders: await db.selectFrom("shop_crm as c").innerJoin("branches as b", "b.id", "c.branch_id").select(["b.id", "b.slug", "b.name", "c.remind_text"]).where(sql<boolean>`c.remind_on <= ${TODAY}`).orderBy("c.remind_on").execute(),
    };
  });

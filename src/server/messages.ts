import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { formatMoney, plain } from "@/core/menu";
import type { messageBalance, messageHide, messageMute, messagePrices, messagesBuy, messageSend } from "@/core/message-input";
import { AUDIENCES, AWAY_DAYS, REGULAR, RESULT_DAYS, totalPrice, type Audience, type MessagePrice } from "@/core/messages";
import { asMember, asSystem, systemDb } from "@/db";
import { NotAllowed, Refused, writeLog } from "./accounts";
import { codeWorks } from "./codes";
import { checkTexts } from "./guard";
import { logForShop, type Tx } from "./menu";

/* Messages of a shop to its customers. PostgreSQL lets the people of a shop only read them, so buying and sending go through this file, which first checks who asks.
   A shop sees how many people got, opened and followed a message, never who they are. The rules without a database are in src/core/messages.ts. */

const days = (n: number) => sql`make_interval(days => ${n}::integer)`;

/** What this person may do here. Klopa looks at the page of a shop, but does not buy or write for it. */
async function rights(tx: Tx, branch: string) {
  const { rows } = await sql<{ manages: boolean; admin: boolean; owner: boolean; open: boolean }>`select private.manages_branch(b.id) as manages, private.is_admin() as admin, private.is_owner(b.business_id) as owner,
    b.status = 'active' and not exists (select 1 from ad_blocks x where x.branch_id = b.id) and private.has_function(b.id, 'messages') as open from branches b where b.id = ${branch}`.execute(tx);
  if (!rows[0]?.manages) throw new NotAllowed();
  return rows[0];
}

/** Customers who would get a message now: they allowed offers, did not turn this shop off, are not blocked and live in the same town. Needs all rights. */
const receivers = (branch: string, who: Audience) => {
  const mine = sql`from orders o where o.branch_id = b.id and o.customer_id = c.user_id and o.kind = 'order' and o.status = 'completed'`;
  const fits = {
    all: sql`(exists (select 1 ${mine}) or exists (select 1 from favourites f where f.user_id = c.user_id and f.branch_id = b.id))`,
    regular: sql`(select count(*) ${mine} and o.created_at > now() - ${days(REGULAR.days)}) >= ${REGULAR.orders}::integer`,
    away: sql`(select max(o.created_at) ${mine}) < now() - ${days(AWAY_DAYS)}`,
  };
  return sql`select c.user_id from customers c join users u on u.id = c.user_id join branches b on b.id = ${branch}
    where c.offers and not u.disabled and ${fits[who]}
      and not exists (select 1 from muted_shops x where x.user_id = c.user_id and x.branch_id = b.id)
      and not exists (select 1 from phone_blocks p where p.phone_key = c.phone_key and (p.branch_id is null or p.branch_id = b.id))
      and coalesce((select a.city_id from customer_addresses a where a.user_id = c.user_id order by a.chosen_at desc limit 1), b.city_id) = b.city_id`;
};

/** How many people got, opened and followed each message. Needs all rights. */
async function resultsOf(tx: Tx, ids: string[]) {
  if (!ids.length) return new Map<string, Result>();
  const { rows } = await sql<{ id: string; got: string; read: string; ordered: string; sales: string }>`select m.id, r.got, r.read, x.ordered, x.sales from messages m,
      lateral (select count(*) as got, count(read_at) as read from message_receivers where message_id = m.id) r,
      lateral (select count(distinct o.customer_id) as ordered, coalesce(sum(o.total) filter (where o.status = 'completed'), 0) as sales from orders o join message_receivers g on g.message_id = m.id and g.user_id = o.customer_id
        where o.branch_id = m.branch_id and o.kind = 'order' and o.created_at > m.at and o.created_at < m.at + ${days(RESULT_DAYS)} and o.status not in ('rejected', 'cancelled')) x
    where m.id in (${sql.join(ids)})`.execute(tx);
  return new Map(rows.map((r) => [r.id, { got: Number(r.got), read: Number(r.read), ordered: Number(r.ordered), sales: Number(r.sales) }]));
}
type Result = { got: number; read: number; ordered: number; sales: number };
/** Only how many people got them, for the bells. Call it inside asMember, with messages that this person may see. */
export async function gotOf(tx: Tx, ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  const rows = await asSystem(tx, () => tx.selectFrom("message_receivers").select(["message_id", (e) => e.fn.countAll<string>().as("n")]).where("message_id", "in", ids).groupBy("message_id").execute());
  return new Map(rows.map((r) => [r.message_id, Number(r.n)]));
}

/** Empty for people who may not see prices of Klopa. */
const pricesIn = async (tx: Tx): Promise<MessagePrice[]> => (await tx.selectFrom("message_prices").selectAll().orderBy("from_count").execute()).map((p) => ({ from: p.from_count, price: p.price }));

// ---------- The shop ----------
/** The page of a shop. Only the owner gets prices, because managers do not see what Klopa costs. */
export const readShopMessages = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    const r = await rights(tx, branch), left = (await tx.selectFrom("message_stock").select("left_count").where("branch_id", "=", branch).executeTakeFirst())?.left_count ?? 0;
    const sent = await tx.selectFrom("messages").select(["id", "at", "audience", "title", "text", "code"]).where("branch_id", "=", branch).orderBy("at", "desc").limit(100).execute();
    const prices = r.owner ? await pricesIn(tx) : [];
    const { counts, results } = await asSystem(tx, async () => {
      const { rows } = await sql<Record<Audience, string>>`select ${sql.join(AUDIENCES.map((a) => sql`(select count(*) from (${receivers(branch, a)}) x) as ${sql.ref(a)}`))}`.execute(tx);
      return { counts: { all: Number(rows[0].all), regular: Number(rows[0].regular), away: Number(rows[0].away) }, results: await resultsOf(tx, sent.map((m) => m.id)) };
    });
    return { left, prices, counts, open: r.open && !r.admin, sent: sent.map((m) => ({ ...m, at: m.at.getTime(), audience: m.audience as Audience, ...results.get(m.id)! })) };
  });
export type ShopMessages = Awaited<ReturnType<typeof readShopMessages>>;

/** Bought at once, without waiting for Admin. The price goes on the invoice of this month. */
export const buyMessages = (me: string, d: z.output<typeof messagesBuy>) =>
  asMember(me, async (tx) => {
    const r = await rights(tx, d.branch);
    if (!r.owner || !r.open) throw new NotAllowed();
    if (totalPrice(await pricesIn(tx), d.howMany) !== d.price) throw new Refused("msg.newPrice"); // Admin changed the list meanwhile
    const done = await asSystem(tx, async () => {
      const row = await tx.insertInto("message_purchases").values({ id: d.once, branch_id: d.branch, count: d.howMany, price: d.price, user_id: me }).onConflict((c) => c.column("id").doNothing()).returning("id").executeTakeFirst();
      if (row) await tx.insertInto("message_stock").values({ branch_id: d.branch, left_count: d.howMany }).onConflict((c) => c.column("branch_id").doUpdateSet((e) => ({ left_count: e("message_stock.left_count", "+", d.howMany) }))).execute();
      return Boolean(row);
    });
    if (done) await logForShop(tx, me, d.branch, "messages_bought", `${d.howMany}, ${formatMoney(d.price)}`);
  });

/** One sending uses one message, however many customers get it. */
export async function sendMessage(me: string, d: z.output<typeof messageSend>) {
  await checkTexts(me, d.branch, "message", [d.msgTitle, d.msgText]);
  await asMember(me, async (tx) => {
    const r = await rights(tx, d.branch);
    if (r.admin || !r.open) throw new NotAllowed();
    if (d.msgCode && !(await codeWorks(tx, d.branch, d.msgCode))) throw new Refused("promo.bad");
    const done = await asSystem(tx, async () => {
      const row = await tx.insertInto("messages").values({ id: d.once, branch_id: d.branch, audience: d.who, title: d.msgTitle, text: d.msgText, code: d.msgCode, user_id: me }).onConflict((c) => c.column("id").doNothing()).returning("id").executeTakeFirst();
      if (!row) return false;
      const used = await tx.updateTable("message_stock").set((e) => ({ left_count: e("left_count", "-", 1) })).where("branch_id", "=", d.branch).where("left_count", ">", 0).executeTakeFirst();
      if (!used.numUpdatedRows) throw new Refused("msg.limit");
      const got = await sql`insert into message_receivers (message_id, user_id) select ${d.once}::uuid, x.user_id from (${receivers(d.branch, d.who)}) x`.execute(tx);
      if (!got.numAffectedRows) throw new Refused("msg.nobody");
      return true;
    });
    if (done) await logForShop(tx, me, d.branch, "message_sent", d.msgTitle);
  });
}

// ---------- The customer ----------
/** Turns the messages of one shop off or on again. */
export async function muteShop(me: string, d: z.output<typeof messageMute>) {
  const shop = await systemDb().selectFrom("branches").select("id").where("slug", "=", d.slug).executeTakeFirst();
  if (!shop) throw new NotAllowed();
  if (d.on) await systemDb().insertInto("muted_shops").values({ user_id: me, branch_id: shop.id }).onConflict((c) => c.doNothing()).execute();
  else await systemDb().deleteFrom("muted_shops").where("user_id", "=", me).where("branch_id", "=", shop.id).execute();
}
/** Offers under the bell. What Klopa hid and shops that are not active are left out. */
export const readMyMessages = (me: string, from: Date) =>
  systemDb().selectFrom("message_receivers as r").innerJoin("messages as m", "m.id", "r.message_id").innerJoin("branches as b", "b.id", "m.branch_id")
    .leftJoin("muted_shops as x", (j) => j.onRef("x.branch_id", "=", "m.branch_id").onRef("x.user_id", "=", "r.user_id"))
    .select(["m.id", "m.at", "m.title", "m.text", "m.code", "b.slug", "b.name", "b.color", "b.logo_text", sql<boolean>`x.user_id is not null`.as("muted")])
    .where("r.user_id", "=", me).where("m.hidden", "=", false).where("b.status", "=", "active").where("m.at", ">", from).execute();
/** The customer opened the page with all notifications. */
export const markMessagesRead = (me: string) =>
  systemDb().updateTable("message_receivers as r").set({ read_at: new Date() }).where("r.user_id", "=", me).where("r.read_at", "is", null)
    .where((e) => e.exists(e.selectFrom("messages as m").select("m.id").whereRef("m.id", "=", "r.message_id").where("m.hidden", "=", false))).execute();

// ---------- Klopa ----------
export const SHOWN_MESSAGES = 40, INCOME_DAYS = 30;
export const readAllMessages = (me: string, q: string) =>
  asMember(me, async (tx) => {
    const { rows: [may] } = await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx);
    if (!may.ok) throw new NotAllowed();
    const wanted = plain(q), all = await tx.selectFrom("messages as m").innerJoin("branches as b", "b.id", "m.branch_id").select(["m.id", "m.at", "m.title", "m.text", "m.code", "m.hidden", "b.name as shop"]).orderBy("m.at", "desc").limit(2000).execute();
    const found = all.filter((m) => !q || plain(`${m.shop} ${m.title} ${m.text}`).includes(wanted)), list = found.slice(0, SHOWN_MESSAGES), since = sql`now() - ${days(INCOME_DAYS)}`;
    return asSystem(tx, async () => {
      const { rows: shops } = await sql<{ id: string; name: string; status: string; bought: string; paid: string; sent: string; left: number }>`select b.id, b.name, b.status, coalesce(p.n, 0) as bought, coalesce(p.price, 0) as paid,
          (select count(*) from messages m where m.branch_id = b.id and m.at > ${since}) as sent, coalesce(s.left_count, 0) as left
        from branches b left join message_stock s on s.branch_id = b.id left join (select branch_id, sum(count) as n, sum(price) as price from message_purchases where at > ${since} group by branch_id) p on p.branch_id = b.id order by b.name`.execute(tx);
      const { rows: [last] } = await sql<{ got: string; read: string }>`select count(*) as got, count(r.read_at) as read from message_receivers r join messages m on m.id = r.message_id where m.at > ${since}`.execute(tx);
      const results = await resultsOf(tx, list.map((m) => m.id)), numbers = shops.map((s) => ({ ...s, bought: Number(s.bought), paid: Number(s.paid), sent: Number(s.sent) }));
      return {
        prices: await pricesIn(tx), found: found.length, list: list.map((m) => ({ ...m, at: m.at.getTime(), ...results.get(m.id)! })), active: numbers.filter((s) => s.status === "active"),
        shops: numbers.filter((s) => s.bought || s.sent || s.left).sort((a, b) => b.paid - a.paid), income: numbers.reduce((n, s) => n + s.paid, 0), sent: numbers.reduce((n, s) => n + s.sent, 0), got: Number(last.got), read: Number(last.read),
      };
    });
  });
export type AllMessages = Awaited<ReturnType<typeof readAllMessages>>;

/** Customers no longer see it. The shop still does. */
export const hideMessage = (me: string, d: z.output<typeof messageHide>) =>
  asMember(me, async (tx) => {
    const row = await tx.updateTable("messages").set({ hidden: d.hidden }).where("id", "=", d.id).returning(["branch_id", "title"]).executeTakeFirst();
    if (!row) throw new NotAllowed();
    await logForShop(tx, me, row.branch_id, d.hidden ? "message_hidden" : "message_shown", row.title);
  });

/** A gift or a correction. The shop pays nothing for it. */
export const setBalance = (me: string, d: z.output<typeof messageBalance>) =>
  asMember(me, async (tx) => {
    const old = (await tx.selectFrom("message_stock").select("left_count").where("branch_id", "=", d.branch).forUpdate().executeTakeFirst())?.left_count ?? 0;
    const row = await tx.insertInto("message_stock").values({ branch_id: d.branch, left_count: d.balance }).onConflict((c) => c.column("branch_id").doUpdateSet((e) => ({ left_count: d.add ? e("message_stock.left_count", "+", d.balance) : e.val(d.balance) }))).returning("left_count").executeTakeFirst();
    if (!row) throw new NotAllowed();
    if (row.left_count !== old) await logForShop(tx, me, d.branch, "messages_balance", `${old} → ${row.left_count}`);
  });

export const saveMessagePrices = (me: string, list: z.output<typeof messagePrices>) =>
  asMember(me, async (tx) => {
    const { rows: [may] } = await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx);
    if (!may.ok) throw new NotAllowed();
    await tx.deleteFrom("message_prices").execute();
    await tx.insertInto("message_prices").values(list.map((p) => ({ from_count: p.from, price: p.price }))).execute();
    await writeLog(tx, me, null, "settings_changed", { key: "plat.messages" });
  });

// ---------- Reports ----------
/** What the messages of these days brought in. `cost` is null for a manager, who does not see prices of Klopa. The caller has checked the person. */
export async function messageReturn(tx: Tx, branch: string, from: Date, to: Date, channel: string) {
  const { rows: [pays] } = await sql<{ ok: boolean }>`select private.pays_for(${branch}) as ok`.execute(tx);
  return asSystem(tx, async () => {
    const { rows: [x] } = await sql<{ sent: string; each: string | null; n: string; value: string }>`select (select count(*) from messages where branch_id = ${branch} and at >= ${from} and at < ${to}) as sent,
      (select sum(price)::numeric / sum(count) from message_purchases where branch_id = ${branch}) as each, count(*) as n, coalesce(sum(o.total), 0) as value
      from orders o where o.branch_id = ${branch} and o.kind = 'order' and o.status = 'completed' and o.created_at >= ${from} and o.created_at < ${to} ${channel ? sql`and o.channel = ${channel}` : sql``}
        and exists (select 1 from message_receivers r join messages m on m.id = r.message_id where r.user_id = o.customer_id and m.branch_id = o.branch_id and m.at >= ${from} and o.created_at > m.at and o.created_at < m.at + ${days(RESULT_DAYS)})`.execute(tx);
    return { sent: Number(x.sent), cost: pays.ok ? Math.round(Number(x.sent) * Number(x.each ?? 0)) : null, n: Number(x.n), value: Number(x.value) };
  });
}

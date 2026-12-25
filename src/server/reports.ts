import "server-only";
import { sql } from "kysely";
import { localTime, MIN, moment } from "@/core/hours";
import type { Channel } from "@/core/orders";
import { byCategory, periodOf, report, slowest, sum, type Period, type ReportDays, type Row, type Sold } from "@/core/reports";
import { asMember } from "@/db";
import { NotAllowed } from "./accounts";
import { adReturn } from "./marketing";
import type { Tx } from "./menu";
import { messageReturn } from "./messages";
import { closeByTime } from "./orders";

/* Reports are read from the orders themselves, the same ones as on the order board and the cash page. The rules are in core/reports.ts. */

/** A delivery is on time up to five minutes after the promise. */
const GRACE = 5 * MIN;

/** The orders, the sold dishes and the visits of one or several shops, in the period and the one before. Who may see the shops is checked before. */
export async function readRows(tx: Tx, branches: string[], p: Period, channel: Channel | "") {
  const at = (day: string) => new Date(moment(day, 0)), local = sql`(o.created_at at time zone 'Europe/Sarajevo')`;
  const mine = sql`o.branch_id in (${sql.join(branches.map((b) => sql`${b}::uuid`))}) and o.kind = 'order' and o.created_at >= ${at(p.beforeFrom)} and o.created_at < ${at(p.to)} ${channel ? sql`and o.channel = ${channel}` : sql``}`;
  const { rows } = await sql<{
    day: string; hour: number; channel: Channel; status: string; source: string; customer_id: string | null; reason: string | null; table_name: string; zone: number | null; zone_minutes: number; total: number; fee: number; code_cut: number; reward_cut: number; code: string;
    created_at: Date; taken_at: Date | null; closed_at: Date | null; due_at: Date | null; scheduled_at: Date | null; by_timer: boolean; ready_at: Date | null;
  }>`select to_char(${local}, 'YYYY-MM-DD') as day, extract(hour from ${local})::integer as hour, o.channel, o.status, o.source, o.customer_id, o.reason, o.table_name, o.zone, o.zone_minutes, o.total, o.fee, o.code_cut, o.reward_cut, o.code,
      o.created_at, o.taken_at, o.closed_at, o.due_at, o.scheduled_at, o.by_timer, l.ready_at
    from orders o left join (select x.order_id, min(x.at) as ready_at from order_log x join orders o on o.id = x.order_id where x.what = 'status' and x.status = 'ready' and ${mine} group by x.order_id) l on l.order_id = o.id where ${mine}`.execute(tx);
  const { rows: sold } = await sql<{ dish: string | null; name_bs: string; name_en: string; qty: string; value: string; was: string }>`
    select i.dish_id as dish, (array_agg(i.name_bs order by o.created_at desc))[1] as name_bs, (array_agg(i.name_en order by o.created_at desc))[1] as name_en,
      coalesce(sum(i.qty) filter (where o.created_at >= ${at(p.from)}), 0) as qty, coalesce(sum(i.qty * i.unit) filter (where o.created_at >= ${at(p.from)}), 0) as value, coalesce(sum(i.qty) filter (where o.created_at < ${at(p.beforeTo)}), 0) as was
    from order_items i join orders o on o.id = i.order_id where ${mine} and o.status = 'completed' group by i.dish_id, case when i.dish_id is null then i.name_bs end`.execute(tx);
  const counts = await tx.selectFrom("shop_counts").select(["branch_id as branch", "what", sql<string>`sum(n)`.as("n")]).where("branch_id", "in", branches).where("day", ">=", sql<string>`${p.from}::date`).where("day", "<", sql<string>`${p.to}::date`).groupBy(["branch_id", "what"]).execute();
  const minutes = (a: Date | null, b: Date | null) => (a && b && b >= a ? (b.getTime() - a.getTime()) / MIN : null);
  const list = rows.map((o): Row => {
    // An order for a chosen time waits on purpose, one that closed by itself says nothing about its end, and the staff accepts its own orders at once.
    const now = !o.scheduled_at, end = o.by_timer ? null : o.closed_at;
    return {
      day: o.day, hour: o.hour, channel: o.channel, status: o.status, staff: o.source === "staff", customer: o.customer_id, reason: o.reason, table: o.table_name, zone: o.zone, total: o.total, fee: o.fee, codeCut: o.code_cut, rewardCut: o.reward_cut, code: o.code,
      accept: now && o.source === "guest" ? minutes(o.created_at, o.taken_at) : null, kitchen: now ? minutes(o.taken_at, o.ready_at) : null, whole: now ? minutes(o.taken_at, end) : null,
      ride: now ? minutes(o.created_at, end) : null, onTime: end !== null && o.due_at !== null && end.getTime() <= o.due_at.getTime() + o.zone_minutes * MIN + GRACE,
    };
  });
  return { list, pieces: sold.map((s): Sold => ({ ...s, qty: Number(s.qty), value: Number(s.value), was: Number(s.was) })), visits: (what: "menu" | "qr", branch?: string) => sum(counts.filter((c) => c.what === what && (!branch || c.branch === branch)), (c) => Number(c.n)) };
}

/** One period and the one before it. Only the owner, the manager and Klopa. */
export const readReport = (me: string, branch: string, days: ReportDays, channel: Channel | "") =>
  asMember(me, async (tx) => {
    const { rows: [may] } = await sql<{ ok: boolean }>`select private.manages_branch(${branch}) as ok`.execute(tx);
    if (!may.ok) throw new NotAllowed();
    await closeByTime(tx, branch);
    const p = periodOf(localTime(new Date()).day, days), at = (day: string) => new Date(moment(day, 0)), { list, pieces, visits } = await readRows(tx, [branch], p, channel);
    const dishes = (await tx.selectFrom("dishes").select(["id", "name_bs", "name_en", "category_id", "available", "weekdays"]).where("branch_id", "=", branch).where("draft", "=", false).orderBy("position").execute()).map((d) => ({ id: d.id, name_bs: d.name_bs, name_en: d.name_en, category: d.category_id, always: d.available && !d.weekdays }));
    const categories = await tx.selectFrom("menu_categories").select(["id", "name_bs", "name_en"]).where("branch_id", "=", branch).where("draft", "=", false).execute();
    const name = new Map(categories.map((c) => [c.id, c]));
    return {
      period: p, ...report(list, pieces, p), slow: slowest(dishes.filter((d) => d.always), pieces), categories: byCategory(dishes, pieces).flatMap((c) => { const n = name.get(c.category); return n ? [{ name_bs: n.name_bs, name_en: n.name_en, value: c.value }] : []; }),
      visits: { menu: visits("menu"), qr: visits("qr") }, ads: await adReturn(tx, branch, at(p.from), at(p.to), channel), messages: await messageReturn(tx, branch, at(p.from), at(p.to), channel),
    };
  });
export type ReportView = Awaited<ReturnType<typeof readReport>>;

/** How often the menu was opened today. */
export const readOpens = (me: string, branch: string) =>
  asMember(me, async (tx) => (await tx.selectFrom("shop_counts").select("n").where("branch_id", "=", branch).where("what", "=", "menu").where("day", "=", sql<string>`${localTime(new Date()).day}::date`).executeTakeFirst())?.n ?? 0);

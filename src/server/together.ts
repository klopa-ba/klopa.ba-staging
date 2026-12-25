import "server-only";
import { sql } from "kysely";
import { dayPlus, localTime, moment } from "@/core/hours";
import { CHANNELS, CLOSED, type Channel } from "@/core/orders";
import { periodOf, report, sameDish } from "@/core/reports";
import { readChoice, together, type ShopNumbers } from "@/core/together";
import { asMember } from "@/db";
import { closeByTime } from "./orders";
import { readRows } from "./reports";

/* The small dashboard on "Moji objekti". It adds the same orders that the first page and the reports of each shop show. */

/** `query` comes from the web address, so the shops are chosen only among those that this person owns or manages. Null when there are fewer than two. */
export const readTogether = (me: string, query: { shops?: unknown; days?: unknown }) =>
  asMember(me, async (tx) => {
    const { rows: mine } = await sql<{ id: string; slug: string; name: string; firm: string; reports: boolean }>`
      select b.id, b.slug, b.name, f.name as firm, private.has_function(b.id, 'reports') as reports from branches b join businesses f on f.id = b.business_id
      where private.role_in(b.id) in ('owner', 'manager') order by f.name, b.name`.execute(tx);
    if (mine.length < 2) return null;
    const { chosen, all, days } = readChoice(mine, query), today = localTime(new Date()).day, p = periodOf(today, days), at = (day: string) => new Date(moment(day, 0)), ids = sql`(${sql.join(chosen.map((s) => sql`${s.id}::uuid`))})`;
    for (const s of chosen) await closeByTime(tx, s.id);
    const now = sql`o.status = 'completed' and o.created_at >= ${at(p.from)} and o.created_at < ${at(p.to)}`, was = sql`o.status = 'completed' and o.created_at >= ${at(p.beforeFrom)} and o.created_at < ${at(p.beforeTo)}`;
    const fresh = sql`o.status = 'completed' and o.created_at >= ${at(today)} and (o.issue = '' or o.paid_at is not null)`; // the same as on the first page of a shop
    const { rows } = await sql<{ branch: string; channel: Channel } & Record<"live" | "today_n" | "today_value" | "now_n" | "now_value" | "was_n" | "was_value", string>>`
      select o.branch_id as branch, o.channel, count(*) filter (where o.status not in (${sql.join(CLOSED)})) as live,
        count(*) filter (where ${fresh}) as today_n, coalesce(sum(o.total) filter (where ${fresh}), 0) as today_value,
        count(*) filter (where ${now}) as now_n, coalesce(sum(o.total) filter (where ${now}), 0) as now_value, count(*) filter (where ${was}) as was_n, coalesce(sum(o.total) filter (where ${was}), 0) as was_value
      from orders o where o.branch_id in ${ids} and o.kind = 'order' and (o.created_at >= ${at(p.beforeFrom)} or o.status not in (${sql.join(CLOSED)})) group by 1, 2`.execute(tx);
    const { rows: paid } = await sql<{ branch: string; today: string; now: string }>`
      select branch_id as branch, coalesce(sum(total) filter (where paid_at >= ${at(today)}), 0) as today, coalesce(sum(total) filter (where paid_at < ${at(p.to)}), 0) as now
      from orders where branch_id in ${ids} and paid_at >= ${at(p.from)} group by 1`.execute(tx);
    const shops = chosen.map((s) => {
      const list = rows.filter((r) => r.branch === s.id), money = paid.find((r) => r.branch === s.id);
      const numbers: ShopNumbers = { id: s.id, reports: s.reports, live: list.reduce((n, r) => n + Number(r.live), 0), paid: { today: Number(money?.today ?? 0), now: Number(money?.now ?? 0) },
        parts: CHANNELS.flatMap((channel) => { const r = list.find((x) => x.channel === channel); return r ? [{ channel, today: { n: Number(r.today_n), value: Number(r.today_value) }, now: { n: Number(r.now_n), value: Number(r.now_value) }, was: { n: Number(r.was_n), value: Number(r.was_value) } }] : []; }) };
      return { ...s, numbers };
    });
    // The parts of the report, for the shops with that service.
    const past = chosen.filter((s) => s.reports), found = past.length ? await readRows(tx, past.map((s) => s.id), p, "") : null;
    const whole = found && report(found.list, past.length > 1 ? sameDish(found.pieces) : found.pieces, p);
    const visits = (id?: string) => ({ menu: found?.visits("menu", id) ?? 0, qr: found?.visits("qr", id) ?? 0 });
    return { report: whole && { now: whole.now, before: whole.before, slots: whole.slots, heat: whole.heat, dishes: whole.dishes.slice(0, 10), visits: visits() }, mine: mine.map(({ slug, name }) => ({ slug, name })), all, days, from: p.from, to: dayPlus(p.to, -1), firms: new Set(mine.map((s) => s.firm)).size,
      total: together(shops.map((s) => s.numbers)), shops: shops.map(({ numbers, ...s }) => ({ ...s, ...together([numbers]), visits: visits(s.id).menu })) };
  });
export type Together = NonNullable<Awaited<ReturnType<typeof readTogether>>>;

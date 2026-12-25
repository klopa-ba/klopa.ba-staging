import "server-only";
import { sql } from "kysely";
import { localTime, moment } from "@/core/hours";
import { addUp, isQuiet, sortShops, type Count, type ShopRow } from "@/core/network";
import { CHANNELS, CLOSED, type Channel, type Named } from "@/core/orders";
import { periodOf, type ReportDays } from "@/core/reports";
import { asMember } from "@/db";
import { NotAllowed } from "./accounts";
import { closeByTime } from "./orders";

/* One report for all shops, only for Klopa. It reads the same orders as readReport in reports.ts and must count like it. */

const NONE: Count = { n: 0, value: 0 };
/** Only this many dishes go to the page. The total counts all of them. */
export const MOST_DISHES = 50;

/** `firm` is the id of a business and `shop` the web address of a shop. An unknown one is ignored, and so is a shop of another business. */
export const readNetwork = (me: string, days: ReportDays, only: { firm?: string; shop?: string } = {}) =>
  asMember(me, async (tx) => {
    if (!(await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx)).rows[0].ok) throw new NotAllowed();
    await closeByTime(tx, null);
    const all = await tx.selectFrom("branches as b").innerJoin("businesses as f", "f.id", "b.business_id").innerJoin("cities as c", "c.id", "b.city_id").select(["b.id", "b.slug", "b.name", "c.name as city", "f.name as firm", "f.id as firmId"]).orderBy("b.name").execute();
    const firm = all.find((s) => s.firmId === only.firm), ofFirm = firm ? all.filter((s) => s.firmId === firm.firmId) : all, shop = ofFirm.find((s) => s.slug === only.shop), chosen = shop ? [shop] : ofFirm;
    const p = periodOf(localTime(new Date()).day, days), at = (day: string) => new Date(moment(day, 0)), mine = chosen.length ? sql`in (${sql.join(chosen.map((s) => sql`${s.id}::uuid`))})` : sql`is null`;
    const { rows } = await sql<{ branch: string; channel: Channel; status: string; before: boolean } & Record<"n" | "value" | "fees" | "cuts", string>>`
      select o.branch_id as branch, o.channel, case when o.status in (${sql.join(CLOSED)}) then o.status else 'live' end as status, o.created_at < ${at(p.from)} as before,
        count(*) as n, sum(o.total) as value, sum(o.fee) as fees, sum(o.code_cut + o.reward_cut) as cuts
      from orders o where o.branch_id ${mine} and o.kind = 'order' and ((o.created_at >= ${at(p.from)} and o.created_at < ${at(p.to)}) or (o.created_at >= ${at(p.beforeFrom)} and o.created_at < ${at(p.beforeTo)})) group by 1, 2, 3, 4`.execute(tx);
    const { rows: paid } = await sql<{ branch: string; value: string }>`select branch_id as branch, sum(total) as value from orders where branch_id ${mine} and paid_at >= ${at(p.from)} and paid_at < ${at(p.to)} group by 1`.execute(tx);
    // Dishes with the same name in two shops are two dishes.
    const { rows: sold } = await sql<Named & { branch: string; qty: string; value: string }>`
      select o.branch_id as branch, (array_agg(i.name_bs order by o.created_at desc))[1] as name_bs, (array_agg(i.name_en order by o.created_at desc))[1] as name_en, sum(i.qty) as qty, sum(i.qty * i.unit) as value
      from order_items i join orders o on o.id = i.order_id where o.branch_id ${mine} and o.kind = 'order' and o.status = 'completed' and o.created_at >= ${at(p.from)} and o.created_at < ${at(p.to)}
      group by o.branch_id, i.dish_id, case when i.dish_id is null then i.name_bs end order by sum(i.qty) desc, sum(i.qty * i.unit) desc, 2, 1`.execute(tx);

    const list = chosen.map((s): ShopRow => {
      const own = rows.filter((r) => r.branch === s.id), now = own.filter((r) => !r.before), done = now.filter((r) => r.status === "completed");
      const add = (x: typeof rows): Count => x.reduce((a, r) => ({ n: a.n + Number(r.n), value: a.value + Number(r.value) }), NONE), lost = (status: string) => add(now.filter((r) => r.status === status));
      return {
        ...s, done: add(done), was: add(own.filter((r) => r.before && r.status === "completed")), by: Object.fromEntries(CHANNELS.map((c) => [c, add(done.filter((r) => r.channel === c))])) as Record<Channel, Count>,
        lost: { rejected: lost("rejected"), unfulfilled: lost("unfulfilled"), cancelled: lost("cancelled"), noshow: lost("noshow") }, live: lost("live").n, pieces: sold.filter((d) => d.branch === s.id).reduce((n, d) => n + Number(d.qty), 0),
        fees: done.reduce((n, r) => n + Number(r.fees), 0), cuts: done.reduce((n, r) => n + Number(r.cuts), 0), paid: Number(paid.find((r) => r.branch === s.id)?.value ?? 0),
      };
    });
    const name = new Map(all.map((s) => [s.id, s.name])), firms = [...new Map(all.map((s) => [s.firmId, { id: s.firmId, name: s.firm }])).values()].sort((a, b) => a.name.localeCompare(b.name));
    return {
      period: p, total: addUp(list), shops: sortShops(list.filter((s) => !isQuiet(s))), quiet: list.filter(isQuiet).map(({ slug, name }) => ({ slug, name })),
      dishes: sold.slice(0, MOST_DISHES).map((d) => ({ name_bs: d.name_bs, name_en: d.name_en, shop: name.get(d.branch)!, qty: Number(d.qty), value: Number(d.value) })), kinds: sold.length,
      choice: { shop: shop?.slug ?? "", firm: firm?.firmId ?? "", name: shop?.name ?? firm?.firm ?? "", shops: ofFirm.map(({ slug, name }) => ({ slug, name })), firms },
    };
  });
export type Network = Awaited<ReturnType<typeof readNetwork>>;

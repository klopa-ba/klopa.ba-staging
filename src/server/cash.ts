import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { dayPlus, localTime, moment } from "@/core/hours";
import type { cashClose, cashDay } from "@/core/order-input";
import { CLOSED } from "@/core/orders";
import { CASH_DAYS } from "@/core/pickup";
import { asMember } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { closeByTime } from "./orders";
import { logForShop } from "./menu";

/* The cash of pickup and delivery orders, day by day. Guests at a table pay at the cash register of the shop, so those orders are not here.
   An order counts on the day when the staff confirmed the money. */

const cashOf = sql`(paid_at at time zone 'Europe/Sarajevo')::date`;

/** The last 14 days, and one of them with everything for the daily report. */
export const readCash = (me: string, branch: string, wanted: string) =>
  asMember(me, async (tx) => {
    await closeByTime(tx, branch);
    const today = localTime(new Date()).day, first = dayPlus(today, 1 - CASH_DAYS), day = wanted >= first && wanted <= today ? wanted : today, from = new Date(moment(day, 0)), to = new Date(moment(dayPlus(day, 1), 0));
    const { rows: paid } = await sql<{ day: string; n: string; rides: string; fees: string; total: string }>`select ${cashOf}::text as day, count(*) as n, count(*) filter (where channel = 'delivery') as rides, sum(fee) as fees, sum(total) as total from orders where branch_id = ${branch} and paid_at >= ${new Date(moment(first, 0))} group by 1`.execute(tx);
    const closings = await tx.selectFrom("cash_days").select([sql<string>`day::text`.as("day"), "counted", "note", "closed_at", "who"]).where("branch_id", "=", branch).where("day", ">=", sql<string>`${first}::date`).execute();
    // Everything else about the chosen day: orders that were made or finished on it.
    const { rows: [x] } = await sql<{ lost: string; live: string; unpaid: string }>`select count(*) filter (where status in ('rejected', 'cancelled', 'noshow') and closed_at >= ${from}) as lost,
      count(*) filter (where status not in (${sql.join(CLOSED)})) as live, coalesce(sum(total) filter (where status = 'completed' and paid_at is null and closed_at >= ${from}), 0) as unpaid
      from orders where branch_id = ${branch} and channel <> 'tables' and coalesce(closed_at, created_at) < ${to} and (closed_at >= ${from} or status not in (${sql.join(CLOSED)}))`.execute(tx);
    const list = Array.from({ length: CASH_DAYS }, (_, n) => {
      const d = dayPlus(today, -n), p = paid.find((r) => r.day === d), c = closings.find((r) => r.day === d);
      return { day: d, n: Number(p?.n ?? 0), rides: Number(p?.rides ?? 0), fees: Number(p?.fees ?? 0), total: Number(p?.total ?? 0), closed: c ? { counted: c.counted, note: c.note, at: c.closed_at.getTime(), who: c.who } : null };
    });
    return { today, chosen: list.find((d) => d.day === day)!, list, lost: Number(x.lost), live: day === today ? Number(x.live) : 0, unpaid: Number(x.unpaid) };
  });
export type Cash = Awaited<ReturnType<typeof readCash>>;

export const closeCashDay = (me: string, d: z.output<typeof cashClose>) =>
  asMember(me, async (tx) => {
    const today = localTime(new Date()).day;
    if (d.day > today || d.day < dayPlus(today, 1 - CASH_DAYS)) throw new NotAllowed();
    const who = await tx.selectFrom("users").select("name").where("id", "=", me).executeTakeFirstOrThrow();
    const done = await tx.insertInto("cash_days").values({ branch_id: d.branch, day: d.day, counted: d.counted, note: d.cashNote, user_id: me, who: who.name }).onConflict((c) => c.columns(["branch_id", "day"]).doNothing()).executeTakeFirst();
    if (!done.numInsertedOrUpdatedRows) throw new Refused("cash.already");
    await logForShop(tx, me, d.branch, "cash_closed", d.day);
  });
export const openCashDay = (me: string, d: z.output<typeof cashDay>) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("cash_days").where("branch_id", "=", d.branch).where("day", "=", sql<string>`${d.day}::date`).executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
    await logForShop(tx, me, d.branch, "cash_opened", d.day);
  });

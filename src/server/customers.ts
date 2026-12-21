import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import type { customerBlock } from "@/core/admin-input";
import { asMember } from "@/db";
import { NotAllowed, writeLog } from "./accounts";

type Person = { phone_key: string; name: string; phone: string; n: string; cancelled: string; missed: string; shops: string };

/** Everybody who ever reserved, one line for each phone number. There are no customer accounts yet. */
export const readCustomers = (me: string) =>
  asMember(me, async (db) => {
    const { no_show_limit: limit } = await db.selectFrom("platform_settings").select("no_show_limit").executeTakeFirstOrThrow();
    const { rows: people } = await sql<Person>`
      select phone_key, (array_agg(name order by created_at desc))[1] as name, (array_agg(phone order by created_at desc))[1] as phone, count(*) as n,
        count(*) filter (where status = 'cancelled' and closed_by = 'guest') as cancelled, count(*) filter (where status = 'noshow') as missed, count(distinct branch_id) as shops
      from bookings where phone_key <> '' group by phone_key`.execute(db);
    const blocks = await db.selectFrom("phone_blocks as p").leftJoin("branches as b", "b.id", "p.branch_id").select(["p.branch_id", "p.phone_key", "p.name", "p.note", "p.reported_at", "b.name as shop"]).orderBy("p.at").execute();
    const list = [...new Set([...people, ...blocks].map((x) => x.phone_key))].map((key) => {
      const p = people.find((x) => x.phone_key === key), of = blocks.filter((b) => b.phone_key === key), missed = Number(p?.missed ?? 0), blocked = of.some((b) => !b.branch_id);
      return {
        key, name: p?.name || of.find((b) => b.name)?.name || "–", phone: p?.phone || key, n: Number(p?.n ?? 0), cancelled: Number(p?.cancelled ?? 0), missed, shops: Number(p?.shops ?? 0),
        blocked, risky: !blocked && missed >= limit, reported: of.some((b) => b.reported_at), inShops: of.filter((b) => b.branch_id).map((b) => ({ shop: b.shop ?? "", note: b.note, reported: Boolean(b.reported_at) })),
      };
    });
    return { limit, list: list.sort((a, b) => Number(b.reported) - Number(a.reported) || b.missed - a.missed || b.n - a.n || a.name.localeCompare(b.name)) };
  });
export type Customer = Awaited<ReturnType<typeof readCustomers>>["list"][number];

/** Klopa decides about all shops: block, unblock, or leave it to the shop that reported the number. */
export const decideCustomer = (me: string, d: z.output<typeof customerBlock>) =>
  asMember(me, async (tx) => {
    if (d.decision === "block") await tx.insertInto("phone_blocks").values({ branch_id: null, phone_key: d.key, name: d.name, user_id: me }).onConflict((c) => c.columns(["branch_id", "phone_key"]).doNothing()).execute();
    if (d.decision === "unblock" && !(await tx.deleteFrom("phone_blocks").where("branch_id", "is", null).where("phone_key", "=", d.key).executeTakeFirst()).numDeletedRows) throw new NotAllowed();
    await tx.updateTable("phone_blocks").set({ reported_at: null }).where("phone_key", "=", d.key).where("reported_at", "is not", null).execute();
    await writeLog(tx, me, null, `customer_${d.decision}`, {});
  });
export const countReported = (me: string) =>
  asMember(me, async (db) => Number((await db.selectFrom("phone_blocks").select((e) => e.fn.countAll<string>().as("n")).where("reported_at", "is not", null).executeTakeFirstOrThrow()).n));

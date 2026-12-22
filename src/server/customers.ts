import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import type { customerBlock } from "@/core/admin-input";
import { asMember } from "@/db";
import { NotAllowed, writeLog } from "./accounts";

type Person = { phone_key: string; name: string; phone: string; n: string; missed: string; shops: string[]; last: Date };
type Buyer = { phone_key: string; name: string; phone: string; n: string; spent: string; cancelled: string; noshow: string; shops: string[]; last: Date };

/** Customers with an account and everybody who reserved or ordered by phone, one line for each phone number. */
export const readCustomers = (me: string) =>
  asMember(me, async (db) => {
    const { no_show_limit: limit } = await db.selectFrom("platform_settings").select("no_show_limit").executeTakeFirstOrThrow();
    const { rows: people } = await sql<Person>`
      select phone_key, (array_agg(name order by created_at desc))[1] as name, (array_agg(phone order by created_at desc))[1] as phone, count(*) as n,
        count(*) filter (where status = 'noshow') as missed, array_agg(distinct branch_id::text) as shops, max(created_at) as last
      from bookings where phone_key <> '' group by phone_key`.execute(db);
    // An order of an account belongs to its number of today, also when the customer changed the number later.
    const { rows: buyers } = await sql<Buyer>`
      select coalesce(c.phone_key, o.phone_key) as phone_key, (array_agg(o.name order by o.created_at desc))[1] as name, (array_agg(o.phone order by o.created_at desc))[1] as phone, count(*) as n,
        coalesce(sum(o.total) filter (where o.status = 'completed'), 0) as spent, count(*) filter (where o.status = 'cancelled') as cancelled, count(*) filter (where o.status = 'noshow') as noshow, array_agg(distinct o.branch_id::text) as shops, max(o.created_at) as last
      from orders o left join customers c on c.user_id = o.customer_id where o.kind = 'order' and coalesce(c.phone_key, o.phone_key) <> '' group by 1`.execute(db);
    const accounts = await db.selectFrom("customers as c").innerJoin("users as u", "u.id", "c.user_id").select(["c.phone_key", "c.phone", "c.created_at", "u.name"]).execute();
    // Admin may read the town of an address, but not the street.
    const towns = await db.selectFrom("customer_addresses as a").innerJoin("cities as t", "t.id", "a.city_id").innerJoin("customers as c", "c.user_id", "a.user_id").select(["c.phone_key", "t.name"]).orderBy("a.chosen_at", "desc").execute();
    const blocks = await db.selectFrom("phone_blocks as p").leftJoin("branches as b", "b.id", "p.branch_id").select(["p.branch_id", "p.phone_key", "p.name", "p.note", "p.reported_at", "b.name as shop"]).orderBy("p.at").execute();
    const list = [...new Set([...accounts, ...buyers, ...people, ...blocks].map((x) => x.phone_key))].map((key) => {
      const p = people.find((x) => x.phone_key === key), o = buyers.find((x) => x.phone_key === key), a = accounts.find((x) => x.phone_key === key), of = blocks.filter((b) => b.phone_key === key), noshow = Number(o?.noshow ?? 0), blocked = of.some((b) => !b.branch_id);
      const latest = p && o ? (p.last > o.last ? p : o) : p ?? o;
      return {
        key, account: Boolean(a), town: towns.find((x) => x.phone_key === key)?.name ?? "", name: a?.name || latest?.name || of.find((b) => b.name)?.name || "–", phone: a?.phone || latest?.phone || key, orders: Number(o?.n ?? 0), spent: Number(o?.spent ?? 0), cancelled: Number(o?.cancelled ?? 0), noshow,
        bookings: Number(p?.n ?? 0), missed: Number(p?.missed ?? 0), shops: new Set([...(p?.shops ?? []), ...(o?.shops ?? [])]).size,
        // As in the prototype: only orders count, not missed reservations.
        blocked, risky: !blocked && noshow >= limit, reported: of.some((b) => b.reported_at), inShops: of.filter((b) => b.branch_id).map((b) => ({ shop: b.shop ?? "", note: b.note, reported: Boolean(b.reported_at) })),
      };
    });
    return { limit, list: list.sort((a, b) => Number(b.reported) - Number(a.reported) || b.noshow - a.noshow || b.missed - a.missed || b.orders + b.bookings - a.orders - a.bookings || a.name.localeCompare(b.name)) };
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

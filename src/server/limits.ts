import "server-only";
import { sql } from "kysely";
import { headers } from "next/headers";
import { systemDb } from "@/db";

/** Counts a try. False when there were more than `max` in 10 minutes. */
export async function allowed(key: string, max: number): Promise<boolean> {
  await systemDb().deleteFrom("rate_limits").where("until", "<", sql<Date>`now()`).execute(); // keeps no old addresses
  const row = await systemDb()
    .insertInto("rate_limits")
    .values({ key, count: 1, until: sql<Date>`now() + interval '10 minutes'` })
    .onConflict((c) => c.column("key").doUpdateSet({
      count: sql<number>`case when rate_limits.until < now() then 1 else rate_limits.count + 1 end`,
      until: sql<Date>`case when rate_limits.until < now() then now() + interval '10 minutes' else rate_limits.until end`,
    }))
    .returning("count").executeTakeFirstOrThrow();
  return row.count <= max;
}

/** The address of the visitor. Vercel sets it, so the visitor cannot choose it. */
export const visitorAddress = async () => (await headers()).get("x-real-ip") ?? "unknown";

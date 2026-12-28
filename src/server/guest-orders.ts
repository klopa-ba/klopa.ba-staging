import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "kysely";
import type { z } from "zod";
import { MIN, openUntil } from "@/core/hours";
import type { guestCall, guestOrder } from "@/core/order-input";
import { CLOSED, isOpen, readVisit, TABLE_COOKIE, type Kind } from "@/core/orders";
import type { TextKey } from "@/i18n/texts";
import { systemDb } from "@/db";
import { Refused } from "./accounts";
import { takeCode, type Buyer } from "./codes";
import { readHours, type Tx } from "./menu";
import { checkedLines, closeByTime, insertOrder, oneOrderAtATime, readOrderRules } from "./orders";

/* A guest at a table has no account and no rights in the database, so the server does this for them after all checks.
   The code on the table opens a visit. It ends by itself, and at once when the shop makes a new code. */

const work = <T>(run: (tx: Tx) => Promise<T>) => systemDb().transaction().execute(run);
const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");

/** The table with this code, if its shop takes orders from tables. */
const tableOf = (tx: Tx, code: string) =>
  tx.selectFrom("shop_tables as t").innerJoin("branches as b", "b.id", "t.branch_id").innerJoin("branch_services as s", (j) => j.onRef("s.branch_id", "=", "b.id").on("s.service", "=", "tables"))
    .select(["t.id", "t.name", "t.area", "b.id as branch", "b.slug", "b.name as shop", "b.accepting", "b.paused"])
    .where("t.code", "=", code).where("t.removed", "=", false).where("b.status", "=", "active").executeTakeFirst();

/** The guest scanned a code. Gives back the web address of the shop, or null when the code is not valid any more. */
export async function startVisit(code: string): Promise<string | null> {
  const found = await work((tx) => tableOf(tx, code));
  if (!found) return null;
  const jar = await cookies(), old = readVisit(jar.get(TABLE_COOKIE)?.value), secret = old?.code === code ? old.secret : randomBytes(24).toString("base64url");
  jar.set(TABLE_COOKIE, `${code}.${Date.now()}.${secret}`, { path: "/", maxAge: 60 * 60 * 12, sameSite: "lax", httpOnly: true, secure: Boolean(process.env.VERCEL) });
  return found.slug;
}
/** This device at a table, to see whether it used a code before. */
export async function tableDevice(): Promise<Buyer> {
  const v = readVisit((await cookies()).get(TABLE_COOKIE)?.value);
  return v ? { guestHash: hash(v.secret) } : {};
}
export const endVisit = async () => { (await cookies()).delete(TABLE_COOKIE); };

/** The visit of this device, if it is still going on. */
async function visit(tx: Tx) {
  const v = readVisit((await cookies()).get(TABLE_COOKIE)?.value), table = v && (await tableOf(tx, v.code));
  if (!v || !table) return null;
  const rules = await readOrderRules(tx, table.branch);
  return Date.now() - v.at < rules.session_minutes * MIN ? { ...table, rules, at: v.at, hash: hash(v.secret) } : null;
}
type Visit = NonNullable<Awaited<ReturnType<typeof visit>>>;

/** Why nothing can be ordered now, or null. */
async function stopped(tx: Tx, v: Visit): Promise<TextKey | null> {
  if (!v.accepting || v.paused.includes("tables")) return "table.paused";
  const { hours, closedDays } = await readHours(tx, v.branch);
  return openUntil(hours, closedDays.map((c) => c.day), new Date()) ? null : "table.closed";
}

const SHOW_ANSWER = 15 * MIN;
/** A call is finished when the staff takes it. The guest still reads for a while that somebody is coming. */
const SHOW_COMING = 5 * MIN;
/** What the blue bar on the page of the shop shows. Everybody at the table sees the same answer, but never what others ordered. */
export async function tableState(slug?: string) {
  if (!readVisit((await cookies()).get(TABLE_COOKIE)?.value)) return null; // most visitors are not at a table
  return work(async (tx) => {
    const v = await visit(tx);
    if (!v || (slug && v.slug !== slug)) return null;
    await closeByTime(tx, v.branch);
    const last = await tx.selectFrom("orders").select(["kind", "status", "due_at", "closed_at", "taken_at", "created_at"]).where("branch_id", "=", v.branch).where("table_id", "=", v.id).where("source", "=", "guest").where("created_at", ">=", new Date(v.at - MIN))
      .orderBy("created_at", "desc").limit(10).execute();
    // A refusal stays until the guest sends something after it. A call sent meanwhile must not hide it.
    const refused = last.find((o) => (o.status === "rejected" || o.status === "unfulfilled") && Date.now() - o.closed_at!.getTime() < SHOW_ANSWER && last[0].created_at <= o.closed_at!);
    const open = last.filter((o) => isOpen(o.status)), shown = refused ?? open.find((o) => o.kind === "order") ?? open[0] ?? last.find((o) => o.kind !== "order" && o.status === "completed" && o.taken_at && Date.now() - o.taken_at.getTime() < SHOW_COMING);
    const answer = !shown ? null : shown === refused ? shown.status : shown.status === "new" ? "sent" : shown.kind === "order" ? "accepted" : "coming";
    return { slug: v.slug, shop: v.shop, table: v.name, stopped: await stopped(tx, v), answer: answer as "rejected" | "unfulfilled" | "sent" | "accepted" | "coming" | null, ready: answer === "accepted" ? (shown!.due_at?.getTime() ?? null) : null };
  });
}
export type TableState = NonNullable<Awaited<ReturnType<typeof tableState>>>;

/** Seconds until the same table may send the same thing again. */
async function pause(tx: Tx, v: Visit, kind: Kind): Promise<number> {
  const limit = kind === "order" ? v.rules.order_pause : v.rules.call_pause;
  const last = await tx.selectFrom("orders").select("created_at").where("branch_id", "=", v.branch).where("table_id", "=", v.id).where("kind", "=", kind).where("source", "=", "guest").orderBy("created_at", "desc").limit(1).executeTakeFirst();
  return last ? Math.max(0, Math.ceil(limit - (Date.now() - last.created_at.getTime()) / 1000)) : 0;
}

/** Every request of a guest: the visit is checked, then one after another in the shop. `wait` is how long the guest still has to wait. */
const ask = (slug: string, kind: Kind, run: (tx: Tx, v: Visit) => Promise<void>, again?: (tx: Tx, v: Visit) => Promise<boolean>) =>
  work(async (tx) => {
    const first = await visit(tx);
    if (!first || first.slug !== slug) throw new Refused("table.over");
    await oneOrderAtATime(tx, first.branch);
    const v = await visit(tx); // the code could have changed while this waited
    if (!v) throw new Refused("table.over");
    await closeByTime(tx, v.branch);
    if (await again?.(tx, v)) return { wait: 0 };
    const why = await stopped(tx, v);
    if (why) throw new Refused(why);
    const wait = await pause(tx, v, kind);
    if (!wait) await run(tx, v);
    return { wait };
  });

/** `customer`: a guest who is signed in also finds this order later under "My orders". */
export const orderFromTable = (d: z.output<typeof guestOrder>, customer?: { id: string; name: string; phoneKey: string }) =>
  ask(d.slug, "order", async (tx, v) => {
    const list = await checkedLines(tx, v.branch, d.lines, d.total);
    const deal = await takeCode(tx, v.branch, d, "tables", { customer: customer?.id, phoneKey: customer?.phoneKey, guestHash: v.hash });
    await insertOrder(tx, v.branch, { kind: "order", source: "guest", table: v, deal, note: d.note, status: "new", guest_hash: v.hash, once: d.once, customer: customer?.id, name: customer?.name }, list);
  }, async (tx) => Boolean(await tx.selectFrom("orders").select("id").where("once", "=", d.once).executeTakeFirst())); // sent already, only the answer got lost

/** Calls a waiter or asks for the bill. While the same call is still open, it is not sent twice. */
export const callFromTable = (d: z.output<typeof guestCall>) =>
  ask(d.slug, d.kind, async (tx, v) => { await insertOrder(tx, v.branch, { kind: d.kind, source: "guest", table: v, note: "", status: "new", guest_hash: v.hash }, []); },
    async (tx, v) => Boolean(await tx.selectFrom("orders").select(sql`1`.as("x")).where("branch_id", "=", v.branch).where("table_id", "=", v.id).where("kind", "=", d.kind).where("status", "not in", CLOSED).executeTakeFirst()));

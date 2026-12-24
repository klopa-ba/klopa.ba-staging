import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { afterStep, CASE_STATUS, mayDo, MOST_OPEN, OUTSIDE, qualityOf, SEEN_STEPS, spanOf, type CaseStatus, type CaseStep, type caseStep, type customerCase, type newComplaint, type Reported, type shopCase, type Source, type Span, type Subject, type Topic } from "@/core/cases";
import { localTime, moment } from "@/core/hours";
import { orderNo } from "@/core/orders";
import { asMember, systemDb } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { logForShop, type Tx } from "./menu";
import { peopleOf } from "./request-history";

/* Complaints of customers to a shop, and reports to Klopa. The shop answers the first, Klopa the second. PostgreSQL checks it too.
   Customers have no rights in the database: what they send and read goes through systemDb, and always asks for "me". */

const MOST_ROWS = 200;
type Step = { id: string; at: Date; step: CaseStep; text: string; /** Empty for a person of Klopa when a shop looks. */ by: string };
/** Unsolved ones first, then the newest. */
const waitingFirst = sql`array_position(array['open', 'progress', 'resolved'], c.status)`;
type Counts = Record<CaseStatus, number>;
const countsOf = (rows: { status: string; n: string }[]) => Object.fromEntries(CASE_STATUS.map((s) => [s, Number(rows.find((r) => r.status === s)?.n ?? 0)])) as Counts;

// ---------- Customers ----------
/** One complaint for each order that the customer did not cancel. It goes to the shop, and "outside" only to Klopa. */
export const sendComplaint = (me: string, d: z.output<typeof newComplaint>) =>
  systemDb().transaction().execute(async (tx) => {
    const o = await tx.selectFrom("orders").select(["branch_id", "status"]).where("id", "=", d.id).where("customer_id", "=", me).where("kind", "=", "order").executeTakeFirst();
    if (!o || o.status === "cancelled") throw new Refused("track.goneTitle");
    const about = { order_id: d.id, branch_id: o.branch_id, text: d.problem, at: new Date() };
    const done = d.subject === OUTSIDE
      ? await tx.insertInto("klopa_cases").values({ ...about, source: "customer", user_id: me, topic: OUTSIDE }).onConflict((c) => c.column("order_id").doNothing()).executeTakeFirst()
      : await tx.insertInto("complaints").values({ ...about, customer_id: me, subject: d.subject }).onConflict((c) => c.column("order_id").doNothing()).executeTakeFirst();
    if (!done.numInsertedOrUpdatedRows) throw new Refused("complaint.already");
  });

/** A problem with the platform, without an order. */
export const sendCase = (me: string, d: z.output<typeof customerCase>) =>
  systemDb().transaction().execute(async (tx) => {
    const { n } = await tx.selectFrom("klopa_cases").select((e) => e.fn.countAll<string>().as("n")).where("source", "=", "customer").where("user_id", "=", me).where("status", "<>", "resolved").executeTakeFirstOrThrow();
    if (Number(n) >= MOST_OPEN) throw new Refused("case.tooMany");
    await tx.insertInto("klopa_cases").values({ source: "customer", user_id: me, topic: d.topic, text: d.problem }).execute();
  });

/** Everything that this customer reported, to shops and to Klopa. Without the people who answered and without their notes. */
export async function myReports(me: string) {
  const toShops = await systemDb().selectFrom("complaints as c").innerJoin("orders as o", "o.id", "c.order_id").innerJoin("branches as b", "b.id", "c.branch_id").select(["c.id", "c.at", "c.subject", "c.text", "c.status", "c.resolution", "c.order_id", "o.number", "b.name"]).where("c.customer_id", "=", me).orderBy("c.at", "desc").limit(MOST_ROWS).execute();
  const toKlopa = await systemDb().selectFrom("klopa_cases as c").leftJoin("orders as o", "o.id", "c.order_id").leftJoin("branches as b", "b.id", "c.branch_id").select(["c.id", "c.at", "c.topic", "c.text", "c.status", "c.resolution", "c.order_id", "o.number", "b.name"]).where("c.source", "=", "customer").where("c.user_id", "=", me).orderBy("c.at", "desc").limit(MOST_ROWS).execute();
  return [
    ...toShops.map((c) => ({ ...c, klopa: false as const, topic: c.subject as Subject, status: c.status as CaseStatus })),
    ...toKlopa.map((c) => ({ ...c, klopa: true as const, topic: c.topic as Topic, status: c.status as CaseStatus })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
}
export type MyReport = Awaited<ReturnType<typeof myReports>>[number];

// ---------- The shop: complaints of its customers ----------
/** Only the owner and manager get rows. */
export const readComplaints = (me: string, branch: string, status?: CaseStatus) =>
  asMember(me, async (tx) => {
    const counts = countsOf(await tx.selectFrom("complaints").select((e) => ["status", e.fn.countAll<string>().as("n")]).where("branch_id", "=", branch).groupBy("status").execute());
    const rows = await tx.selectFrom("complaints as c").innerJoin("orders as o", "o.id", "c.order_id").select(["c.id", "c.at", "c.subject", "c.text", "c.status", "c.resolution", "c.answered_at", "o.number", "o.name", "o.channel"])
      .where("c.branch_id", "=", branch).$if(Boolean(status), (q) => q.where("c.status", "=", status!)).orderBy(waitingFirst).orderBy("c.at", "desc").limit(MOST_ROWS).execute();
    const steps = rows.length ? await tx.selectFrom("complaint_steps").select(["id", "complaint_id as of", "user_id", "at", "step", "text"]).where("complaint_id", "in", rows.map((r) => r.id)).orderBy("at").execute() : [], stepsOf = await namedSteps(tx, steps);
    return { counts, list: rows.map((r) => ({ ...r, subject: r.subject as Subject, status: r.status as CaseStatus, steps: stepsOf(r.id) })) };
  });
export type Complaint = Awaited<ReturnType<typeof readComplaints>>["list"][number];

async function namedSteps(tx: Tx, steps: { id: string; of: string; user_id: string; at: Date; step: string; text: string }[]) {
  const person = await peopleOf(tx, steps.map((s) => s.user_id));
  return (id: string): Step[] => steps.filter((s) => s.of === id).map((s) => ({ id: s.id, at: s.at, step: s.step as CaseStep, text: s.text, by: person(s.user_id)?.name ?? "" }));
}

const LOGGED: Partial<Record<CaseStep, string>> = { take: "complaint_progress", done: "complaint_resolved", reopen: "complaint_open" };
/** The row stays held until the end, so that two people do not answer at once. PostgreSQL gives it only to the owner and manager, and not to Klopa. */
export const stepComplaint = (me: string, { id, step, caseText }: z.output<typeof caseStep>) =>
  asMember(me, async (tx) => {
    const c = await tx.selectFrom("complaints").select(["status", "branch_id", "order_id"]).where("id", "=", id).forUpdate().executeTakeFirst();
    if (!c) throw new NotAllowed();
    if (!mayDo(c.status as CaseStatus, step)) throw new Refused("contact.changed");
    const change = afterStep(step, caseText);
    if (change.status) await tx.updateTable("complaints").set(change).where("id", "=", id).execute();
    await tx.insertInto("complaint_steps").values({ complaint_id: id, user_id: me, step, text: step === "take" ? "" : caseText }).execute();
    const o = LOGGED[step] && (await tx.selectFrom("orders").select("number").where("id", "=", c.order_id).executeTakeFirst());
    if (o) await logForShop(tx, me, c.branch_id, LOGGED[step]!, orderNo(o.number));
  });

// ---------- The shop: its own reports to Klopa ----------
/** PostgreSQL lets only the owner and manager send, and only the owner about the invoice. */
export const sendShopCase = (me: string, d: z.output<typeof shopCase>) =>
  asMember(me, async (tx) => {
    const { n } = await tx.selectFrom("klopa_cases").select((e) => e.fn.countAll<string>().as("n")).where("branch_id", "=", d.branch).where("source", "=", "shop").where("status", "<>", "resolved").executeTakeFirstOrThrow();
    if (Number(n) >= MOST_OPEN) throw new Refused("case.tooMany");
    await tx.insertInto("klopa_cases").values({ source: "shop", user_id: me, branch_id: d.branch, topic: d.topic, text: d.problem }).execute();
  });

/** The status and the answers. What Klopa notes for itself stays at Klopa, also when Admin looks as the shop. */
export const readShopCases = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    const rows = await tx.selectFrom("klopa_cases as c").select(["c.id", "c.at", "c.topic", "c.text", "c.status", "c.resolution", "c.user_id"]).where("c.branch_id", "=", branch).where("c.source", "=", "shop").orderBy(waitingFirst).orderBy("c.at", "desc").limit(MOST_ROWS).execute();
    const steps = rows.length ? await tx.selectFrom("klopa_case_steps").select(["id", "case_id as of", "user_id", "at", "step", "text"]).where("case_id", "in", rows.map((r) => r.id)).where("step", "in", [...SEEN_STEPS]).orderBy("at").execute() : [];
    const stepsOf = await namedSteps(tx, steps), person = await peopleOf(tx, rows.map((r) => r.user_id));
    return rows.map(({ user_id, ...r }) => ({ ...r, topic: r.topic as Topic, status: r.status as CaseStatus, sender: person(user_id)?.name ?? "", steps: stepsOf(r.id).map((s) => ({ ...s, by: "" })) }));
  });
export type ShopCase = Awaited<ReturnType<typeof readShopCases>>[number];

// ---------- Klopa ----------
const asKlopa = <T>(me: string, work: (tx: Tx) => Promise<T>) =>
  asMember(me, async (tx) => {
    if (!(await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx)).rows[0].ok) throw new NotAllowed();
    return work(tx);
  });

/** New ones that nobody took yet. */
export const countCases = (me: string) => asKlopa(me, async (tx) => Number((await tx.selectFrom("klopa_cases").select((e) => e.fn.countAll<string>().as("n")).where("status", "=", "open").executeTakeFirstOrThrow()).n));

/** The numbers count what the other two filters leave. */
export const readCases = (me: string, only: { status?: CaseStatus; source?: Source; mine?: boolean } = {}) =>
  asKlopa(me, async (tx) => {
    const counts = countsOf(await tx.selectFrom("klopa_cases").select((e) => ["status", e.fn.countAll<string>().as("n")]).$if(Boolean(only.source), (q) => q.where("source", "=", only.source!)).$if(Boolean(only.mine), (q) => q.where("taken_by", "=", me)).groupBy("status").execute());
    const rows = await tx.selectFrom("klopa_cases as c").leftJoin("branches as b", "b.id", "c.branch_id").leftJoin("orders as o", "o.id", "c.order_id").leftJoin("customers as k", "k.user_id", "c.user_id")
      .select(["c.id", "c.source", "c.at", "c.topic", "c.text", "c.status", "c.resolution", "c.answered_at", "c.user_id", "c.taken_by", "b.name as shop", "b.slug", "b.phone as shopPhone", "k.phone", "o.number"])
      .$if(Boolean(only.status), (q) => q.where("c.status", "=", only.status!)).$if(Boolean(only.source), (q) => q.where("c.source", "=", only.source!)).$if(Boolean(only.mine), (q) => q.where("c.taken_by", "=", me))
      .orderBy(waitingFirst).orderBy("c.at", "desc").limit(MOST_ROWS).execute();
    const steps = rows.length ? await tx.selectFrom("klopa_case_steps").select(["id", "case_id as of", "user_id", "at", "step", "text"]).where("case_id", "in", rows.map((r) => r.id)).orderBy("at").execute() : [];
    const stepsOf = await namedSteps(tx, steps), person = await peopleOf(tx, rows.flatMap((r) => [r.user_id, r.taken_by]));
    return { counts, list: rows.map(({ user_id, taken_by, ...r }) => ({ ...r, source: r.source as Source, topic: r.topic as Topic, status: r.status as CaseStatus, sender: person(user_id)?.name ?? "", takenBy: person(taken_by)?.name ?? null, mine: taken_by === me, steps: stepsOf(r.id) })) };
  });
export type KlopaCase = Awaited<ReturnType<typeof readCases>>["list"][number];

/** Every Admin can take over a case, also from another one. Who answers first without taking it, has it. */
export const stepCase = (me: string, { id, step, caseText }: z.output<typeof caseStep>) =>
  asKlopa(me, async (tx) => {
    const c = await tx.selectFrom("klopa_cases").select(["status", "taken_by"]).where("id", "=", id).forUpdate().executeTakeFirst();
    if (!c) throw new NotAllowed();
    if (step === "take" && c.taken_by === me && c.status === "progress") return; // a second tap
    if (!mayDo(c.status as CaseStatus, step, true)) throw new Refused("contact.changed");
    const change = afterStep(step, caseText);
    if (change.status) await tx.updateTable("klopa_cases").set({ ...change, taken_by: step === "take" ? me : c.taken_by ?? me }).where("id", "=", id).execute();
    await tx.insertInto("klopa_case_steps").values({ case_id: id, user_id: me, step, text: step === "take" ? "" : caseText }).execute();
  });

/** How often customers complain about each shop. Only numbers: no customer, no order and no text. */
export const readQuality = (me: string, days: Span, slug = "") =>
  asKlopa(me, async (tx) => {
    const all = await tx.selectFrom("branches as b").innerJoin("businesses as f", "f.id", "b.business_id").innerJoin("cities as c", "c.id", "b.city_id").select(["b.id", "b.slug", "b.name", "c.name as city", "f.name as firm"]).orderBy("b.name").execute();
    const shop = all.find((s) => s.slug === slug), chosen = shop ? [shop] : all, span = spanOf(localTime(new Date()).day, days), at = (day: string) => new Date(moment(day, 0)), ids = chosen.map((s) => s.id);
    const rows = ids.length ? await tx.selectFrom("complaints").select(["branch_id", "subject", "status", "at", "answered_at"]).where("branch_id", "in", ids).where("at", ">=", at(span.before)).where("at", "<", at(span.to)).execute() : [];
    const sold = ids.length ? await tx.selectFrom("orders").select((e) => ["branch_id", e.fn.countAll<string>().as("n")]).where("branch_id", "in", ids).where("kind", "=", "order").where("status", "<>", "cancelled").where("created_at", ">=", at(span.from)).where("created_at", "<", at(span.to)).groupBy("branch_id").execute() : [];
    const list = rows.map((c): Reported => ({ branch: c.branch_id, subject: c.subject as Subject, status: c.status as CaseStatus, day: localTime(c.at).day, hours: c.answered_at ? (c.answered_at.getTime() - c.at.getTime()) / 3_600_000 : null }));
    return { span, ...qualityOf(span, chosen, list, new Map(sold.map((o) => [o.branch_id, Number(o.n)]))), choice: { shop: shop?.slug ?? "", name: shop?.name ?? "", shops: all.map(({ slug, name }) => ({ slug, name })) } };
  });
export type Quality = Awaited<ReturnType<typeof readQuality>>;

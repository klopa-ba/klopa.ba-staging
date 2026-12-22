import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { localTime } from "@/core/hours";
import { orderNo } from "@/core/orders";
import type { complaintAnswer, googleSetup, newComplaint, newFeedback, newReview, reviewReply, shopVisit } from "@/core/review-input";
import { LATEST, NO_RATING, shortName, type ComplaintStatus, type Rating, type SUBJECTS } from "@/core/reviews";
import { asMember, asVisitor, systemDb } from "@/db";
import type { Me } from "./access";
import { NotAllowed, Refused, writeLog } from "./accounts";
import { checkTexts } from "./guard";
import { logForShop, type Tx } from "./menu";

/* Reviews, complaints, the Google link and private messages.
   Customers have no rights in the database: what they write goes through systemDb, and always asks for "customer_id = me". */

const today = () => localTime(new Date()).day;

// ---------- Guests ----------
/** One review for each completed order. */
export const writeReview = (me: Pick<Me, "id" | "name">, d: z.output<typeof newReview>) =>
  systemDb().transaction().execute(async (tx) => {
    const o = await tx.selectFrom("orders").select(["branch_id", "status"]).where("id", "=", d.id).where("customer_id", "=", me.id).where("kind", "=", "order").executeTakeFirst();
    if (!o) throw new Refused("track.goneTitle");
    if (o.status !== "completed") throw new Refused("review.early");
    const done = await tx.insertInto("reviews").values({ order_id: d.id, branch_id: o.branch_id, customer_id: me.id, name: shortName(me.name), stars: d.stars, text: d.comment, at: new Date() }).onConflict((c) => c.column("order_id").doNothing()).executeTakeFirst();
    if (!done.numInsertedOrUpdatedRows) throw new Refused("review.already");
  });

/** One complaint for each order that the customer did not cancel. It goes to Klopa. */
export const sendComplaint = (me: string, d: z.output<typeof newComplaint>) =>
  systemDb().transaction().execute(async (tx) => {
    const o = await tx.selectFrom("orders").select(["branch_id", "status"]).where("id", "=", d.id).where("customer_id", "=", me).where("kind", "=", "order").executeTakeFirst();
    if (!o || o.status === "cancelled") throw new Refused("track.goneTitle");
    const done = await tx.insertInto("complaints").values({ order_id: d.id, branch_id: o.branch_id, customer_id: me, subject: d.subject, text: d.problem, at: new Date() }).onConflict((c) => c.column("order_id").doNothing()).executeTakeFirst();
    if (!done.numInsertedOrUpdatedRows) throw new Refused("complaint.already");
  });

/** An active shop whose Google page is paid and switched on. */
const googleShop = (tx: Tx, slug: string) => tx.selectFrom("branches").select("id").where("slug", "=", slug).where("status", "=", "active").where(sql<boolean>`private.has_function(id, 'google')`).executeTakeFirst();

/** A private message to the owner. */
export const sendFeedback = (d: z.output<typeof newFeedback>) =>
  systemDb().transaction().execute(async (tx) => {
    const shop = await googleShop(tx, d.slug);
    if (!shop) throw new Refused("venue.goneTitle");
    if (d.website) return; // written by a program
    await tx.insertInto("feedback").values({ branch_id: shop.id, text: d.message, name: d.sender, phone: d.phone, at: new Date() }).execute();
  });

/** An active shop with a menu. */
const menuShop = (tx: Tx, slug: string) => tx.selectFrom("branches").select("id").where("slug", "=", slug).where("status", "=", "active").where((e) => e.exists(e.selectFrom("branch_services as s").select("s.service").whereRef("s.branch_id", "=", "branches.id").where("s.service", "=", "menu"))).executeTakeFirst();

/** One more visit of the menu or of the page "How was it?", or one more guest who went on to Google. "qr" is a visit of the menu with the code of a table. Nothing about the person. */
export const countVisit = (d: z.output<typeof shopVisit>) =>
  systemDb().transaction().execute(async (tx) => {
    const menu = d.what === "menu" || d.what === "qr", shop = await (menu ? menuShop : googleShop)(tx, d.slug);
    if (shop) for (const what of d.what === "qr" ? ["menu", "qr"] : [d.what]) await tx.insertInto("shop_counts").values({ branch_id: shop.id, day: today(), what, n: 1 }).onConflict((c) => c.columns(["branch_id", "day", "what"]).doUpdateSet({ n: sql`shop_counts.n + 1` })).execute();
  });

/** The rating of each shop. Shops without reviews are missing. The caller decides with whose rights. */
export async function readRatings(db: Tx, branches: string[]): Promise<Map<string, Rating>> {
  if (!branches.length) return new Map();
  const rows = await db.selectFrom("reviews").select(["branch_id", sql<string>`round(avg(stars), 1)`.as("avg"), sql<string>`count(*)`.as("n")]).where("branch_id", "in", branches).groupBy("branch_id").execute();
  return new Map(rows.map((r) => [r.branch_id, { avg: Number(r.avg), n: Number(r.n) }]));
}

/** What the page of a shop shows. `link` is empty while the Google page is off or has no link. */
export const readShopReviews = (branch: string) =>
  asVisitor(async (db) => {
    const { rows } = await sql<{ ok: boolean }>`select private.has_function(${branch}, 'google') as ok`.execute(db);
    return {
      rating: (await readRatings(db, [branch])).get(branch) ?? NO_RATING,
      latest: await db.selectFrom("reviews").select(["id", "name", "stars", "text", "at", "reply"]).where("branch_id", "=", branch).orderBy("at", "desc").orderBy("id").limit(LATEST).execute(),
      google: rows[0].ok, link: (await db.selectFrom("google_reviews").select("link").where("branch_id", "=", branch).executeTakeFirst())?.link ?? "",
    };
  });
export type ShopReviews = Awaited<ReturnType<typeof readShopReviews>>;

// ---------- The shop ----------
export const readRating = (me: string, branch: string) => asMember(me, async (db) => (await readRatings(db, [branch])).get(branch) ?? NO_RATING);

/** The newest 200 with the order number, and how often each number of stars was given. */
export const readReviews = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const list = await db.selectFrom("reviews as r").innerJoin("orders as o", "o.id", "r.order_id").select(["r.id", "r.name", "r.stars", "r.text", "r.at", "r.reply", "o.number"]).where("r.branch_id", "=", branch).orderBy("r.at", "desc").orderBy("r.id").limit(200).execute();
    const spread = await db.selectFrom("reviews").select(["stars", sql<string>`count(*)`.as("n")]).where("branch_id", "=", branch).groupBy("stars").execute();
    return { list: list.map((r) => ({ ...r, at: r.at.getTime() })), rating: (await readRatings(db, [branch])).get(branch) ?? NO_RATING, spread: new Map(spread.map((s) => [s.stars, Number(s.n)])) };
  });
export type ShopReview = Awaited<ReturnType<typeof readReviews>>["list"][number];

/** Everybody sees the answer. It is written once. */
export async function replyToReview(me: string, d: z.output<typeof reviewReply>) {
  await checkTexts(me, d.branch, "reply", [d.reply]);
  await writeReply(me, d);
}
const writeReply = (me: string, d: z.output<typeof reviewReply>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("reviews").set({ reply: d.reply, replied_at: new Date() }).where("id", "=", d.id).where("branch_id", "=", d.branch).where("reply", "=", "").executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await logForShop(tx, me, d.branch, "review_replied", "");
  });

export const GOOGLE_DAYS = 30;
/** The link, the numbers of the last 30 days and the messages. PostgreSQL gives the messages only to the owner. */
export const readGoogle = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const setup = await db.selectFrom("google_reviews").select(["link", "remind"]).where("branch_id", "=", branch).executeTakeFirst();
    const counts = await db.selectFrom("shop_counts").select(["what", sql<string>`sum(n)`.as("n")]).where("branch_id", "=", branch).where("day", ">", sql<string>`${today()}::date - ${GOOGLE_DAYS}::integer`).groupBy("what").execute(), of = (what: string) => Number(counts.find((c) => c.what === what)?.n ?? 0);
    const messages = (await db.selectFrom("feedback").select(["id", "text", "name", "phone", "at"]).where("branch_id", "=", branch).orderBy("at", "desc").limit(200).execute()).map((m) => ({ ...m, at: m.at.getTime() }));
    return { link: setup?.link ?? "", remind: setup?.remind ?? true, seen: of("rate"), went: of("google"), messages, month: messages.filter((m) => m.at > Date.now() - GOOGLE_DAYS * 86_400_000).length };
  });

export const saveGoogle = (me: string, d: z.output<typeof googleSetup>) =>
  asMember(me, async (tx) => {
    await tx.insertInto("google_reviews").values({ branch_id: d.branch, link: d.link, remind: d.remind }).onConflict((c) => c.column("branch_id").doUpdateSet({ link: d.link, remind: d.remind })).execute();
    await logForShop(tx, me, d.branch, "google_changed", "");
  });

// ---------- Klopa ----------
export const countComplaints = (me: string) => asMember(me, async (db) => Number((await db.selectFrom("complaints").select((e) => e.fn.countAll<string>().as("n")).where("status", "=", "open").executeTakeFirstOrThrow()).n));

export const readComplaints = (me: string, status?: ComplaintStatus) =>
  asMember(me, async (db) => {
    let list = db.selectFrom("complaints as c").innerJoin("orders as o", "o.id", "c.order_id").innerJoin("branches as b", "b.id", "c.branch_id")
      .select(["c.id", "c.at", "c.subject", "c.text", "c.status", "c.resolution", "o.number", "o.name", "o.phone", "b.slug", "b.name as shop", "b.phone as shopPhone",
        // An order at a table has no phone, but the customer has one.
        sql<string | null>`(select k.phone from customers k where k.user_id = o.customer_id)`.as("customerPhone")]).orderBy("c.at", "desc").limit(300);
    if (status) list = list.where("c.status", "=", status);
    return (await list.execute()).map(({ customerPhone, ...c }) => ({ ...c, at: c.at.getTime(), subject: c.subject as (typeof SUBJECTS)[number], status: c.status as ComplaintStatus, phone: c.phone || customerPhone || "" }));
  });
export type Complaint = Awaited<ReturnType<typeof readComplaints>>[number];

/** The activity names only the order, and only Admin sees it: the shop must not learn about a complaint "outside Klopa". */
export const answerComplaint = (me: string, d: z.output<typeof complaintAnswer>) =>
  asMember(me, async (tx) => {
    const c = await tx.selectFrom("complaints as c").innerJoin("orders as o", "o.id", "c.order_id").innerJoin("branches as b", "b.id", "c.branch_id").select(["o.number", "b.name", "c.answered_at"]).where("c.id", "=", d.id).executeTakeFirst();
    if (!c) throw new NotAllowed();
    const done = await tx.updateTable("complaints").set({ status: d.status, resolution: d.resolution, answered_at: d.status === "resolved" ? (c.answered_at ?? new Date()) : null }).where("id", "=", d.id).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await writeLog(tx, me, null, `complaint_${d.status}`, { about: `${orderNo(c.number)} (${c.name})` });
  });

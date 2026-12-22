import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import type { codeCheck, codePlace, codeRef, promoCode, shopNotice } from "@/core/code-input";
import { CODE, codeStatus, cutOf, dealProblem, type CodeKind, type Deal, type Place } from "@/core/codes";
import { localTime } from "@/core/hours";
import { asMember, asVisitor, systemDb } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { checkTexts } from "./guard";
import { logForShop, type Tx } from "./menu";

/* Promo codes and the message of a shop. A code that is not shown on the page must never reach the browser of a guest who did not type it. */

const today = () => localTime(new Date()).day;
const COLUMNS = ["c.id", "c.branch_id", "c.code", "c.kind", "c.value", "c.min_order", "c.most", "c.place", "c.once", "c.loyal", sql<string | null>`c.until::text`.as("until")] as const;
type Row = { code: string; kind: string; value: number; min_order: number; most: number | null; place: string; once: boolean; loyal: boolean; until: string | null };
const dealOf = (r: Row): Deal => ({ code: r.code, kind: r.kind as CodeKind, value: r.value, min: r.min_order, most: r.most, place: r.place as Place, once: r.once, loyal: r.loyal, until: r.until });

/** Codes that work today. `tx` decides whose rights count. */
const working = (tx: Tx, branch: string) => tx.selectFrom("promo_codes as c").select(COLUMNS).where("c.branch_id", "=", branch).where("c.active", "=", true)
  .where((e) => e.or([e("c.until", "is", null), e("c.until", ">=", sql<string>`${today()}::date`)])).where(sql<boolean>`private.has_function(c.branch_id, 'promotions')`)
  .where(sql<boolean>`(c.uses_limit is null or private.code_uses(c.branch_id, c.code) < c.uses_limit)`);

/** Does this code work today? Also one that the page does not show. */
export const codeWorks = async (tx: Tx, branch: string, code: string) => Boolean(await working(tx, branch).where("c.code", "=", code).executeTakeFirst());

/** Who orders: an account, a phone number, or the device at a table. */
export type Buyer = { customer?: string; phoneKey?: string; guestHash?: string };
async function usedBefore(tx: Tx, branch: string, code: string, who: Buyer) {
  if (!who.customer && !who.phoneKey && !who.guestHash) return false;
  return Boolean(await tx.selectFrom("orders").select("id").where("branch_id", "=", branch).where("code", "=", code).where("status", "not in", ["rejected", "cancelled"])
    .where((e) => e.or([...(who.customer ? [e("customer_id", "=", who.customer)] : []), ...(who.phoneKey ? [e("phone_key", "=", who.phoneKey)] : []), ...(who.guestHash ? [e("guest_hash", "=", who.guestHash)] : [])])).limit(1).executeTakeFirst());
}
async function findDeal(tx: Tx, branch: string, code: string, who: Buyer): Promise<Deal> {
  const row = CODE.test(code) ? await working(tx, branch).where("c.code", "=", code).executeTakeFirst() : undefined;
  if (!row) throw new Refused("promo.bad");
  if (row.once && (await usedBefore(tx, branch, code, who))) throw new Refused("promo.once");
  if (row.loyal && !(await sql<{ ok: boolean }>`select private.has_card(${branch}::uuid, ${who.customer ?? null}::uuid, ${who.phoneKey ?? ""}) as ok`.execute(tx)).rows[0].ok) throw new Refused("promo.onlyLoyal");
  return dealOf(row);
}

/** The code of an order that is being saved. The caller holds the lock of the shop, so a limit is never passed. `cut` is what the page showed. */
export async function takeCode(tx: Tx, branch: string, d: { code: string; cut: number; total: number }, channel: string, who: Buyer): Promise<Deal | null> {
  if (!d.code) { if (d.cut) throw new Refused("cart.newTotal"); return null; }
  const deal = await findDeal(tx, branch, d.code, who), problem = dealProblem(deal, d.total, channel);
  if (problem) throw new Refused(problem === "promo.tooSmall" ? "promo.small" : problem);
  if (cutOf(deal, d.total) !== d.cut) throw new Refused("cart.newTotal");
  return deal;
}

/** What a typed code gives. Whether it fits the cart, the page sees by itself. */
export const checkCode = (d: z.output<typeof codeCheck>, who: Buyer): Promise<Deal> =>
  systemDb().transaction().execute(async (tx) => {
    const shop = await tx.selectFrom("branches").select("id").where("slug", "=", d.slug).where("status", "=", "active").executeTakeFirst();
    if (!shop) throw new Refused("venue.goneTitle");
    return findDeal(tx, shop.id, d.code, who);
  });

/** For the page of a shop and the cart: does the shop use codes, those that everybody may see, and the message. */
export const readOffers = (branch: string) =>
  asVisitor(async (db) => {
    const on = (await sql<{ ok: boolean }>`select private.has_function(${branch}, 'promotions') as ok`.execute(db)).rows[0].ok;
    if (!on) return { on, codes: [], notice: null };
    const notice = await db.selectFrom("shop_notices").select(["text_bs", "text_en", "place"]).where("branch_id", "=", branch).executeTakeFirst();
    return { on, codes: (await working(db, branch).orderBy("c.created_at").orderBy("c.code").execute()).map(dealOf), notice: notice && (notice.text_bs || notice.text_en) ? { ...notice, place: notice.place as Place } : null };
  });
/** Shown codes of many shops, for the search. */
export async function readShownCodes(db: Tx, branches: string[]) {
  const rows = await db.selectFrom("promo_codes as c").select(COLUMNS).where("c.branch_id", "in", branches).orderBy("c.created_at").orderBy("c.code").execute();
  return Map.groupBy(rows.map((r) => ({ branch: r.branch_id, deal: dealOf(r) })), (r) => r.branch);
}

// ---------- The shop ----------
/** Codes that the staff can add to an order, also those that guests do not see. */
export const readStaffCodes = (me: string, branch: string) => asMember(me, async (tx) => (await working(tx, branch).orderBy("c.created_at").orderBy("c.code").execute()).map(dealOf));

export const readPromotions = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    const day = today(), rows = await tx.selectFrom("promo_codes as c").select([...COLUMNS, "c.uses_limit", "c.shown", "c.active"]).where("c.branch_id", "=", branch).orderBy("c.created_at").orderBy("c.code").execute();
    const used = await tx.selectFrom("orders").select(["code", (e) => e.fn.countAll<string>().as("n"), (e) => e.fn.sum<string>("code_cut").as("cut")]).where("branch_id", "=", branch).where("code", "<>", "").where("status", "not in", ["rejected", "cancelled"]).groupBy("code").execute();
    const notice = await tx.selectFrom("shop_notices").select(["text_bs", "text_en", "place"]).where("branch_id", "=", branch).executeTakeFirst();
    return {
      today: day, notice: { text_bs: notice?.text_bs ?? "", text_en: notice?.text_en ?? "", place: (notice?.place ?? "both") as Place },
      codes: rows.map((r) => { const u = used.find((x) => x.code === r.code), uses = Number(u?.n ?? 0); return { ...dealOf(r), id: r.id, limit: r.uses_limit, shown: r.shown, active: r.active, uses, given: Number(u?.cut ?? 0), status: codeStatus({ active: r.active, until: r.until, limit: r.uses_limit, uses }, day) }; }),
    };
  });
export type ShopCode = Awaited<ReturnType<typeof readPromotions>>["codes"][number];

export const saveCode = (me: string, d: z.output<typeof promoCode>) =>
  asMember(me, async (tx) => {
    if (d.id) {
      const row = await tx.updateTable("promo_codes").set(d.values).where("id", "=", d.id).where("branch_id", "=", d.branch).returning("code").executeTakeFirst();
      if (!row) throw new NotAllowed();
      return logForShop(tx, me, d.branch, "code_changed", row.code);
    }
    const row = await tx.insertInto("promo_codes").values({ branch_id: d.branch, code: d.code, ...d.values }).onConflict((c) => c.columns(["branch_id", "code"]).doNothing()).returning("id").executeTakeFirst();
    if (!row) throw new Refused("error.promoTaken");
    await logForShop(tx, me, d.branch, "code_added", d.code);
  });
export const saveCodePlace = (me: string, d: z.output<typeof codePlace>) =>
  asMember(me, async (tx) => {
    const row = await tx.updateTable("promo_codes").set({ place: d.place }).where("id", "=", d.id).where("branch_id", "=", d.branch).where("kind", "<>", "delivery").returning("code").executeTakeFirst();
    if (!row) throw new NotAllowed();
    await logForShop(tx, me, d.branch, "code_changed", row.code);
  });
/** Old orders keep the name and the discount. */
export const deleteCode = (me: string, d: z.output<typeof codeRef>) =>
  asMember(me, async (tx) => {
    const row = await tx.deleteFrom("promo_codes").where("id", "=", d.id).where("branch_id", "=", d.branch).returning("code").executeTakeFirst();
    if (!row) throw new NotAllowed();
    await logForShop(tx, me, d.branch, "code_deleted", row.code);
  });
export async function saveNotice(me: string, d: z.output<typeof shopNotice>) {
  await checkTexts(me, d.branch, "notice", [d.notice, d.notice_en]);
  await writeNotice(me, d);
}
const writeNotice = (me: string, d: z.output<typeof shopNotice>) =>
  asMember(me, async (tx) => {
    const values = { text_bs: d.notice, text_en: d.notice_en, place: d.place };
    await tx.insertInto("shop_notices").values({ branch_id: d.branch, ...values }).onConflict((c) => c.column("branch_id").doUpdateSet(values)).execute();
    await logForShop(tx, me, d.branch, "notice_changed", "");
  });

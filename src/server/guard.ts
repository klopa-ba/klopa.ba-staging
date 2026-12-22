import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { findProblem, LONGEST_ATTEMPT, type AttemptKind, type TextPlace } from "@/core/guard";
import { formatMoney } from "@/core/menu";
import type { adsAllow, attemptAnswer, guardWords } from "@/core/marketing-input";
import { asMember, asSystem } from "@/db";
import { NotAllowed, Refused, writeLog } from "./accounts";
import { logForShop, type Tx } from "./menu";

/* No advertising past Klopa. A refused text is recorded for Admin in its own step, because the step that would have saved the text is undone. */

async function record(tx: Tx, branch: string, kind: AttemptKind, place: TextPlace, words: string) {
  const text = words.slice(0, LONGEST_ATTEMPT);
  const again = await tx.updateTable("ad_attempts").set((e) => ({ times: e("times", "+", 1), at: new Date() }))
    .where("id", "in", (e) => e.selectFrom("ad_attempts").select("id").where("branch_id", "=", branch).where("kind", "=", kind).where("place", "=", place).where("status", "=", "open").where("at", ">", sql<Date>`now() - interval '1 day'`).orderBy("at", "desc").limit(1)).executeTakeFirst();
  if (!again.numUpdatedRows) await tx.insertInto("ad_attempts").values({ branch_id: branch, kind, place, text }).execute();
}
const manages = async (tx: Tx, branch: string) => (await sql<{ ok: boolean; admin: boolean }>`select private.manages_branch(${branch}) as ok, private.is_admin() as admin`.execute(tx)).rows[0];

/** Refuses texts of a shop that advertise past Klopa. `name`: also no promotion, because names are seen in lists. Klopa itself may write what it wants. */
export async function checkTexts(me: string, branch: string, place: TextPlace, texts: (string | undefined)[], names: (string | undefined)[] = []) {
  const problem = await asMember(me, async (tx) => {
    const may = await manages(tx, branch);
    if (!may.ok) throw new NotAllowed();
    if (may.admin) return null;
    return asSystem(tx, async () => {
      const { words } = await tx.selectFrom("ad_settings").select("words").executeTakeFirstOrThrow(), clean = (list: (string | undefined)[]) => list.filter((x): x is string => Boolean(x));
      const found = findProblem(clean(names), words, true) ?? findProblem(clean(texts), words);
      if (found) await record(tx, branch, found.kind, place, found.text);
      return found;
    });
  });
  if (problem) throw new Refused(`guard.${problem.kind}`, problem.word);
}

/** PostgreSQL refused an old price that the dish never had. See the migration "menu_offers_and_drafts". */
export async function watchOldPrice<T>(me: string, branch: string, dish: { name: string; old_price?: number | null }, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if ((error as { code?: string }).code === "KL030")
      await asMember(me, async (tx) => { const may = await manages(tx, branch); if (may.ok && !may.admin) await asSystem(tx, () => record(tx, branch, "price", "dish", `${dish.name}: ${formatMoney(dish.old_price ?? 0)}`)); });
    throw error;
  }
}

// ---------- Klopa ----------
/** Ignores an attempt, warns the shop, or stops its marketing. */
export const answerAttempt = (me: string, d: z.output<typeof attemptAnswer>) =>
  asMember(me, async (tx) => {
    const row = await tx.updateTable("ad_attempts").set({ status: d.answer, answered_at: new Date() }).where("id", "=", d.id).where("status", "=", "open").returning("branch_id").executeTakeFirst();
    if (!row) throw new NotAllowed(); // answered meanwhile
    if (d.answer === "stopped") {
      await tx.insertInto("ad_blocks").values({ branch_id: row.branch_id }).onConflict((c) => c.doNothing()).execute();
      await tx.updateTable("ad_attempts").set({ status: "ignored", answered_at: new Date() }).where("branch_id", "=", row.branch_id).where("status", "=", "open").execute();
    }
    if (d.answer !== "ignored") await logForShop(tx, me, row.branch_id, d.answer === "stopped" ? "ads_stopped" : "ads_warned", "");
  });
export const allowAds = (me: string, d: z.output<typeof adsAllow>) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("ad_blocks").where("branch_id", "=", d.branch).executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
    await logForShop(tx, me, d.branch, "ads_allowed", "");
  });
export const saveWords = (me: string, d: z.output<typeof guardWords>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("ad_settings").set({ words: d.words }).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await writeLog(tx, me, null, "settings_changed", { key: "mk.words" });
  });

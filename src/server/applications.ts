import "server-only";
import { randomInt } from "node:crypto";
import { sql } from "kysely";
import type { z } from "zod";
import { slugFor } from "@/core/menu";
import type { applicationRefusal } from "@/core/admin-input";
import type { application } from "@/core/shop";
import { asMember, asVisitor, systemDb } from "@/db";
import { NotAllowed, writeLog } from "./accounts";
import { allowed, visitorAddress } from "./limits";
import { peopleOf } from "./request-history";

const MAX_OPEN = 200;

/** What the form on the guest website offers. */
export const applicationChoices = () =>
  asVisitor(async (db) => ({
    cities: await db.selectFrom("cities").select(["id", "name"]).where("active", "=", true).orderBy("position").execute(),
    types: await db.selectFrom("business_types").select(["id", "name_bs", "name_en"]).where("active", "=", true).orderBy("position").execute(),
    /** What Klopa costs, for the text above the form. */
    from: (await db.selectFrom("packages").select((e) => e.fn.min("price").as("n")).executeTakeFirst())?.n ?? null,
    months: (await db.selectFrom("billing_settings").select("free_months").executeTakeFirst())?.free_months ?? 0,
  }));

/** Stops somebody who sends the form again and again. */
export async function mayApply(): Promise<boolean> {
  if (!(await allowed(`apply:${await visitorAddress()}`, 10)) || !(await allowed("apply", 60))) return false;
  const { open } = await systemDb().selectFrom("applications").select((e) => e.fn.countAll<string>().as("open")).where("status", "=", "new").executeTakeFirstOrThrow();
  return Number(open) < MAX_OPEN;
}

/** Saves an application. Visitors have no right to write, so the server does it for them, after all checks. */
export async function sendApplication(a: z.output<typeof application>) {
  const choices = await applicationChoices();
  if (!choices.cities.some((c) => c.id === a.city) || a.types.some((x) => !choices.types.some((y) => y.id === x))) throw new NotAllowed();
  if (a.website) return; // a program: it gets the same answer, but nothing is saved
  await systemDb().insertInto("applications").values({
    name: a.name, owner: a.owner, company: a.company, phone: a.phone, address: a.address, city_id: a.city, description: a.description,
    types: [...new Set(a.types)] as string[], services: [...new Set(a.services)] as string[], listed: a.listed,
  }).onConflict((c) => c.doNothing()).execute();
}

/** New ones first, the oldest of them on top, because they wait the longest. Then the last 30 that were decided. */
export const listApplications = (me: string) =>
  asMember(me, async (db) => {
    const all = db.selectFrom("applications as a").innerJoin("cities as c", "c.id", "a.city_id").leftJoin("branches as b", "b.id", "a.branch_id")
      .select(["a.id", "a.status", "a.name", "a.owner", "a.company", "a.phone", "a.address", "a.description", "a.types", "a.services", "a.listed", "a.created_at", "a.decided_at", "a.decided_by", "a.reason", "a.cleared_at", "c.name as city", "b.slug", "b.name as shop"]);
    const decided = await all.where("a.status", "<>", "new").orderBy("a.decided_at", "desc").limit(30).execute(), person = await peopleOf(db, decided.map((a) => a.decided_by));
    return {
      open: await all.where("a.status", "=", "new").orderBy("a.created_at").execute(),
      decided: decided.map((a) => ({ ...a, by: person(a.decided_by)?.name ?? null })),
      types: await db.selectFrom("business_types").select(["id", "name_bs", "name_en"]).execute(),
    };
  });

export const countApplications = (me: string) =>
  asMember(me, async (db) => Number((await db.selectFrom("applications").select((e) => e.fn.countAll<string>().as("n")).where("status", "=", "new").executeTakeFirstOrThrow()).n));

/** A new application, to fill in the form for a new shop. */
export const getApplication = (me: string, id: string) =>
  asMember(me, async (db) => {
    const a = await db.selectFrom("applications").selectAll().where("id", "=", id).where("status", "=", "new").executeTakeFirst();
    return a ? { ...a, username: `${slugFor(a.name, []).slice(0, 22).replace(/-$/, "")}.vlasnik` } : null;
  });

/** Easy to read out over the phone: no 0 and o, no 1 and l. */
export const suggestPassword = () => {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join("")).join("-");
};

export const rejectApplication = (me: string, a: z.output<typeof applicationRefusal>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("applications").set({ status: "rejected", decided_at: new Date(), decided_by: me, reason: a.reason_text }).where("id", "=", a.id).where("status", "=", "new").returning("name").executeTakeFirst();
    if (!done) throw new NotAllowed();
    await writeLog(tx, me, null, "application_rejected", { about: done.name });
  });

/** Removes every name, the phone number, the address and what was written. Date, town and decision stay, and so does a shop made from it. */
export const deleteApplication = (me: string, a: { id: string }) =>
  asMember(me, async (tx) => {
    const { rows } = await sql<{ ok: boolean }>`select private.clear_application(${a.id}) as ok`.execute(tx);
    if (!rows[0]?.ok) throw new NotAllowed();
  });

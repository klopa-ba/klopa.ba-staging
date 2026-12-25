import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import type { companyName, ownerName } from "@/core/billing-input";
import { plain } from "@/core/menu";
import { asMember } from "@/db";
import { NotAllowed, writeLog } from "./accounts";
import { listMyShops } from "./my-shops";

/* Businesses with their owners and shops, for Admin. A shop belongs to a business by its link in the database. The same name proves nothing. */

export const readCompanies = async (me: string) => {
  const shops = await listMyShops(me), facts = await asMember(me, async (tx) => {
    if (!(await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx)).rows[0].ok) throw new NotAllowed();
    return {
      firms: await tx.selectFrom("businesses").select(["id", "name", "created_at"]).orderBy("name").orderBy("created_at").execute(),
      owners: await tx.selectFrom("memberships as m").innerJoin("users as u", "u.id", "m.user_id").select(["m.business_id", "u.id", "u.name", "u.username", "u.disabled"]).where("m.role", "=", "owner").orderBy("u.name").execute(),
      bills: await tx.selectFrom("shop_crm").select(["branch_id", "company", "jib"]).execute(),
    };
  });
  return facts.firms.map((f) => {
    const owners = facts.owners.filter((o) => o.business_id === f.id).map((o) => ({ id: o.id, name: o.name, username: o.username, disabled: o.disabled }));
    const mine = shops.filter((s) => s.business_id === f.id).map((s) => { const bill = facts.bills.find((b) => b.branch_id === s.id); return { ...s, company: bill?.company ?? "", jib: bill?.jib ?? "" }; });
    return {
      id: f.id, name: f.name, created: f.created_at, owners, shops: mine,
      /** Other businesses of the same person. Their invoices stay apart. */
      others: facts.firms.filter((x) => x.id !== f.id && facts.owners.some((o) => o.business_id === x.id && owners.some((mineOwner) => mineOwner.id === o.id))).map(({ id, name }) => ({ id, name })),
      twin: facts.firms.some((x) => x.id !== f.id && plain(x.name.trim()) === plain(f.name.trim())),
      words: plain([f.name, ...owners.flatMap((o) => [o.name, o.username ?? ""]), ...mine.flatMap((s) => [s.name, s.city, s.phone, s.company, s.jib])].join(" ")),
    };
  });
};

/** Another name for the company. Where the old name was printed on future invoices, the new one is printed now. Sent invoices stay. */
export const renameCompany = (me: string, c: z.output<typeof companyName>) =>
  asMember(me, async (tx) => {
    const old = await tx.selectFrom("businesses").select("name").where("id", "=", c.business).executeTakeFirst();
    if (old?.name === c.name) return;
    const done = await tx.updateTable("businesses").set({ name: c.name }).where("id", "=", c.business).executeTakeFirst();
    if (!old || done.numUpdatedRows !== 1n) throw new NotAllowed();
    await tx.updateTable("business_billing").set({ company: c.name }).where("business_id", "=", c.business).where("company", "=", old.name).execute();
    await tx.updateTable("shop_crm").set({ company: c.name }).where("company", "=", old.name).where("branch_id", "in", tx.selectFrom("branches").select("id").where("business_id", "=", c.business)).execute();
    await writeLog(tx, me, c.business, "company_renamed", { about: `${old.name} → ${c.name}` });
  });
/** Another name for the person. It is the same account, so the username, the password and all shops stay. */
export const renameOwner = (me: string, o: z.output<typeof ownerName>) =>
  asMember(me, async (tx) => {
    if (!(await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx)).rows[0].ok) throw new NotAllowed();
    const old = await tx.selectFrom("memberships as m").innerJoin("users as u", "u.id", "m.user_id").select("u.name").where("m.business_id", "=", o.business).where("m.user_id", "=", o.user).where("m.role", "=", "owner").executeTakeFirst();
    if (old?.name === o.name) return;
    if (!old || (await tx.updateTable("users").set({ name: o.name, updated_at: new Date() }).where("id", "=", o.user).executeTakeFirst()).numUpdatedRows !== 1n) throw new NotAllowed();
    await writeLog(tx, me, o.business, "owner_renamed", { about: `${old.name} → ${o.name}` });
  });
export type CompanyGroup = Awaited<ReturnType<typeof readCompanies>>[number];

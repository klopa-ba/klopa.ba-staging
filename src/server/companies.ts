import "server-only";
import { sql } from "kysely";
import { plain } from "@/core/menu";
import { asMember } from "@/db";
import { NotAllowed } from "./accounts";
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
export type CompanyGroup = Awaited<ReturnType<typeof readCompanies>>[number];

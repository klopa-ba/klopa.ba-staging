import "server-only";
import { sql } from "kysely";
import type { AdKind } from "@/core/marketing";
import { asMember, asSystem } from "@/db";
import { NotAllowed } from "./accounts";
import { readApplications } from "./applications";
import { planRequests, readPrices, type PastPlan } from "./billing";
import type { Tx } from "./menu";
import { MOST, peopleOf, serviceRequests, type PastRequest, type Person } from "./request-history";

/* All requests in one list for Admin: new shops, and shops that ask for services, a subscription or a paid place.
   Every kind keeps its own table, steps and page for the answer. Here they are only read. */

type Shop = { id: string; name: string; slug: string; color: string; logo_text: string; /** The business and the company on the invoice. */ firms: string[] };
type Application = Awaited<ReturnType<typeof readApplications>>["open"][number] & { by?: string | null };
export type AdTerms = { pos: number; days: number; price: number };
export type PastAd = { kind: AdKind; who: Person | null; asked: AdTerms | null; want: Date; approved: AdTerms | null; by: Person | null; automatic: boolean; reason: string };
export type Request = {
  id: string; status: "pending" | "approved" | "rejected" | "replaced"; at: Date; answered: Date | null; shop: Shop | null; /** What the search looks at. */ words: string; phone: string;
} & ({ type: "shop"; data: Application } | { type: "services"; data: PastRequest } | { type: "plan"; data: PastPlan } | { type: "ads"; data: PastAd });

async function onlyAdmin(tx: Tx) {
  if (!(await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx)).rows[0].ok) throw new NotAllowed();
}

async function adRequests(tx: Tx) {
  // Who asked and answered is closed for shops, so the server reads it after the check above.
  const list = await asSystem(tx, () => tx.selectFrom("ad_campaigns").select(["id", "branch_id", "kind", "status", "want_at", "asked_at", "answered_at", "asked_by", "answered_by", "automatic", "asked", "approved", "reason", "pos", "days", "price"])
    .where("by_klopa", "=", false).orderBy(sql`status = 'pending'`, "desc").orderBy("asked_at", "desc").limit(MOST).execute()), person = await peopleOf(tx, list.flatMap((r) => [r.asked_by, r.answered_by]));
  return list.map((r) => ({ id: r.id, branch: r.branch_id, status: r.status as "pending" | "approved" | "rejected", at: r.asked_at, answered: r.answered_at,
    data: { kind: r.kind as AdKind, who: person(r.asked_by), asked: (r.asked as AdTerms | null) ?? (r.status === "approved" ? null : { pos: r.pos, days: r.days, price: r.price }), // only an approval can change a request
      want: r.want_at, approved: r.approved as AdTerms | null, by: person(r.answered_by), automatic: r.automatic, reason: r.reason } }));
}

/** Waiting ones first, the oldest on top. Then the answered ones, the newest on top. */
export const readRequests = (me: string) =>
  asMember(me, async (tx) => {
    await onlyAdmin(tx);
    const shops = new Map((await tx.selectFrom("branches as b").innerJoin("businesses as f", "f.id", "b.business_id").leftJoin("shop_crm as c", "c.branch_id", "b.id").select(["b.id", "b.name", "b.slug", "b.color", "b.logo_text", "f.name as firm", "c.company"]).execute())
      .map(({ firm, company, ...b }): [string, Shop] => [b.id, { ...b, firms: [...new Set([firm, company ?? ""].filter(Boolean))] }]));
    const { open, decided, types } = await readApplications(tx), services = await serviceRequests(tx), plans = await planRequests(tx), ads = await adRequests(tx);
    const about = (branch: string, who: Person | null | undefined) => { const shop = shops.get(branch)!; return { shop, words: [shop.name, ...shop.firms, who?.name].filter(Boolean).join(" "), phone: "" }; };
    const list: Request[] = [
      ...[...open, ...decided].map((a): Request => {
        const shop = shops.get(a.branch_id ?? "") ?? null;
        return { id: a.id, type: "shop", status: a.status === "new" ? "pending" : a.status === "accepted" ? "approved" : "rejected", at: a.created_at, answered: a.decided_at, shop, words: [a.name, a.company, a.owner, shop?.name, ...(shop?.firms ?? [])].filter(Boolean).join(" "), phone: a.phone, data: a };
      }),
      ...services.map((r): Request => ({ id: r.id, type: "services", status: r.status as Request["status"], at: r.asked!.at, answered: r.answered?.at ?? null, ...about(r.branch, r.asked!.who), data: r })),
      ...plans.map((r): Request => ({ id: r.id, type: "plan", status: r.status, at: r.at, answered: r.answered_at, ...about(r.branch, r.asked), data: r })),
      ...ads.map(({ branch, data, ...r }): Request => ({ ...r, type: "ads", ...about(branch, data.who), data })),
    ];
    const waits = (r: Request) => r.status === "pending";
    return { types, prices: await readPrices(tx), list: list.sort((a, b) => Number(waits(b)) - Number(waits(a)) || (waits(a) ? a.at.getTime() - b.at.getTime() : (b.answered ?? b.at).getTime() - (a.answered ?? a.at).getTime())) };
  });

/** Everything that waits for an answer, for the number in the menu. */
export const countRequests = (me: string) =>
  asMember(me, async (tx) => {
    await onlyAdmin(tx);
    const { rows } = await sql<{ n: string }>`select (select count(*) from applications where status = 'new') + (select count(*) from service_requests where status = 'pending') + (select count(*) from plan_requests where status = 'pending') + (select count(*) from ad_campaigns where status = 'pending') as n`.execute(tx);
    return Number(rows[0].n);
  });

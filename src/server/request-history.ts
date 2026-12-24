import "server-only";
import { sql } from "kysely";
import { inOrder, samePublished, type Published } from "@/core/admin-input";
import { asSystem } from "@/db";
import type { Tx } from "./menu";

/* Who asked for something, who answered and what came out of it. PostgreSQL decides which requests a person sees. */

/** `name` is empty for somebody from Klopa when a shop looks: a shop sees "Klopa", Admin sees the person. */
export type Person = { name: string; klopa: boolean };

/** Names for people that this person has already seen in a request. Null when it was not saved. */
export async function peopleOf(tx: Tx, ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id) => id !== null))];
  if (!wanted.length) return () => null;
  const admin = (await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx)).rows[0].ok;
  const rows = await asSystem(tx, () => tx.selectFrom("users as u").leftJoin("platform_admins as a", "a.user_id", "u.id").select(["u.id", "u.name", "a.user_id as klopa"]).where("u.id", "in", wanted).execute());
  const all = new Map(rows.map((r): [string, Person] => [r.id, { name: r.klopa && !admin ? "" : r.name, klopa: Boolean(r.klopa) }]));
  return (id: string | null) => (id ? all.get(id) ?? null : null);
}

export type PastRequest = {
  id: string; branch: string; status: "pending" | "approved" | "rejected" | "replaced" | "published";
  /** Null: Klopa published without a request, or (when `known` is false) it was not saved. */
  asked: { who: Person | null; role: string | null; at: Date } | null; known: boolean;
  before: Published | null; wanted: Published | null; published: Published | null; /** Published, but not what the shop asked for. */ other: boolean;
  answered: { who: Person | null; at: Date } | null; reason: string;
};

/** How many finished requests of one kind the page for all shops reads. */
export const MOST = 1000;

/** Requests for services and everything that was published, the newest first. Workers see only what was published, and only the owner and Admin the package.
    Without a shop: the requests of all shops, for Admin. */
export async function serviceRequests(tx: Tx, branch?: string): Promise<PastRequest[]> {
  const { rows: [may] } = branch ? await sql<{ manages: boolean; pays: boolean }>`select private.manages_branch(${branch}) as manages, private.pays_for(${branch}) as pays`.execute(tx)
    : await sql<{ manages: boolean; pays: boolean }>`select private.is_admin() as manages, private.is_admin() as pays`.execute(tx);
  const requests = await tx.selectFrom("service_requests").selectAll().$if(Boolean(branch), (q) => q.where("branch_id", "=", branch!)).orderBy(sql`status = 'pending'`, "desc").orderBy("at", "desc").limit(branch ? 100 : MOST).execute();
  const published = await tx.selectFrom("service_history").selectAll().$if(Boolean(branch), (q) => q.where("branch_id", "=", branch!)).$if(!branch, (q) => q.where("request_id", "is not", null)).orderBy("at", "desc").limit(branch ? 100 : MOST).execute();
  const person = await peopleOf(tx, may.manages ? [...requests.flatMap((r) => [r.user_id, r.decided_by]), ...published.map((h) => h.user_id)] : []);
  const state = (services: string[] | null, listed: boolean | null, pack: string | null = null): Published | null => (services && listed !== null ? { services: inOrder(services), listed, pack: may.pays ? pack : null } : null);
  const used = new Set<string>();
  const list = requests.map((r): PastRequest => {
    const h = published.find((x) => x.request_id === r.id), wanted = state(r.services, r.listed, r.package)!, out = h ? state(h.services, h.listed, r.package_published) : null;
    if (h) used.add(h.id);
    return {
      id: r.id, branch: r.branch_id, status: r.status as PastRequest["status"], asked: { who: person(r.user_id), role: r.role, at: r.at }, known: true,
      before: state(r.services_before, r.listed_before, r.package_before) ?? (h ? state(h.services_before, h.listed_before) : null), wanted, published: out, other: Boolean(out && !samePublished(wanted, out)),
      answered: r.decided_at ? { who: person(r.decided_by), at: r.decided_at } : null, reason: r.reason,
    };
  });
  const alone = published.filter((h) => branch && !used.has(h.id)).map((h): PastRequest => ({
    id: h.id, branch: h.branch_id, status: "published", asked: null, known: h.complete, before: state(h.services_before, h.listed_before), wanted: null, published: state(h.services, h.listed), other: false,
    answered: { who: person(h.user_id), at: h.at }, reason: "",
  }));
  const at = (r: PastRequest) => (r.status === "pending" ? Infinity : (r.answered ?? r.asked!).at.getTime());
  return [...list, ...alone].sort((a, b) => (at(a) === at(b) ? 0 : at(b) - at(a)));
}

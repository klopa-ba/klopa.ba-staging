import "server-only";
import { sql } from "kysely";
import { headers } from "next/headers";
import type { z } from "zod";
import { PORTALS, portalFor, type Portal } from "@/config/portals";
import { plain } from "@/core/menu";
import { OPEN, slugIn, STATUSES, type changedSuggestion, type handSuggestion, type newSuggestion, type Priority, type suggestionComment, type SuggestionStatus, type SuggestionType, type Target } from "@/core/suggestions";
import { asMember, systemDb } from "@/db";
import { CHANGES } from "@/i18n/changes";
import { getAdmin, getCustomer, getMember } from "./access";
import { NotAllowed, Refused } from "./accounts";
import { allowed, visitorAddress } from "./limits";
import { suggestionsAreOn } from "./settings";

/* Change suggestions. Staging is open, so anybody can write one, but only through this file. Reading and changing is only for Admin, and PostgreSQL checks it. */

/** More than this in 10 minutes is not a person writing. */
const PER_VISITOR = 30, ALL = 200;

/** As whom the page is open now. The browser does not decide it. */
async function viewerNow(portal: Portal, branch: { id: string; business_id: string } | null) {
  if (portal === "admin") { const me = await getAdmin(); return { viewer: me ? "admin" : "", admin: me }; }
  if (portal === "web") return { viewer: (await getCustomer()) ? "customer" : "guest", admin: null };
  const roles = (await getMember())?.roles ?? [], here = branch && (roles.find((r) => r.branch_id === branch.id) ?? roles.find((r) => r.role === "owner" && r.business_id === branch.business_id));
  return { viewer: (here || roles[0])?.role ?? "", admin: null };
}

/** From the light bulb. */
export async function sendSuggestion(d: z.output<typeof newSuggestion>) {
  if (!(await suggestionsAreOn())) throw new Refused("sg.isOff");
  if (!(await allowed(`suggest:${await visitorAddress()}`, PER_VISITOR)) || !(await allowed("suggest", ALL))) throw new Refused("error.tooMany");
  const host = (await headers()).get("host") ?? "", portal = portalFor(host), slug = slugIn(d.path);
  const branch = slug ? (await systemDb().selectFrom("branches").select(["id", "business_id"]).where("slug", "=", slug).executeTakeFirst()) ?? null : null;
  const { viewer, admin } = await viewerNow(portal, branch), local = /^([a-z]+\.)?localhost(:|$)/.test(host);
  await systemDb().insertInto("suggestions").values({
    id: d.once, portal, target: d.target, place: d.place, url: host ? `${local ? "http" : "https"}://${host}${d.path}` : "", selector: d.target === "page" ? "" : d.selector, code: d.target === "page" ? "" : d.code,
    viewer, branch_id: branch?.id ?? null, screen_width: d.width, screen_height: d.height, author: admin?.name.slice(0, 40) ?? d.sgName, author_id: admin?.id ?? null,
    type: d.sgType, priority: d.sgPriority, text: d.sgText, why: d.sgWhy,
  }).onConflict((c) => c.column("id").doNothing()).execute();
}

/** Without the light bulb, for example from a meeting. */
export const addSuggestion = (me: string, d: z.output<typeof handSuggestion>) =>
  asMember(me, async (tx) => {
    const { name } = await tx.selectFrom("users").select("name").where("id", "=", me).executeTakeFirstOrThrow();
    await tx.insertInto("suggestions").values({ id: d.once, portal: d.portal, target: "page", place: d.sgPlace, author: name.slice(0, 40), author_id: me, type: d.sgType, priority: d.sgPriority, text: d.sgText, why: d.sgWhy })
      .onConflict((c) => c.column("id").doNothing()).execute();
  });

export const countNewSuggestions = (me: string) => asMember(me, async (db) => Number((await db.selectFrom("suggestions").select((e) => e.fn.countAll<string>().as("n")).where("status", "=", "new").executeTakeFirstOrThrow()).n));

/** Comments of others that came after the own mark. Somebody new does not begin with everything that was ever written. */
const unread = (me: string) => sql<boolean>`(e.what = 'comment' and e.user_id <> ${me} and e.at > greatest(coalesce(m.seen_at, '-infinity'), (select u.created_at from users u where u.id = ${me})))`;

export type SuggestionFilter = { /** "unread": with comments that this Admin has not read. */ status: SuggestionStatus | "open" | "unread" | "all"; /** The newest suggestion first, and not the last activity. */ newest?: boolean; portal?: Portal; type?: SuggestionType; priority?: Priority; q: string };
export const MOST_SHOWN = 300;

export const readSuggestions = (me: string, f: SuggestionFilter) =>
  asMember(me, async (db) => {
    const { rows } = { rows: await db.selectFrom("suggestions as s").leftJoin("branches as b", "b.id", "s.branch_id").selectAll("s").select("b.name as shop").orderBy("s.at", "desc").limit(5000).execute() };
    const talks = new Map((await sql<{ id: string; last: Date; comments: string; unread: string }>`select e.suggestion_id as id, max(e.at) as last, count(*) filter (where e.what = 'comment') as comments, count(*) filter (where ${unread(me)}) as unread
      from suggestion_events e left join suggestion_seen m on m.suggestion_id = e.suggestion_id and m.user_id = ${me} group by e.suggestion_id`.execute(db)).rows.map((r) => [r.id, r]));
    const unreadOf = (id: string) => Number(talks.get(id)?.unread ?? 0), lastOf = (s: { id: string; at: Date }) => (talks.get(s.id)?.last ?? s.at).getTime();
    if (!f.newest) rows.sort((a, b) => lastOf(b) - lastOf(a));
    const words = plain(f.q), exact = /^#(\d{1,9})$/.exec(f.q)?.[1], fits = rows.filter((s) => (!f.portal || s.portal === f.portal) && (!f.type || s.type === f.type) && (!f.priority || s.priority === f.priority)
      && (!f.q || (exact ? s.number === Number(exact) : plain(`#${s.number} ${s.place} ${s.text} ${s.why} ${s.author} ${s.shop ?? ""}`).includes(words))));
    const count = Object.fromEntries(STATUSES.map((x) => [x, fits.filter((s) => s.status === x).length])) as Record<SuggestionStatus, number>;
    const found = fits.filter((s) => f.status === "all" || (f.status === "unread" ? unreadOf(s.id) > 0 : f.status === "open" ? OPEN.includes(s.status as SuggestionStatus) : s.status === f.status)), shown = found.slice(0, MOST_SHOWN), ids = shown.map((s) => s.id);
    const events = ids.length ? await db.selectFrom("suggestion_events as e").innerJoin("users as u", "u.id", "e.user_id").leftJoin("suggestion_seen as m", (j) => j.onRef("m.suggestion_id", "=", "e.suggestion_id").on("m.user_id", "=", me)).select(unread(me).as("fresh")).select(["e.id", "e.suggestion_id", "e.at", "e.what", "e.before", "e.after", "u.name as who"]).where("e.suggestion_id", "in", ids).orderBy("e.at").execute() : [];
    return {
      count, unread: fits.filter((s) => unreadOf(s.id) > 0).length, found: found.length, all: rows.length,
      list: shown.map((s) => ({
        id: s.id, number: s.number, at: s.at.getTime(), portal: PORTALS.find((p) => p === s.portal)!, target: s.target as Target, place: s.place, url: s.url, selector: s.selector, code: s.code, viewer: s.viewer, shop: s.shop ?? "",
        width: s.screen_width, height: s.screen_height, author: s.author, known: s.author_id !== null, type: s.type as SuggestionType, priority: s.priority as Priority, text: s.text, why: s.why, status: s.status as SuggestionStatus, outcome: s.outcome, version: s.version, comments: Number(talks.get(s.id)?.comments ?? 0), unread: unreadOf(s.id),
        events: events.filter((e) => e.suggestion_id === s.id).map((e) => ({ id: e.id, at: e.at.getTime(), who: e.who, what: e.what as EventKind, before: e.before, after: e.after, fresh: e.fresh })),
      })),
    };
  });
export type EventKind = "comment" | "type" | "priority" | "status" | "text" | "why" | "outcome" | "version";
export type Suggestion = Awaited<ReturnType<typeof readSuggestions>>["list"][number];

/** What was done in each version, for the change log. */
export const doneSuggestions = (me: string) =>
  asMember(me, (db) => db.selectFrom("suggestions").select(["id", "number", "portal", "place", "text", "version"]).where("version", "is not", null).orderBy("number").execute());

/** Every changed field becomes its own line in the history. */
export const changeSuggestion = (me: string, d: z.output<typeof changedSuggestion>) =>
  asMember(me, async (tx) => {
    const old = await tx.selectFrom("suggestions").select(["type", "priority", "status", "text", "why", "outcome", "version"]).where("id", "=", d.id).forUpdate().executeTakeFirst();
    if (!old || (d.sgVersion ?? 0) > CHANGES.length) throw new NotAllowed();
    const next = { type: d.sgType, priority: d.sgPriority, status: d.sgStatus, text: d.sgText, why: d.sgWhy, outcome: d.sgOutcome, version: d.sgVersion }, words = (x: string | number | null) => String(x ?? "").replace(/\r\n/g, "\n");
    const changed = (Object.keys(next) as (keyof typeof next)[]).filter((k) => words(next[k]) !== words(old[k]));
    if (!changed.length) return;
    await tx.updateTable("suggestions").set(next).where("id", "=", d.id).execute();
    await tx.insertInto("suggestion_events").values(changed.map((what) => ({ suggestion_id: d.id, user_id: me, what, before: words(old[what]), after: words(next[what]) }))).execute();
  });

export const commentSuggestion = (me: string, d: z.output<typeof suggestionComment>) =>
  asMember(me, async (tx) => { await tx.insertInto("suggestion_events").values({ suggestion_id: d.id, user_id: me, what: "comment", after: d.sgComment }).execute(); });

/** This Admin has read the comments up to this one. What came later stays new. */
export const markSuggestionSeen = (me: string, comment: string) =>
  asMember(me, (tx) => sql`insert into suggestion_seen as m (user_id, suggestion_id, seen_at) select ${me}, e.suggestion_id, e.at from suggestion_events e where e.id = ${comment}
    on conflict (user_id, suggestion_id) do update set seen_at = greatest(m.seen_at, excluded.seen_at)`.execute(tx));

export const deleteSuggestion = (me: string, d: { id: string }) =>
  asMember(me, async (tx) => { if (!(await tx.deleteFrom("suggestions").where("id", "=", d.id).executeTakeFirst()).numDeletedRows) throw new NotAllowed(); });

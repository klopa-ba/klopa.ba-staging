import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { servicesState, type companyData, type note, type reminder, type servicesPublished, type servicesRequest } from "@/core/admin-input";
import { monthly, openLines, packageOf, publishPlan } from "@/core/billing";
import { SERVICES } from "@/core/shop";
import { asMember } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { logPlan, readPlans, readPrices, saveLines, todayHere } from "./billing";
import { logForShop, type Tx } from "./menu";

/* What Admin knows about a shop and changes for it, and the services that a shop asks for. PostgreSQL checks every step. */

export const QUIET_DAYS = 14;

/** Contact and reminder of every shop, and when the shop itself last changed something. What Klopa does for a shop does not count. */
export const listAttention = (me: string) =>
  asMember(me, async (db) => {
    const { rows } = await sql<{ id: string; words: string; remind: string | null; due: boolean; last: Date | null; quiet: boolean; asked: boolean }>`
      select b.id, concat_ws(' ', c.person, c.company, c.email) as words, c.remind_on::text as remind, coalesce(c.remind_on <= (now() at time zone 'Europe/Sarajevo')::date, false) as due, l.last,
        b.status = 'active' and coalesce(l.last, b.created_at) < now() - make_interval(days => ${QUIET_DAYS}::integer) as quiet, exists (select 1 from service_requests r where r.branch_id = b.id) as asked
      from branches b left join shop_crm c on c.branch_id = b.id
      left join lateral (select max(a.at) as last from audit_log a where a.branch_id = b.id and exists (select 1 from memberships m where m.user_id = a.user_id)) l on true`.execute(db);
    return new Map(rows.map((r) => [r.id, r]));
  });

export const readCompany = (me: string, branch: string) =>
  asMember(me, async (db) =>
    (await db.selectFrom("shop_crm").select(["person", "email", "company", "address", "jib", "vat_no", sql<string | null>`remind_on::text`.as("remind_on"), "remind_text"]).where("branch_id", "=", branch).executeTakeFirst())
      ?? { person: "", email: "", company: "", address: "", jib: "", vat_no: "", remind_on: null, remind_text: "" });

/** Towns and types for the form. Hidden ones are there only when this shop uses them. */
export const dataChoices = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const { city_id } = await db.selectFrom("branches").select("city_id").where("id", "=", branch).executeTakeFirstOrThrow();
    const used = (await db.selectFrom("branch_types").select("type_id").where("branch_id", "=", branch).execute()).map((x) => x.type_id);
    const cities = await db.selectFrom("cities").select(["id", "name", "active"]).orderBy("position").execute();
    const types = await db.selectFrom("business_types").select(["id", "name_bs", "name_en", "active"]).orderBy("position").execute();
    return { city: city_id, used, cities: cities.filter((c) => c.active || c.id === city_id), types: types.filter((x) => x.active || used.includes(x.id)) };
  });

export const saveCompany = (me: string, d: z.output<typeof companyData>) =>
  asMember(me, async (tx) => {
    const before = await tx.selectFrom("branches").select("city_id").where("id", "=", d.branch).executeTakeFirst();
    const { rows } = await sql<{ ok: boolean }>`select private.set_shop_look(${d.branch}, ${d.city}, ${d.logo}, ${d.color}, ${d.cover_color}) as ok`.execute(tx);
    if (!rows[0]?.ok) throw new NotAllowed();
    if (before && before.city_id !== d.city) await tx.deleteFrom("delivery_maps").where("branch_id", "=", d.branch).execute(); // the old zones are in another town
    await tx.updateTable("branches").set({ name: d.name, address: d.address, phone: d.phone, description_bs: d.description_bs, description_en: d.description_en }).where("id", "=", d.branch).execute();
    await tx.deleteFrom("branch_types").where("branch_id", "=", d.branch).where("type_id", "not in", d.types).execute();
    await tx.insertInto("branch_types").values(d.types.map((type_id) => ({ branch_id: d.branch, type_id }))).onConflict((c) => c.doNothing()).execute();
    const contact = { person: d.person, email: d.email, company: d.firm, address: d.bill_address, jib: d.jib, vat_no: d.vat_no };
    await tx.insertInto("shop_crm").values({ branch_id: d.branch, ...contact }).onConflict((c) => c.column("branch_id").doUpdateSet(contact)).execute();
    await logForShop(tx, me, d.branch, "shop_details", "");
  });

// ---------- Notes and reminder ----------
export const addNote = (me: string, n: z.output<typeof note>) =>
  asMember(me, (tx) => tx.insertInto("shop_notes").values({ branch_id: n.branch, kind: n.kind, text: n.text, user_id: me }).execute());

export const deleteNote = (me: string, n: { branch: string; id: string }) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("shop_notes").where("id", "=", n.id).where("branch_id", "=", n.branch).executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
  });

export const setReminder = (me: string, r: z.output<typeof reminder>) =>
  asMember(me, (tx) => {
    const values = { remind_on: r.day, remind_text: r.text };
    return tx.insertInto("shop_crm").values({ branch_id: r.branch, ...values }).onConflict((c) => c.column("branch_id").doUpdateSet(values)).execute();
  });

/** Takes the reminder away and keeps it as a note. */
export const finishReminder = (me: string, { branch }: { branch: string }) =>
  asMember(me, async (tx) => {
    const now = await tx.selectFrom("shop_crm").select("remind_text").where("branch_id", "=", branch).where("remind_on", "is not", null).executeTakeFirst();
    if (!now) throw new NotAllowed();
    await tx.updateTable("shop_crm").set({ remind_on: null, remind_text: "" }).where("branch_id", "=", branch).execute();
    await tx.insertInto("shop_notes").values({ branch_id: branch, kind: "note", text: `✓ ${now.remind_text}`, user_id: me }).execute();
  });

/** Notes, changes of the services and the activity of one shop, the newest first. */
export const shopHistory = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const notes = await db.selectFrom("shop_notes").select(["id", "kind", "text", "at"]).where("branch_id", "=", branch).execute();
    const services = await db.selectFrom("service_history").select(["id", "at", "services", "listed"]).where("branch_id", "=", branch).execute();
    const log = await db.selectFrom("audit_log as l").leftJoin("users as u", "u.id", "l.user_id").select(["l.id", "l.at", "l.action", "l.details", "u.name as who"])
      .where("l.branch_id", "=", branch).orderBy("l.at", "desc").limit(300).execute();
    const published = new Set(services.map((s) => s.at.getTime())); // the same change is in both lists
    return [
      ...notes.map((n) => ({ what: "note" as const, ...n })), ...services.map((s) => ({ what: "services" as const, ...s })),
      ...log.filter((l) => l.action !== "shop_services" || !published.has(l.at.getTime())).map((l) => ({ what: "log" as const, ...l })),
    ].sort((a, b) => b.at.getTime() - a.at.getTime());
  });

// ---------- Services ----------
async function servicesNow(tx: Tx, branch: string) {
  const shop = await tx.selectFrom("branches").select("listed").where("id", "=", branch).executeTakeFirst();
  if (!shop) throw new NotAllowed();
  const own = await tx.selectFrom("branch_services").select("service").where("branch_id", "=", branch).execute();
  const request = await tx.selectFrom("service_requests").select(["services", "listed", "at", "package"]).where("branch_id", "=", branch).executeTakeFirst();
  const dish = await tx.selectFrom("dishes").select("id").where("branch_id", "=", branch).where("draft", "=", false).where("available", "=", true).limit(1).executeTakeFirst();
  const services = SERVICES.filter((k) => own.some((x) => x.service === k)), lines = (await readPlans(tx, branch))[0]?.lines ?? [];
  return { services, listed: shop.listed, request: request ?? null, hasMenu: Boolean(dish), /** Also what the shop pays, for those who may see it. */ state: `${servicesState(services, shop.listed, request?.at)}|${packageOf(lines)}|${monthly(lines)}` };
}

export const readServices = (me: string, branch: string) =>
  asMember(me, async (db) => ({
    ...(await servicesNow(db, branch)),
    history: await db.selectFrom("service_history").selectAll().where("branch_id", "=", branch).orderBy("at", "desc").limit(20).execute(),
  }));
export type ServicesNow = Awaited<ReturnType<typeof readServices>>;

const inOrder = (list: readonly string[]): string[] => SERVICES.filter((s) => list.includes(s));

/** The shop asks. A second request replaces the first one. */
export const askServices = (me: string, r: z.output<typeof servicesRequest>) =>
  asMember(me, async (tx) => {
    const now = await servicesNow(tx, r.branch), lines = (await readPlans(tx, r.branch))[0]?.lines ?? [];
    // Only the owner sees packages, so only the owner can ask for one.
    const pack = lines.length && r.package !== undefined ? r.package : null, values = { services: inOrder(r.services), listed: r.listed, package: pack, user_id: me, at: new Date() };
    if (servicesState(values.services, r.listed, null) === servicesState(now.services, now.listed, null) && (pack === null || pack === packageOf(lines))) throw new Refused("setup.same");
    await tx.insertInto("service_requests").values({ branch_id: r.branch, ...values }).onConflict((c) => c.column("branch_id").doUpdateSet(values)).execute();
    await logForShop(tx, me, r.branch, "services_asked", "");
  });

/** Admin publishes after talking to the owner. Refused when somebody changed something meanwhile, or when the menu is still empty. */
export const publishServices = (me: string, p: z.output<typeof servicesPublished>) =>
  asMember(me, async (tx) => {
    await tx.selectFrom("branches").select("id").where("id", "=", p.branch).forUpdate().execute(); // one after the other
    const now = await servicesNow(tx, p.branch), services = inOrder(p.services);
    if (now.state !== p.state) throw new Refused("setup.stale");
    if (!now.hasMenu && services.some((s) => s !== "reservations")) throw new Refused("setup.menuFirst");
    const { rows } = await sql<{ ok: boolean }>`select private.set_shop_status(id, status, ${p.listed}) as ok from branches where id = ${p.branch}`.execute(tx);
    if (!rows[0]?.ok) throw new NotAllowed();
    const [plan] = await readPlans(tx, p.branch), prices = await readPrices(tx), pack = services.every((s) => s === "reservations") ? "" : p.package ?? packageOf(plan.lines);
    if (plan.status === "suspended") throw new Refused("sub.suspended"); // it would begin to pay again
    if (pack && !prices.packages.some((x) => x.id === pack)) throw new NotAllowed();
    const next = publishPlan(plan.lines, prices, todayHere(), services, pack);
    await saveLines(tx, p.branch, plan.lines, next);
    if (monthly(next) !== monthly(plan.lines) || openLines(next).length !== openLines(plan.lines).length) await logPlan(tx, me, p.branch, plan.lines, next);
    // Kept services stay as they are, because they may be paused.
    await tx.deleteFrom("branch_services").where("branch_id", "=", p.branch).where("service", "not in", services).execute();
    await tx.insertInto("branch_services").values(services.map((service) => ({ branch_id: p.branch, service }))).onConflict((c) => c.doNothing()).execute();
    await tx.insertInto("service_history").values({ branch_id: p.branch, services_before: now.services, listed_before: now.listed, services, listed: p.listed }).execute();
    await tx.deleteFrom("service_requests").where("branch_id", "=", p.branch).execute();
    await logForShop(tx, me, p.branch, "shop_services", "");
  });

export const closeRequest = (me: string, { branch }: { branch: string }) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("service_requests").where("branch_id", "=", branch).executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
    await logForShop(tx, me, branch, "request_closed", "");
  });

/** Writes down that Admin opened a shop with the eyes of the shop. Once in 30 minutes, not for every page. */
export const logVisit = (me: string, branch: string) =>
  asMember(me, async (tx) => {
    const lately = await tx.selectFrom("audit_log").select("id").where("branch_id", "=", branch).where("user_id", "=", me).where("action", "=", "opened_as_shop")
      .where("at", ">", sql<Date>`now() - interval '30 minutes'`).limit(1).executeTakeFirst();
    if (!lately) await logForShop(tx, me, branch, "opened_as_shop", "");
  });

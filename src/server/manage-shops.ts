import "server-only";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { sql } from "kysely";
import { headers } from "next/headers";
import type { z } from "zod";
import { foodsOf } from "@/core/find";
import { slugFor } from "@/core/menu";
import type { closedDay, newShop, openingHours, shopDetails, shopKinds, shopStatus } from "@/core/shop";
import { asMember, asSystem } from "@/db";
import { insertUser, NotAllowed, Refused, writeLog } from "./accounts";
import { firstPlan, planForStatus, readBillingSettings, readPrices } from "./billing";
import { checkTexts } from "./guard";
import { logForShop } from "./menu";

/** Colours of the logo and the cover of a new shop, as in the prototype. */
const COLORS = [["#1f6673", "#a8d5d3"], ["#7c1f1f", "#e8b48a"], ["#35603d", "#c5d6a4"], ["#6a4c8c", "#d6c6ea"]];

/* PostgreSQL checks every change: details and hours need the owner or manager, everything else needs Admin. */

/** Address of a shop for guests. It is printed in QR codes. Online, WEB_URL must be set. */
export const guestLink = async (slug: string) => `${await website()}/shop/${slug}`;
/** Where the pages of guests are. */
export async function website() {
  const host = (await headers()).get("host") ?? "";
  return process.env.WEB_URL?.replace(/\/$/, "") || `http://${host.replace(/^(business|admin)\./, "")}`;
}

// ---------- By the owner or manager ----------
export async function saveDetails(me: string, d: z.output<typeof shopDetails>) {
  await checkTexts(me, d.branch, "name", [], [d.name]);
  await checkTexts(me, d.branch, "desc", [d.description_bs, d.description_en]);
  await writeDetails(me, d);
}
const writeDetails = (me: string, { branch, ...values }: z.output<typeof shopDetails>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("branches").set(values).where("id", "=", branch).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    await logForShop(tx, me, branch, "shop_details", "");
  });

/** What the form "Categories of the shop" offers and what is ticked. `onMenu` is the number of available dishes of each food group. */
export const readKinds = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const shop = await db.selectFrom("branches").select(["halal", "prep_minutes"]).where("id", "=", branch).executeTakeFirstOrThrow();
    const types = await db.selectFrom("business_types").select(["id", "name_bs", "name_en", "foods", "active"]).orderBy("position").execute();
    const foods = await db.selectFrom("food_types").select(["id", "name_bs", "name_en", "hint_bs", "hint_en", "arts", "active"]).orderBy("position").execute();
    const cuisines = await db.selectFrom("cuisine_types").select(["id", "name_bs", "name_en", "active"]).orderBy("position").execute();
    const own = {
      types: (await db.selectFrom("branch_types").select("type_id as id").where("branch_id", "=", branch).execute()).map((x) => x.id),
      foods: (await db.selectFrom("branch_foods").select("food_id as id").where("branch_id", "=", branch).execute()).map((x) => x.id),
      cuisines: (await db.selectFrom("branch_cuisines").select("cuisine_id as id").where("branch_id", "=", branch).execute()).map((x) => x.id),
    };
    const dishes = await db.selectFrom("dishes").select(["art", "food_id", "food_auto"]).where("branch_id", "=", branch).where("draft", "=", false).where("available", "=", true).execute();
    const onMenu = dishes.flatMap((d) => foodsOf(d, foods)).reduce<Record<string, number>>((n, f) => ({ ...n, [f]: (n[f] ?? 0) + 1 }), {});
    // An entry that Admin hid is offered only to a shop that already has it.
    const offered = <T extends { id: string; active: boolean }>(list: T[], chosen: string[]) => list.filter((x) => x.active || chosen.includes(x.id));
    return { ...shop, own, onMenu, types: offered(types, own.types), foods: offered(foods, [...own.foods, ...Object.keys(onMenu)]), cuisines: offered(cuisines, own.cuisines) };
  });
export type Kinds = Awaited<ReturnType<typeof readKinds>>;

export const saveKinds = (me: string, k: z.output<typeof shopKinds>) =>
  asMember(me, async (tx) => {
    const done = await tx.updateTable("branches").set({ halal: k.halal }).where("id", "=", k.branch).executeTakeFirst();
    if (!done.numUpdatedRows) throw new NotAllowed();
    const known = async (table: "business_types" | "food_types" | "cuisine_types", ids: string[]) => {
      const found = ids.length ? await tx.selectFrom(table).select("id").where("id", "in", ids).execute() : [];
      if (found.length !== new Set(ids).size) throw new Refused("kinds.stale"); // deleted by Admin meanwhile
      return found.map((x) => x.id);
    };
    const types = await known("business_types", k.types), foods = await known("food_types", k.foods), cuisines = await known("cuisine_types", k.cuisines);
    for (const table of ["branch_types", "branch_foods", "branch_cuisines"] as const) await tx.deleteFrom(table).where("branch_id", "=", k.branch).execute();
    await tx.insertInto("branch_types").values(types.map((type_id) => ({ branch_id: k.branch, type_id }))).execute();
    if (foods.length) await tx.insertInto("branch_foods").values(foods.map((food_id) => ({ branch_id: k.branch, food_id }))).execute();
    if (cuisines.length) await tx.insertInto("branch_cuisines").values(cuisines.map((cuisine_id) => ({ branch_id: k.branch, cuisine_id }))).execute();
    await logForShop(tx, me, k.branch, "shop_kinds", "");
  });

export const saveHours = (me: string, { branch, hours }: z.output<typeof openingHours>) =>
  asMember(me, async (tx) => {
    const { rows } = await sql<{ ok: boolean }>`select private.manages_branch(${branch}) as ok`.execute(tx);
    if (!rows[0]?.ok) throw new NotAllowed();
    await tx.deleteFrom("opening_hours").where("branch_id", "=", branch).execute();
    if (hours.length) await tx.insertInto("opening_hours").values(hours.map((h) => ({ ...h, branch_id: branch }))).execute();
    await logForShop(tx, me, branch, "shop_hours", "");
  });

export const addClosedDay = (me: string, d: z.output<typeof closedDay>) =>
  asMember(me, (tx) => tx.insertInto("closed_days").values({ branch_id: d.branch, day: d.day, label: d.label }).execute());

export const removeClosedDay = (me: string, d: { branch: string; day: string }) =>
  asMember(me, async (tx) => {
    const done = await tx.deleteFrom("closed_days").where("branch_id", "=", d.branch).where("day", "=", d.day).executeTakeFirst();
    if (!done.numDeletedRows) throw new NotAllowed();
  });

// ---------- By Admin ----------
export const newShopChoices = (me: string) =>
  asMember(me, async (db) => ({
    cities: await db.selectFrom("cities").select(["id", "name"]).where("active", "=", true).orderBy("position").execute(),
    types: await db.selectFrom("business_types").select(["id", "name_bs", "name_en"]).where("active", "=", true).orderBy("position").execute(),
    packages: (await readPrices(db)).packages, months: (await readBillingSettings(db)).free_months,
    businesses: await db.selectFrom("businesses").select(["id", "name"]).orderBy("name").execute(),
  }));

/** Makes a shop, and for a new business also its first owner. Returns its web address. */
export async function createShop(me: string, s: z.output<typeof newShop>) {
  const hash = s.business ? "" : await hashPassword((s as { password: string }).password);
  return asMember(me, async (tx) => {
    let business = s.business;
    if ("company" in s) {
      business = randomUUID();
      const user = randomUUID();
      await tx.insertInto("businesses").values({ id: business, name: s.company }).execute();
      await asSystem(tx, () => insertUser(tx, { id: user, name: s.owner, username: s.username, hash }));
      await tx.insertInto("memberships").values({ user_id: user, business_id: business, branch_id: null, role: "owner" }).execute();
    }
    const id = randomUUID(), slug = slugFor(s.name, (await tx.selectFrom("branches").select("slug").execute()).map((b) => b.slug));
    const logo = s.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    const kinds = await tx.selectFrom("business_types").select(["id", "art", "foods"]).where("id", "in", s.types).orderBy("position").execute();
    const foods = kinds.flatMap((k) => k.foods), arts = (await tx.selectFrom("food_types").select(["id", "art"]).orderBy("position").execute()).filter((f) => foods.includes(f.id)).map((f) => f.art);
    const { approve_new } = await tx.selectFrom("platform_settings").select("approve_new").executeTakeFirstOrThrow();
    const [color, cover_color] = COLORS[slug.length % COLORS.length];
    await tx.insertInto("branches").values({
      color, cover_color, art: [...new Set([...kinds.map((k) => k.art), ...arts, "mixed"])].slice(0, 3),
      id, business_id: business!, city_id: s.city, slug, name: s.name, address: s.address, phone: s.phone,
      description_bs: s.description_bs, description_en: s.description_en, logo_text: logo, listed: s.listed, status: approve_new ? "pending" : "active",
    }).execute();
    await tx.insertInto("branch_types").values(s.types.map((type_id) => ({ branch_id: id, type_id }))).execute();
    await tx.insertInto("branch_services").values(s.services.map((service) => ({ branch_id: id, service }))).execute();
    await firstPlan(tx, id, s.services, s.services.every((x) => x === "reservations") ? "" : s.package, !approve_new);
    if (s.application) {
      const done = await tx.updateTable("applications").set({ status: "accepted", decided_at: new Date(), decided_by: me, branch_id: id })
        .where("id", "=", s.application).where("status", "=", "new").executeTakeFirst();
      if (!done.numUpdatedRows) throw new NotAllowed(); // decided meanwhile, so nothing is made twice
    }
    await writeLog(tx, me, business, "shop_created", { about: s.name }, id);
    return slug;
  });
}

export const setStatus = (me: string, s: z.output<typeof shopStatus>) =>
  asMember(me, async (tx) => {
    await planForStatus(tx, s.branch, s.status);
    const { rows } = await sql<{ ok: boolean }>`select private.set_shop_status(${s.branch}, ${s.status}, ${s.listed}) as ok`.execute(tx);
    if (!rows[0]?.ok) throw new NotAllowed();
    await logForShop(tx, me, s.branch, `shop_${s.status}`, "");
  });

/** Owners of the business that has this shop, and what is still missing before guests can use it. */
export const shopForAdmin = (me: string, branch: string) =>
  asMember(me, async (db) => {
    const owners = await db.selectFrom("branches as b").innerJoin("memberships as m", "m.business_id", "b.business_id").innerJoin("users as u", "u.id", "m.user_id")
      .select(["u.id", "u.name", "u.username", "u.disabled"]).where("b.id", "=", branch).where("m.role", "=", "owner").orderBy("u.name").execute();
    const has = async (table: "dishes" | "opening_hours") => Boolean(await db.selectFrom(table).select("branch_id").where("branch_id", "=", branch).limit(1).executeTakeFirst());
    return { owners, hasMenu: await has("dishes"), hasHours: await has("opening_hours") };
  });

import "server-only";
import { cache } from "react";
import { SERVICES } from "@/core/shop";
import { asMember } from "@/db";

/** Shops that this person may open. Admin gets all of them. */
export const listMyShops = (me: string) =>
  asMember(me, async (db) => {
    const shops = await db.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").innerJoin("businesses as o", "o.id", "b.business_id")
      .select(["b.id", "b.business_id", "b.slug", "b.name", "b.address", "b.logo_text", "b.color", "b.phone", "b.created_at", "b.status", "b.listed", "c.name as city", "o.name as business"])
      .orderBy("o.name").orderBy("b.name").execute();
    const services = shops.length ? await db.selectFrom("branch_services").select(["branch_id", "service"]).where("branch_id", "in", shops.map((s) => s.id)).execute() : [];
    return shops.map((s) => ({ ...s, services: SERVICES.filter((k) => services.some((x) => x.branch_id === s.id && x.service === k)) }));
  });

export const getMyShop = cache((me: string, slug: string) =>
  asMember(me, async (db) => {
    const shop = await db.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").innerJoin("businesses as o", "o.id", "b.business_id")
      .select(["o.name as business", "b.id", "b.business_id", "b.slug", "b.name", "b.address", "b.phone", "b.logo_text", "b.color", "b.cover_color", "b.created_at", "b.description_bs", "b.description_en", "b.instagram", "b.facebook", "b.status", "b.listed", "b.paused", "b.accepting", "b.prep_minutes", "b.city_id", "c.name as city"]).where("b.slug", "=", slug).executeTakeFirst();
    if (!shop) return null;
    const services = await db.selectFrom("branch_services").select("service").where("branch_id", "=", shop.id).execute();
    const types = await db.selectFrom("branch_types as x").innerJoin("business_types as t", "t.id", "x.type_id").select(["t.id", "t.name_bs", "t.name_en"]).where("x.branch_id", "=", shop.id).orderBy("t.position").execute();
    return { ...shop, types, services: SERVICES.filter((k) => services.some((s) => s.service === k)) };
  }));

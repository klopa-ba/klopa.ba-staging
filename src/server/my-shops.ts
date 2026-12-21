import "server-only";
import { asMember } from "@/db";

/** Shops that this person may open. Admin gets all of them. */
export const listMyShops = (me: string) =>
  asMember(me, (db) =>
    db.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id").innerJoin("businesses as o", "o.id", "b.business_id")
      .select(["b.id", "b.business_id", "b.slug", "b.name", "b.address", "b.logo_text", "b.color", "b.status", "b.listed", "c.name as city", "o.name as business"])
      .orderBy("o.name").orderBy("b.name").execute());

export const getMyShop = (me: string, slug: string) =>
  asMember(me, async (db) => {
    const shop = await db.selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id")
      .select(["b.id", "b.business_id", "b.slug", "b.name", "b.address", "b.phone", "b.description_bs", "b.description_en", "b.status", "b.listed", "c.name as city"]).where("b.slug", "=", slug).executeTakeFirst();
    if (!shop) return null;
    const services = await db.selectFrom("branch_services").select("service").where("branch_id", "=", shop.id).execute();
    return { ...shop, services: services.map((s) => s.service) };
  });

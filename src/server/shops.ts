import "server-only";
import { asVisitor } from "@/db";

export const SERVICES = ["menu", "reservations", "tables", "pickup", "delivery"] as const;
export type Service = (typeof SERVICES)[number];

/** Shops on the marketplace. Shops that open only by their link are left out. */
export const listShops = () =>
  asVisitor(async (db) => {
    const shops = await db
      .selectFrom("branches as b").innerJoin("cities as c", "c.id", "b.city_id")
      .select(["b.id", "b.slug", "b.name", "b.description_bs", "b.description_en", "b.address", "b.logo_text", "b.color", "c.name as city"])
      .where("b.listed", "=", true).orderBy("c.position").orderBy("b.name").execute();
    if (!shops.length) return [];
    const services = await db.selectFrom("branch_services").select(["branch_id", "service"])
      .where("branch_id", "in", shops.map((s) => s.id)).execute();
    return shops.map((s) => ({ ...s, services: SERVICES.filter((k) => services.some((x) => x.branch_id === s.id && x.service === k)) }));
  });

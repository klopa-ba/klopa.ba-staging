import "server-only";
import { sql } from "kysely";
import { freeFrom } from "@/core/delivery";
import { bestDeals, freshOffer, type Offers } from "@/core/marketing";
import { asMember, asSystem, systemDb } from "@/db";
import { delivers, readAreas } from "./delivery";
import type { Tx } from "./menu";

/* What a shop really offers online, and the free news about it for customers who have the shop among their favourites. */

export type ShopOffers = Omit<Offers, "deals"> & { deals: { id: string; name_bs: string; name_en: string; price: number; old_price: number }[] };
/** Free delivery, reduced dishes and shown codes of several shops, as guests can use them now. */
export async function readShopOffers(tx: Tx, branches: string[]): Promise<Map<string, ShopOffers>> {
  if (!branches.length) return new Map();
  const services = await tx.selectFrom("branch_services").select(["branch_id", "service"]).where("branch_id", "in", branches).execute(), areas = await readAreas(tx, branches);
  const dishes = await tx.selectFrom("dishes").select(["id", "branch_id", "name_bs", "name_en", "price", "old_price"]).where("branch_id", "in", branches).where("draft", "=", false).where("available", "=", true).where("weekdays", "is", null).where("old_price", "is not", null).orderBy("position").execute();
  const { rows: codes } = await sql<{ branch_id: string; n: string }>`select c.branch_id, count(*) as n from promo_codes c where c.branch_id in (${sql.join(branches)}) and c.active and c.shown and c.place <> 'venue'
    and (c.until is null or c.until >= (now() at time zone 'Europe/Sarajevo')::date) and (c.uses_limit is null or private.code_uses(c.branch_id, c.code) < c.uses_limit) and private.has_function(c.branch_id, 'promotions') group by c.branch_id`.execute(tx);
  return new Map(branches.map((id) => {
    const area = areas.get(id)!, own = services.filter((s) => s.branch_id === id).map((s) => s.service), online = own.some((s) => s === "delivery" || s === "pickup");
    return [id, { free: delivers(own, area) ? freeFrom(area) : null, deals: online ? bestDeals(dishes.filter((d) => d.branch_id === id)) : [], codes: online ? Number(codes.find((c) => c.branch_id === id)?.n ?? 0) : 0 }];
  }));
}

/** Does the work and then tells the favourites when it brought a new free delivery or discount. Returns how many people got the news. */
export async function withAlert(me: string, branch: string, work: () => Promise<unknown>): Promise<number> {
  const offers = () => asMember(me, async (tx) => (await sql<{ ok: boolean }>`select private.manages_branch(${branch}) as ok`.execute(tx)).rows[0].ok ? asSystem(tx, async () => (await readShopOffers(tx, [branch])).get(branch)!) : null);
  const before = await offers();
  await work();
  const now = await offers();
  if (!before || !now) return 0;
  return asMember(me, (tx) => asSystem(tx, async () => {
    await sql`select pg_advisory_xact_lock(hashtextextended(${`alert:${branch}`}, 0))`.execute(tx); // two savings at the same time make one alert
    const s = await tx.selectFrom("ad_settings").select(["alerts_on", "alert_days", "alert_cut"]).executeTakeFirstOrThrow(), news = s.alerts_on ? freshOffer(before, now, s.alert_cut) : null;
    if (!news) return 0;
    const { rows: [may] } = await sql<{ ok: boolean }>`select exists (select 1 from branches b where b.id = ${branch} and b.status = 'active' and b.listed) and not exists (select 1 from ad_blocks where branch_id = ${branch})
      and not exists (select 1 from favourite_alerts where branch_id = ${branch} and at > now() - make_interval(days => ${s.alert_days}::integer)) as ok`.execute(tx);
    if (!may.ok) return 0;
    const { rows: people } = await sql<{ user_id: string }>`select f.user_id from favourites f join customers c on c.user_id = f.user_id join users u on u.id = c.user_id join branches b on b.id = f.branch_id
      where f.branch_id = ${branch} and c.offers and not u.disabled and not exists (select 1 from muted_shops x where x.user_id = c.user_id and x.branch_id = b.id)
        and not exists (select 1 from phone_blocks p where p.phone_key = c.phone_key and (p.branch_id is null or p.branch_id = b.id))
        and coalesce((select a.city_id from customer_addresses a where a.user_id = c.user_id order by a.chosen_at desc limit 1), b.city_id) = b.city_id`.execute(tx);
    if (!people.length) return 0; // nobody to tell, so the next offer can still be told
    const { id } = await tx.insertInto("favourite_alerts").values({ branch_id: branch, kind: news.kind, dishes: news.dishes }).returning("id").executeTakeFirstOrThrow();
    await tx.insertInto("favourite_alert_receivers").values(people.map((p) => ({ alert_id: id, user_id: p.user_id }))).execute();
    return people.length;
  }));
}

/** Alerts under the bell of a customer. An offer that is over is not shown any more. */
export const readMyAlerts = (me: string, from: Date) =>
  systemDb().transaction().execute(async (tx) => {
    const rows = await tx.selectFrom("favourite_alert_receivers as r").innerJoin("favourite_alerts as a", "a.id", "r.alert_id").innerJoin("branches as b", "b.id", "a.branch_id")
      .select(["a.id", "a.at", "a.kind", "a.dishes", "a.branch_id", "b.slug", "b.name", "b.color", "b.logo_text"]).where("r.user_id", "=", me).where("a.at", ">", from).where("b.status", "=", "active")
      .where((e) => e.not(e.exists(e.selectFrom("muted_shops as x").select("x.user_id").whereRef("x.branch_id", "=", "a.branch_id").where("x.user_id", "=", me)))).orderBy("a.at", "desc").limit(50).execute();
    const offers = await readShopOffers(tx, [...new Set(rows.map((r) => r.branch_id))]);
    return rows.map((r) => {
      const o = offers.get(r.branch_id)!, dish = r.kind === "sale" ? o.deals.find((d) => r.dishes.includes(d.id)) ?? null : null;
      return { ...r, free: r.kind === "delivery" ? o.free : null, dish };
    }).filter((r) => r.free !== null || r.dish);
  });
/** How many people got each alert. Call it inside asMember, with alerts that this person may see. */
export async function toldBy(tx: Tx, ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  const rows = await asSystem(tx, () => tx.selectFrom("favourite_alert_receivers").select(["alert_id", (e) => e.fn.countAll<string>().as("n")]).where("alert_id", "in", ids).groupBy("alert_id").execute());
  return new Map(rows.map((r) => [r.alert_id, Number(r.n)]));
}

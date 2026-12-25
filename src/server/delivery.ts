import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { MOST_ADDRESSES, openZones, tooFar, usualZone, ZONES, type Address, type AddressKind, type Area, type Rings, type ZoneNo } from "@/core/delivery";
import type { address, zoneMap, zonePrices, zoneSwitch } from "@/core/delivery-input";
import { asMember, systemDb } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import { withAlert } from "./alerts";
import { logForShop, type Tx } from "./menu";

/* Zones of a shop and the saved addresses of a customer. */

// ---------- Zones ----------
export type Areas = Map<string, Area & { version: number; /** Zones with prices that the shop saved. The others have the usual ones. */ priced: ZoneNo[] }>;
/** The zones of several shops. Shops that never published a map have none. */
export async function readAreas(tx: Tx, branches: string[]): Promise<Areas> {
  if (!branches.length) return new Map();
  const { radius_km: radius } = await tx.selectFrom("platform_settings").select("radius_km").executeTakeFirstOrThrow();
  const maps = await tx.selectFrom("delivery_maps").select(["branch_id", "lat", "lng", "rings", "version"]).where("branch_id", "in", branches).execute();
  const prices = await tx.selectFrom("delivery_zones").select(["branch_id", "number", "fee", "min_order", "minutes", "free_from", "enabled"]).where("branch_id", "in", branches).execute();
  return new Map(branches.map((id) => {
    const map = maps.find((m) => m.branch_id === id), zones = ZONES.map((n) => { const p = prices.find((x) => x.branch_id === id && x.number === n); return p ? { n, fee: p.fee, min: p.min_order, minutes: p.minutes, free: p.free_from, on: p.enabled } : usualZone(n); });
    return [id, { shop: map ? [map.lat, map.lng] : null, rings: (map?.rings ?? {}) as Rings, zones, radius, version: map?.version ?? 0, priced: ZONES.filter((n) => prices.some((x) => x.branch_id === id && x.number === n)) }];
  }));
}
export const readArea = async (tx: Tx, branch: string) => (await readAreas(tx, [branch])).get(branch)!;
export const getArea = (me: string, branch: string) => asMember(me, (tx) => readArea(tx, branch));

/** The place of the shop and all borders at once. Nothing is saved when somebody else published in the meantime. */
export const publishMap = (me: string, d: z.output<typeof zoneMap>) => withAlert(me, d.branch, () => writeMap(me, d));
const writeMap = (me: string, d: z.output<typeof zoneMap>) =>
  asMember(me, async (tx) => {
    const { radius_km } = await tx.selectFrom("platform_settings").select("radius_km").executeTakeFirstOrThrow();
    if (tooFar(d.shop, d.rings, radius_km)) throw new Refused("zone.tooFarAway");
    const values = { lat: d.shop[0], lng: d.shop[1], rings: JSON.stringify(d.rings), published_at: new Date() };
    if (d.version) {
      const now = await tx.selectFrom("delivery_maps").select("version").where("branch_id", "=", d.branch).executeTakeFirst();
      if (now?.version !== d.version) throw new Refused("geo.changed");
      const done = await tx.updateTable("delivery_maps").set({ ...values, version: d.version + 1 }).where("branch_id", "=", d.branch).where("version", "=", d.version).executeTakeFirst();
      if (!done.numUpdatedRows) throw new NotAllowed();
    } else {
      const done = await tx.insertInto("delivery_maps").values({ branch_id: d.branch, ...values }).onConflict((c) => c.column("branch_id").doNothing()).executeTakeFirst();
      if (!done.numInsertedOrUpdatedRows) throw new Refused("geo.changed");
    }
    await logForShop(tx, me, d.branch, "zones_published", "");
  });

export const saveZonePrices = (me: string, d: z.output<typeof zonePrices>) => withAlert(me, d.branch, () => writeZonePrices(me, d));
const writeZonePrices = (me: string, d: z.output<typeof zonePrices>) =>
  asMember(me, async (tx) => {
    for (const x of d.zones) {
      const values = { fee: x.fee, min_order: x.min, minutes: x.minutes, free_from: x.free };
      await tx.insertInto("delivery_zones").values({ branch_id: d.branch, number: x.n, ...values }).onConflict((c) => c.columns(["branch_id", "number"]).doUpdateSet(values)).execute();
    }
    await logForShop(tx, me, d.branch, "zone_prices", "");
  });

/** Switches one zone on or off. Its border and all prices stay as they are. */
export const switchZone = (me: string, d: z.output<typeof zoneSwitch>) => withAlert(me, d.branch, () => writeSwitch(me, d));
const writeSwitch = (me: string, d: z.output<typeof zoneSwitch>) =>
  asMember(me, async (tx) => {
    const p = usualZone(d.n); // only for a zone that has no saved prices yet
    await tx.insertInto("delivery_zones").values({ branch_id: d.branch, number: d.n, fee: p.fee, min_order: p.min, minutes: p.minutes, free_from: p.free, enabled: d.on }).onConflict((c) => c.columns(["branch_id", "number"]).doUpdateSet({ enabled: d.on })).execute();
    await logForShop(tx, me, d.branch, d.on ? "zone_on" : "zone_off", String(d.n));
  });

/** Does the shop deliver somewhere? The service alone is not enough: at least one zone must be switched on and on the map. */
export const delivers = (services: string[], area: Area) => services.includes("delivery") && openZones(area).length > 0;

// ---------- Addresses. Customers have no rights in the database, so every question here also asks for "user_id = me" ----------
/** The address in use comes first. */
export const readAddresses = async (tx: Tx, me: string): Promise<Address[]> =>
  (await tx.selectFrom("customer_addresses as a").innerJoin("cities as c", "c.id", "a.city_id").select(["a.id", "a.kind", "a.label", "a.city_id", "c.name as town", "a.address", "a.note", "a.lat", "a.lng"]).where("a.user_id", "=", me).orderBy("a.chosen_at", "desc").orderBy("a.id").execute())
    .map((a) => ({ id: a.id, kind: a.kind as AddressKind, label: a.label, city: a.city_id, town: a.town, address: a.address, note: a.note, at: [a.lat, a.lng] }));
const work = <T>(run: (tx: Tx) => Promise<T>) => systemDb().transaction().execute(run);
export const myAddresses = (me: string | undefined) => (me ? work((tx) => readAddresses(tx, me)) : Promise.resolve([]));

export const openTowns = () => systemDb().selectFrom("cities").select(["id", "name"]).where("active", "=", true).orderBy("position").execute();

/** A new or changed address. It becomes the one in use. */
export const saveAddress = (me: string, a: z.output<typeof address>) =>
  work(async (tx) => {
    await sql`select pg_advisory_xact_lock(hashtextextended(${`addresses:${me}`}, 0))`.execute(tx);
    const values = { kind: a.kind, label: a.label, city_id: a.city, address: a.address, note: a.note, lat: a.pin[0], lng: a.pin[1], chosen_at: new Date() };
    const old = a.id ? await tx.selectFrom("customer_addresses").select("city_id").where("id", "=", a.id).where("user_id", "=", me).executeTakeFirst() : undefined;
    if (a.id && !old) throw new Refused("addr.gone");
    // A town that Admin switched off stays only where it already was.
    if (a.city !== old?.city_id && !(await tx.selectFrom("cities").select("id").where("id", "=", a.city).where("active", "=", true).executeTakeFirst())) throw new Refused("error.choose");
    if (a.id) return void (await tx.updateTable("customer_addresses").set(values).where("id", "=", a.id).where("user_id", "=", me).execute());
    const { n } = await tx.selectFrom("customer_addresses").select((e) => e.fn.countAll<string>().as("n")).where("user_id", "=", me).executeTakeFirstOrThrow();
    if (Number(n) >= MOST_ADDRESSES) throw new Refused("addr.tooMany");
    await tx.insertInto("customer_addresses").values({ user_id: me, ...values }).execute();
  });
export const chooseAddress = async (me: string, a: { id: string }) => {
  const done = await systemDb().updateTable("customer_addresses").set({ chosen_at: new Date() }).where("id", "=", a.id).where("user_id", "=", me).executeTakeFirst();
  if (!done.numUpdatedRows) throw new Refused("addr.gone");
};
export const deleteAddress = async (me: string, a: { id: string }) => void (await systemDb().deleteFrom("customer_addresses").where("id", "=", a.id).where("user_id", "=", me).execute());

import { MIN } from "./hours";

/* Delivery zones on the map. The browser shows with these rules where a shop delivers, and the server uses the same ones before it saves. */

/** Latitude and longitude. */
export type Point = [number, number];
export const ZONES = [1, 2, 3] as const;
export type ZoneNo = (typeof ZONES)[number];
export const isZone = (n: unknown): n is ZoneNo => ZONES.includes(n as ZoneNo);
/** Prices of a zone, in feninga. `free`: delivery costs nothing from this amount. */
export type ZonePrice = { n: ZoneNo; fee: number; min: number; minutes: number; free: number | null };
/** `on`: the shop has switched the zone on. */
export type Zone = ZonePrice & { on: boolean };
export type Rings = Partial<Record<ZoneNo, Point[]>>;
/** Everything about the delivery of a shop. `radius` is the greatest distance that Klopa allows, in km. */
export type Area = { shop: Point | null; rings: Rings; zones: Zone[]; radius: number };

export const ZONE_COLORS: Record<ZoneNo, string> = { 1: "#7b5f8c", 2: "#3a786f", 3: "#a0643a" };
/** Where the map opens before a shop has marked its own place. */
const CENTERS: Record<string, Point> = { sarajevo: [43.849, 18.356], tuzla: [44.538, 18.667], zenica: [44.202, 17.904], banjaluka: [44.779, 17.206], mostar: [43.343, 17.808] };
export const centerOf = (city: string | undefined, shop?: Point | null): { at: Point; zoom: number } => {
  const at = shop ?? CENTERS[city ?? ""];
  return at ? { at, zoom: 13 } : { at: [44.15, 17.78], zoom: 8 };
};
/** Prices until the shop writes its own. */
export const usualZone = (n: ZoneNo): Zone => ({ n, fee: 100 + n * 100, min: 1000, minutes: 5 + n * 5, free: null, on: true });

/** In a straight line, in km. */
export function distance(a: Point, b: Point): number {
  const rad = Math.PI / 180, h = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
const cross = (a: Point, b: Point, c: Point) => (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
const onEdge = (a: Point, b: Point, p: Point) => Math.abs(cross(a, b, p)) < 1e-12 && [0, 1].every((i) => p[i] >= Math.min(a[i], b[i]) - 1e-10 && p[i] <= Math.max(a[i], b[i]) + 1e-10);
/** Is the point inside the border? A point on the border counts as inside. */
export function contains(ring: Point[], p: Point): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (onEdge(a, b, p)) return true;
    if (a[0] > p[0] !== b[0] > p[0] && p[1] < a[1] + ((b[1] - a[1]) * (p[0] - a[0])) / (b[0] - a[0])) inside = !inside;
  }
  return inside;
}
export const MOST_POINTS = 100;
/** A border needs at least three different points, and its lines may not cross. */
export function isBorder(ring: Point[]): boolean {
  if (ring.length < 3 || ring.length > MOST_POINTS || new Set(ring.map((p) => p.join(","))).size !== ring.length) return false;
  if (Math.abs(ring.reduce((area, a, i) => area + cross(ring[0], a, ring[(i + 1) % ring.length]), 0)) < 1e-10) return false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    for (let j = i + 2; j < ring.length; j++) {
      if (!i && j === ring.length - 1) continue; // these two lines meet in the first point
      const c = ring[j], d = ring[(j + 1) % ring.length];
      if (onEdge(a, b, c) || onEdge(a, b, d) || onEdge(c, d, a) || onEdge(c, d, b) || (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0)) return false;
    }
  }
  return true;
}
/** A shop may not deliver farther than Klopa allows. */
export const tooFar = (shop: Point, rings: Rings, radius: number) => Object.values(rings).flat().some((p) => distance(shop, p) > radius);

/** The zones that guests can use: switched on and with a border on the published map. A price alone does not make a zone. */
export const openZones = (a: Area): Zone[] => (a.shop ? a.zones.filter((z) => z.on && a.rings[z.n]?.length) : []);
/** Only the borders of these zones, for a map that customers look at. */
export const openRings = (a: Area): Rings => Object.fromEntries(openZones(a).map((z) => [z.n, a.rings[z.n]!]));
/** The zone of a place. Where borders overlap, the lower number wins, also when that zone is off: then the shop does not deliver there, and the larger zone around it does not take over. */
export function zoneAt(a: Area, p: Point | null | undefined): Zone | null {
  if (!p || !a.shop || distance(a.shop, p) > a.radius) return null;
  const zone = [...a.zones].sort((x, y) => x.n - y.n).find((z) => a.rings[z.n]?.length && contains(a.rings[z.n]!, p));
  return zone?.on ? zone : null;
}
export const feeOf = (z: Zone, food: number) => (z.free !== null && food >= z.free ? 0 : z.fee);
const least = (list: number[]) => (list.length ? Math.min(...list) : null);
export const lowestFee = (a: Area) => least(openZones(a).map((z) => z.fee));
export const lowestMin = (a: Area) => least(openZones(a).map((z) => z.min));
export const freeFrom = (a: Area) => least(openZones(a).flatMap((z) => z.free ?? []));

export type Drive = { km: number; minutes: number };
/** Only an estimate: roads are about a third longer than a straight line, at 25 km/h in the town. */
export function driveTo(shop: Point | null, p: Point | null): Drive | null {
  if (!shop || !p) return null;
  const km = Math.max(0.1, distance(shop, p) * 1.35);
  return { km: Math.round(km * 10) / 10, minutes: Math.max(3, Math.round((km / 25) * 60 + 2)) };
}
/** "2,4" */
export const kmText = (km: number) => km.toFixed(1).replace(".", ",");
export const directions = (p: Point) => `https://www.google.com/maps/dir/?api=1&destination=${p[0]},${p[1]}`;
/** When a delivery should be at the door. */
export const atDoor = (o: { dueAt: number | null; zoneMinutes: number }) => (o.dueAt === null ? null : o.dueAt + o.zoneMinutes * MIN);

// ---------- Addresses of a customer ----------
export const ADDRESS_KINDS = ["home", "work", "other"] as const;
export type AddressKind = (typeof ADDRESS_KINDS)[number];
export type Address = { id: string; kind: AddressKind; label: string; city: string; town: string; address: string; note: string; at: Point };
export const MOST_ADDRESSES = 10;
/** The list begins with the address that was chosen last. */
export const currentIn = <A extends { city: string }>(list: A[], city: string): A | null => list.find((a) => a.city === city) ?? null;

// ---------- Delivery in a list of shops ----------
/** What a delivery from a shop would cost. Without an address: the best that the shop offers. `out`: the shop does not deliver to this address. */
export type Ride = { zone: ZoneNo | null; out: boolean; fee: number; min: number; minutes: number; free: number | null };
export function rideFrom(a: Area, prep: number, at: Point | null | undefined): Ride | null {
  const open = openZones(a), zone = zoneAt(a, at);
  if (!open.length) return null;
  if (zone) return { zone: zone.n, out: false, fee: zone.fee, min: zone.min, minutes: prep + zone.minutes, free: zone.free };
  return { zone: null, out: Boolean(at), fee: lowestFee(a)!, min: lowestMin(a)!, minutes: prep + least(open.map((z) => z.minutes))!, free: freeFrom(a) };
}

import { z } from "zod";
import { parseMoney } from "./menu";
import { ADDRESS_KINDS, isBorder, MOST_POINTS, ZONES, type Point, type Rings, type ZoneNo, type ZonePrice } from "./delivery";

/* What the server accepts for zones and addresses. Kept apart from delivery.ts, so the pages of guests stay small. */

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
/** Somewhere in or near Bosnia and Herzegovina. */
const point = z.tuple([z.number().min(42).max(46), z.number().min(15).max(20)]);
const json = (max: number) => z.string().max(max).transform((x, ctx): unknown => { try { return JSON.parse(x); } catch { ctx.addIssue({ code: "custom", message: "json" }); return z.NEVER; } });
/** A pin, written by the map as "[44.5,18.6]". */
export const pin = json(80).pipe(point).transform((p): Point => [p[0], p[1]]);
const border = z.array(point).min(3).max(MOST_POINTS).refine((r) => isBorder(r));
export const zoneMap = z.object({
  branch: z.uuid(), /** The version that the editor began with. 0: there was no map. */ version: z.string().regex(/^\d{1,9}$/).transform(Number),
  shop: pin, rings: json(30_000).pipe(z.strictObject({ 1: border.optional(), 2: border.optional(), 3: border.optional() })).transform((r) => r as Rings),
});
const minutes = z.string().trim().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().max(120));
/** An empty "free from" means never. */
export const zonePrices = z.object({ branch: z.uuid() }).catchall(z.string().max(12)).transform((d, ctx) => {
  const zones = ZONES.map((n): ZonePrice | null => {
    const of = (name: string) => String(d[name + n] ?? "").trim(), fee = parseMoney(of("fee"), 3), min = parseMoney(of("min"), 4), time = minutes.safeParse(of("mins")), free = of("free") ? parseMoney(of("free"), 4) : null;
    return fee === null || min === null || !time.success || (of("free") !== "" && !free) ? null : { n, fee, min, minutes: time.data, free };
  });
  if (zones.some((x) => x === null)) { ctx.addIssue({ code: "custom", path: ["zones"], message: "zones" }); return z.NEVER; }
  return { branch: d.branch as string, zones: zones as ZonePrice[] };
});

export const zoneSwitch = z.object({ branch: z.uuid(), n: z.enum(["1", "2", "3"]).transform((x) => Number(x) as ZoneNo), on: z.enum(["true", "false"]).transform((x) => x === "true") });

export const address = z.object({
  id: z.union([z.uuid(), z.literal("")]).default(""), kind: z.enum(ADDRESS_KINDS), label: text(0, 24).default(""), city: text(1, 40), address: text(4, 100), note: text(0, 160).default(""), pin,
}).transform((a) => ({ ...a, label: a.kind === "other" ? a.label : "" }));
export const addressRef = z.object({ id: z.uuid() });

const one = z.object({ branch: z.uuid(), id: z.uuid() });
export const driverName = one.extend({ driver: text(2, 60) });
export const failedDelivery = one.extend({ failed: text(3, 200) });

import { z } from "zod";
import { SERVICES, shopDetails } from "./shop";

/* Input of the Admin pages, and of the request for services. */

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const digits = (n: number) => z.string().transform((x) => x.replace(/[\s-]/g, "")).pipe(z.string().regex(new RegExp(`^(\\d{${n}})?$`)));
const color = z.string().toLowerCase().regex(/^#[0-9a-f]{6}$/);
const branch = z.uuid(), key = z.string().regex(/^[a-z0-9_-]{1,40}$/), onOff = z.string().optional().transform(Boolean);

export const companyData = shopDetails.extend({
  city: key, types: z.array(key).min(1).max(5), logo: text(1, 2).transform((x) => x.toUpperCase()), color, cover_color: color,
  person: text(0, 60), email: z.union([z.literal(""), z.email().max(120)]), firm: text(0, 80), bill_address: text(0, 100), jib: digits(13), vat_no: digits(12),
});

const services = z.array(z.enum(SERVICES)).min(1);
/** `package` is empty for single services. It is missing when somebody asks who does not see prices. */
export const servicesRequest = z.object({ branch, services, listed: onOff, package: z.string().regex(/^[a-z]{0,20}$/).optional() });
/** `state` is what Admin saw. It must still be the same when the services are published. */
export const servicesPublished = servicesRequest.extend({ agreed: z.literal("on"), state: z.string().max(200) });
export const servicesState = (services: readonly string[], listed: boolean, asked: Date | null | undefined) => `${SERVICES.filter((s) => services.includes(s)).join("+")}|${listed}|${asked ? asked.getTime() : ""}`;

/** Services always in the same order. */
export const inOrder = (list: readonly string[]): string[] => SERVICES.filter((s) => list.includes(s));
/** What guests can use, where they find the shop, and the package: empty for single services, null when it is not known or not for this person. */
export type Published = { services: string[]; listed: boolean; pack: string | null };
export const samePublished = (a: Published, b: Published) => servicesState(a.services, a.listed, null) === servicesState(b.services, b.listed, null) && (a.pack === null || b.pack === null || a.pack === b.pack);
/** Why Klopa refuses something. At least three letters, so the other side can understand it. */
export const refusalReason = text(3, 300);
/** `id` is the request that Admin saw. A newer one is not refused by mistake. */
export const requestRefusal = z.object({ branch, id: z.uuid(), reason_text: refusalReason });
export const applicationRefusal = z.object({ id: z.uuid(), reason_text: refusalReason });

export const NOTE_KINDS = ["call", "email", "visit", "note"] as const;
export const note = z.object({ branch, kind: z.enum(NOTE_KINDS), text: text(3, 400) });
export const reminder = z.object({ branch, day: z.iso.date(), text: text(3, 160) });

export const FILTERS = ["open", "distance", "price", "free", "promo", "delivery", "prep", "rating", "cuisine", "halal", "vegetarian", "vegan", "gluten_free"] as const;
/** The text of a filter, the same as on the home page. */
export const FILTER_TEXT = { open: "home.open", distance: "filter.dist", free: "free.title", delivery: "filter.time", price: "home.price", promo: "home.promo", prep: "home.prep", rating: "filter.rating", cuisine: "cat.cuisines", halal: "home.halal", vegetarian: "label.vegetarian", vegan: "label.vegan", gluten_free: "label.gluten_free" } as const;
const whole = (min: number, max: number) => z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().min(min).max(max));
export const platformRules = z.object({ radius_km: whole(1, 50), late_minutes: whole(5, 120), no_show_limit: whole(1, 20) });
const on = z.enum(["true", "false"]).transform((x) => x === "true");
export const platformSwitch = z.object({ name: z.enum(["approve_new", "english", "suggestions"]), on });
export const filterSwitch = z.object({ id: z.enum(FILTERS), on });

export const LIST_KINDS = ["cities", "types", "foods", "cuisines"] as const;
export type ListKind = (typeof LIST_KINDS)[number];
export const listEntry = z.object({ kind: z.enum(LIST_KINDS), id: key });
export const listSwitch = listEntry.extend({ on });
export const listMove = z.object({ kind: z.enum(["types", "foods", "cuisines"]), id: key, step: z.enum(["-1", "1"]).transform(Number) });
const art = z.string().regex(/^[a-z]+(:[a-z]+)?$/);
export const listItem = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("cities"), id: key.optional(), name: text(2, 40) }),
  z.object({ kind: z.literal("types"), id: key.optional(), name: text(2, 60), name_en: text(0, 60), many_bs: text(0, 60), many_en: text(0, 60), art, all: onOff, foods: z.array(key) }),
  z.object({ kind: z.literal("foods"), id: key.optional(), name: text(2, 60), name_en: text(0, 60), hint_bs: text(0, 160), hint_en: text(0, 160), art }),
  z.object({ kind: z.literal("cuisines"), id: key.optional(), name: text(2, 60), name_en: text(0, 60) }),
]);

/** The key of a new entry, from its English name: "Juice Bars" becomes juice_bars. It never changes later. */
export function newKey(name: string, taken: string[]) {
  const base = name.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 34) || "entry";
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}_${n}`;
    if (!taken.includes(id)) return id;
  }
}
export const customerBlock = z.object({ key: z.string().regex(/^[0-9]{6,18}$/), name: z.string().trim().max(80).default(""), decision: z.enum(["block", "unblock", "leave"]) });

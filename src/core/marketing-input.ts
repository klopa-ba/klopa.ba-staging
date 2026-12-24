import { z } from "zod";
import { readWords } from "./guard";
import { AD_KINDS, AD_ROWS, BANNER_COLORS, BANNER_PHOTO, MOST_DAYS, type AdKind, type Triple } from "./marketing";
import { parseMoney } from "./menu";
import { isCleanJpeg } from "./photo";

/* What the server accepts for places on the home page. */

const id = z.uuid(), whole = (least: number, most: number) => z.string().trim().regex(/^\d{1,7}$/).transform(Number).pipe(z.number().min(least).max(most));
const flag = z.enum(["true", "false"]).transform((x) => x === "true"), day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((x) => !Number.isNaN(Date.parse(x)));
const line = (max: number) => z.string().trim().max(max).default("");
const kind = z.enum(AD_KINDS), row = z.enum(AD_ROWS), pos = whole(1, 100);

/** The text and look of a banner. The browser made the photo small. Without a new one the old one stays, unless `noPhoto`. */
const look = {
  banTitle: line(40), banTitleEn: line(40), banText: line(70), banTextEn: line(70), banArt: z.string().regex(/^[a-z]{2,20}(:[a-z]{2,20})?$/).default("mixed"), banColor: z.enum(BANNER_COLORS).default(BANNER_COLORS[0]),
  banPhoto: z.string().max(90_000).default("").transform((x, ctx) => {
    if (!x) return null;
    const bytes = x.startsWith("data:image/jpeg;base64,") ? Buffer.from(x.slice(23), "base64") : Buffer.alloc(0);
    if (isCleanJpeg(bytes, BANNER_PHOTO.bytes)) return bytes;
    ctx.addIssue({ code: "custom", message: "photo" });
    return z.NEVER;
  }),
  noPhoto: z.string().optional().transform(Boolean),
};
export type BannerLook = z.output<z.ZodObject<typeof look>>;
const needsTitle = (d: BannerLook, ctx: z.RefinementCtx) => { if (d.banTitle.length < 2) ctx.addIssue({ code: "custom", path: ["banTitle"], message: "title" }); };
export const bannerTexts = (b: BannerLook) => [b.banTitle, b.banTitleEn, b.banText, b.banTextEn];

/** A shop asks. `length` is the number of the length in the list, `price` what the page showed. */
export const adAsk = z.object({ branch: id, once: id, adKind: kind, length: whole(0, 2), price: whole(0, 999_999), adPos: pos, start: day, ...look })
  .superRefine((d, ctx) => { if (d.adKind === "banner") needsTitle(d, ctx); });

/** Klopa makes a campaign, changes one, or approves a request with changes. `campaign` is empty for a new one, `price` is written in KM. */
export const adSave = z.object({
  campaign: z.union([id, z.literal("")]).default(""), once: id, shop: z.union([id, z.literal("")]).default(""), adKind: kind, adPos: pos, start: day, adDays: whole(1, MOST_DAYS),
  adPrice: z.string().transform((x, ctx) => { const n = parseMoney(x, 4); if (n === null) { ctx.addIssue({ code: "custom", message: "price" }); return z.NEVER; } return n; }), adNote: line(80), ...look,
}).superRefine((d, ctx) => { if (!d.campaign && !d.shop) ctx.addIssue({ code: "custom", path: ["adShop"], message: "shop" }); if (d.adKind === "banner") needsTitle(d, ctx); });
export const adRef = z.object({ id });
export const adReject = z.object({ id, reason_text: z.string().trim().min(3).max(160) });
export const adMove = z.object({ id, adPos: pos });
export const adPause = z.object({ id, on: flag });

/** Shown or opened places, as "shop:kind". */
export const adSeen = z.object({ what: z.enum(["views", "clicks"]), places: z.string().max(4000).transform((x) => [...new Set(x.split(","))].slice(0, 60).map((p) => { const [slug, k] = p.split(":"); return { slug, kind: k as AdKind }; }))
  .pipe(z.array(z.object({ slug: z.string().regex(/^[a-z0-9-]{1,60}$/), kind })).min(1)) });

// ---------- Settings ----------
export const ownBanner = z.object({ banner: z.union([id, z.literal("")]).default(""), banTown: line(40), ...look }).superRefine(needsTitle);
export const bannerSwitch = z.object({ id, on: flag });
export const rowMove = z.object({ town: z.string().min(1).max(40), row, to: whole(1, 4) });
export const townRef = z.object({ town: z.string().min(1).max(40) });
export const guestTown = z.object({ guestTown: line(40) });
export const autoSwitch = z.object({ on: flag });
export const alertRules = z.object({ alertsOn: z.string().optional().transform(Boolean), alertDays: z.string(), alertCut: z.string() }).transform((d, ctx) => {
  const days = Number(d.alertDays.trim() || NaN), cut = Number(d.alertCut.trim() || NaN);
  if (Number.isInteger(days) && days >= 1 && days <= 60 && Number.isInteger(cut) && cut >= 1 && cut <= 90) return { on: d.alertsOn, days, cut };
  ctx.addIssue({ code: "custom", path: ["alertRules"], message: "alerts" });
  return z.NEVER;
});
export const guardWords = z.object({ words: z.string().max(4000).transform((x, ctx) => { const list = readWords(x); if (list && list.every((w) => w.length <= 60)) return list; ctx.addIssue({ code: "custom", message: "words" }); return z.NEVER; }) });

/** One form: "days0", for each kind "slots.brand", "sell.brand" and "price.brand.0", for each town with its own price "town.tuzla.0". */
export const adPrices = z.object({}).loose().transform((form, ctx) => {
  const wrong = (field: string) => { ctx.addIssue({ code: "custom", path: [field], message: field }); return z.NEVER; }, get = (key: string) => (typeof form[key] === "string" ? (form[key] as string).trim() : "");
  const days = [0, 1, 2].map((n) => Number(get(`days${n}`) || NaN)), three = (key: string) => [0, 1, 2].map((n) => parseMoney(get(`${key}.${n}`), 4)), whole = (list: (number | null)[]): list is number[] => list.every((x) => x !== null);
  if (days.some((d, n) => !Number.isInteger(d) || d < 1 || d > MOST_DAYS || (n > 0 && d <= days[n - 1]))) return wrong("adLengths");
  const places: { kind: AdKind; selling: boolean; slots: number; prices: number[] }[] = [], towns: { town: string; prices: number[] }[] = [];
  for (const k of AD_KINDS) {
    const slots = Number(get(`slots.${k}`) || NaN), prices = three(`price.${k}`);
    if (!Number.isInteger(slots) || slots < 1 || slots > 100) return wrong("adSlots");
    if (!whole(prices)) return wrong("adPriceList");
    places.push({ kind: k, selling: `sell.${k}` in form, slots, prices });
  }
  for (const town of new Set(Object.keys(form).flatMap((key) => /^town\.([a-z0-9_-]{1,40})\.0$/.exec(key)?.[1] ?? []))) {
    const prices = three(`town.${town}`);
    if (!whole(prices)) return wrong("adPriceList");
    towns.push({ town, prices });
  }
  return { days: days as Triple, places, towns };
});

// ---------- Protection ----------
export const attemptAnswer = z.object({ id, answer: z.enum(["ignored", "warned", "stopped"]) });
export const adsAllow = z.object({ branch: id });

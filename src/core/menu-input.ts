import { z } from "zod";
import type { Named } from "./orders";
import { ALLERGENS, contradicts, LABELS, parseMoney, type Allergen, type Label } from "./menu";

const text = (max: number) => z.string().trim().max(max);
export const category = z.object({ branch: z.uuid(), id: z.uuid().optional(), name: text(60).min(2), name_en: text(60) });
/** One thing on every line, with a line between the parts: "Luk | Onion" or "Velika | Large | 3,50". */
function lines(max: number, priced: boolean) {
  return z.string().max(4000).default("").transform((x, ctx) => {
    const list = x.split("\n").map((l) => l.split("|").map((y) => y.trim())).filter((l) => l[0]).map(([name_bs, ...rest]) => {
      const price = priced && rest.length ? (rest.at(-1) ? parseMoney(rest.at(-1)!) : 0) : 0, name_en = (priced && rest.length < 2 ? "" : rest[0]) ?? "";
      return { name_bs, name_en, price };
    });
    const names = list.map((l) => l.name_bs.toLowerCase());
    if (list.length <= max && new Set(names).size === names.length && list.every((l) => l.price !== null && l.name_bs.length <= 60 && l.name_en.length <= 60)) return list as (Named & { price: number })[];
    ctx.addIssue({ code: "custom", message: "lines" });
    return z.NEVER;
  });
}
/** Sizes, sauces and extras. */
export const optionGroup = z.object({ branch: z.uuid(), id: z.uuid().optional(), name: text(60).min(2), name_en: text(60), kind: z.enum(["single", "multi"]), choices: lines(30, true).refine((c) => c.length > 0) });

const fields = {
  branch: z.uuid(),
  id: z.uuid().optional(),
  name: text(80).min(2),
  name_en: text(80),
  description_bs: text(400),
  description_en: text(400),
  price: z.string().transform((x, ctx) => {
    const price = parseMoney(x);
    if (price) return price;
    ctx.addIssue({ code: "custom", message: "price" });
    return z.NEVER;
  }),
  highlight: text(30),
  highlight_en: text(30),
  art: z.string().regex(/^[a-z]+(:[a-z]+)?$/).default("mixed"),
  allergens: z.array(z.enum(ALLERGENS)),
  labels: z.array(z.enum(LABELS)),
  groups: z.array(z.uuid()).max(20).default([]),
  parts: lines(30, false),
};
const labelsFit = (d: { labels: Label[]; allergens: Allergen[] }) => !contradicts(d.labels, d.allergens);

export const dish = z.object({
  ...fields,
  category: z.uuid(),
  /** Food group on the home page: "" = the drawing decides, "-" = none. */
  food: z.string().regex(/^([a-z_]*|-)$/).default(""),
  recommended: z.string().optional().transform(Boolean),
  /** Crossed out beside the price. PostgreSQL also checks it against the last 30 days. */
  old_price: z.string().transform((x, ctx) => {
    const price = x.trim() ? parseMoney(x) : null;
    if (price === null && x.trim()) ctx.addIssue({ code: "custom", message: "price" });
    return price;
  }),
}).refine(labelsFit, { path: ["labels"] }).refine((d) => d.old_price === null || d.old_price > d.price, { path: ["old_price"] });

/** A dish of the daily offer: chosen weekdays (0 = Sunday) in place of a category. */
export const dailyDish = z.object({ ...fields, weekdays: z.array(z.enum(["0", "1", "2", "3", "4", "5", "6"]).transform(Number)).min(1) }).refine(labelsFit, { path: ["labels"] });

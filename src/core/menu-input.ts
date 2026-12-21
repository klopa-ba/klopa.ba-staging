import { z } from "zod";
import { ALLERGENS, contradicts, LABELS, parseMoney, type Allergen, type Label } from "./menu";

const text = (max: number) => z.string().trim().max(max);
export const category = z.object({ branch: z.uuid(), id: z.uuid().optional(), name: text(60).min(2), name_en: text(60) });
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

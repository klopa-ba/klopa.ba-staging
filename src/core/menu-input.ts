import { z } from "zod";
import { ALLERGENS, contradicts, LABELS, parseMoney } from "./menu";

const text = (max: number) => z.string().trim().max(max);
export const category = z.object({ branch: z.uuid(), id: z.uuid().optional(), name: text(60).min(2), name_en: text(60) });
export const dish = z.object({
  branch: z.uuid(),
  id: z.uuid().optional(),
  category: z.uuid(),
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
  recommended: z.string().optional().transform(Boolean),
  allergens: z.array(z.enum(ALLERGENS)),
  labels: z.array(z.enum(LABELS)),
}).refine((d) => !contradicts(d.labels, d.allergens), { path: ["labels"] });

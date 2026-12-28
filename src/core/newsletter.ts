import { z } from "zod";

/** So many newsletters go out in 24 hours. The free plan of Resend has 100 emails a day, and the rest stays for receipts, answers and codes. */
export const NEWS_A_DAY = 60;
/** So many in one step. The page of Admin asks for the next step by itself, so no step takes long. */
export const NEWS_STEP = 10;

/** English is optional, but then the title and the text belong together. Without it everybody gets Bosnian. */
export const newsletter = z.object({
  id: z.uuid(), nlTitle: z.string().trim().min(3).max(80), nlText: z.string().trim().min(10).max(3000),
  nlTitleEn: z.string().trim().max(80).default(""), nlTextEn: z.string().trim().max(3000).default(""), nlShop: z.union([z.literal("").transform(() => null), z.uuid()]).default(null),
}).refine((x) => !x.nlTitleEn === !x.nlTextEn, { path: ["nlEnglish"] });
export const newsletterRef = z.object({ id: z.uuid() });
export const myNews = z.object({ on: z.enum(["true", "false"]).transform((x) => x === "true") });
export const newsKey = z.object({ key: z.uuid() });

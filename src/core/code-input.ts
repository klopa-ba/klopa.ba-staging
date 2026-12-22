import { z } from "zod";
import { CODE, CODE_KINDS, codeName, PLACES } from "./codes";
import { parseMoney } from "./menu";

/* What the server accepts for promo codes and the message of a shop. */

const branch = z.uuid(), checked = z.string().optional().transform(Boolean), written = z.string().trim().max(12).default("");
/** `id` is empty for a new code. The name counts only then. */
export const promoCode = z.object({
  branch, id: z.union([z.uuid(), z.literal("")]).default(""), promo: z.string().max(40).default("").transform(codeName), codeKind: z.enum(CODE_KINDS), value: written, most: written, min: written,
  place: z.enum(PLACES).default("online"), lastDay: z.union([z.iso.date(), z.literal("")]).default(""), limit: z.string().trim().regex(/^\d{0,6}$/).default(""), once: checked, loyal: checked, shown: checked, active: checked,
}).transform((d, ctx) => {
  const wrong = (field: string) => { ctx.addIssue({ code: "custom", path: [field], message: field }); return z.NEVER; };
  if (!d.id && !CODE.test(d.promo)) return wrong("promo");
  const value = d.codeKind === "delivery" ? 0 : parseMoney(d.value), min = d.min ? parseMoney(d.min) : 0, most = d.codeKind === "percent" && d.most ? parseMoney(d.most) : null, limit = d.limit ? Number(d.limit) : null;
  if (value === null || min === null || (d.codeKind !== "delivery" && value < 1) || (d.codeKind === "percent" && (value > 10_000 || (d.most !== "" && !most))) || limit === 0) return wrong("value");
  if (d.codeKind === "amount" && min < value) return wrong("min");
  return { branch: d.branch, id: d.id, code: d.promo, values: { kind: d.codeKind, value, most, min_order: min, place: d.codeKind === "delivery" ? "online" as const : d.place, until: d.lastDay || null, uses_limit: limit, once: d.once, loyal: d.loyal, shown: d.shown, active: d.active } };
});
export const codeRef = z.object({ branch, id: z.uuid() });
export const codePlace = codeRef.extend({ place: z.enum(PLACES) });
export const shopNotice = z.object({ branch, notice: z.string().trim().max(120), notice_en: z.string().trim().max(120).default(""), place: z.enum(PLACES) });
export const codeCheck = z.object({ slug: z.string().max(60), code: z.string().max(40).transform(codeName) });

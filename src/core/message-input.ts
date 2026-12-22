import { z } from "zod";
import { codeName } from "./codes";
import { parseMoney } from "./menu";
import { AUDIENCES, hasContact, MESSAGE_MAX, validPrices } from "./messages";

/* What the server accepts for messages to customers. */

const branch = z.uuid(), whole = (most: number) => z.string().trim().regex(/^\d{1,7}$/).transform(Number).pipe(z.number().max(most));
const written = (min: number, max: number) => z.string().trim().min(min).max(max);

/** `once` is made by the page, so a second tap neither buys nor sends twice. `price` is what the page showed. */
export const messagesBuy = z.object({ branch, once: z.uuid(), howMany: whole(MESSAGE_MAX).pipe(z.number().min(1)), price: whole(9_999_999) });
export const messageSend = z.object({
  branch, once: z.uuid(), who: z.enum(AUDIENCES), msgTitle: written(3, 50), msgText: written(5, 160), msgCode: z.string().max(40).default("").transform(codeName),
}).superRefine((d, ctx) => { if (hasContact(`${d.msgTitle} ${d.msgText}`)) ctx.addIssue({ code: "custom", path: ["contact"], message: "contact" }); });
export const messageHide = z.object({ id: z.uuid(), hidden: z.enum(["true", "false"]).transform((x) => x === "true") });
/** With `add` the number is added to what the shop has, otherwise it replaces it. */
export const messageBalance = z.object({ branch: z.union([branch, z.literal("")]), balance: whole(100_000), add: z.string().optional().transform(Boolean) }).transform((d, ctx) => {
  if (d.branch) return d;
  ctx.addIssue({ code: "custom", path: ["giveTo"], message: "branch" });
  return z.NEVER;
});
export const messageMute = z.object({ slug: z.string().max(60), on: z.enum(["true", "false"]).transform((x) => x === "true") });

/** The whole list in one form: "from0", "each0", "from1" and so on. */
export const messagePrices = z.object({}).loose().transform((form, ctx) => {
  const wrong = (field: string) => { ctx.addIssue({ code: "custom", path: [field], message: field }); return z.NEVER; }, list = [];
  for (let i = 0; i < 20 && `from${i}` in form; i++) {
    const from = Number(form[`from${i}`] || NaN), each = form[`each${i}`], price = typeof each === "string" ? parseMoney(each, 4) : null;
    if (!price) return wrong("prices");
    list.push({ from, price });
  }
  return validPrices(list) ? list : wrong("messageList");
});

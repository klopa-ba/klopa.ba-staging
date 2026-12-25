import { z } from "zod";
import { FUNCTION_NAMES, PAID_SERVICES } from "./billing";
import { parseMoney } from "./menu";

/* Input of the pages about packages and invoices. */

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const digits = (n: number) => z.string().transform((x) => x.replace(/[\s-]/g, "")).pipe(z.string().regex(new RegExp(`^(\\d{${n}})?$`)));
const whole = (min: number, max: number) => z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().min(min).max(max));
const branch = z.uuid(), pack = z.string().regex(/^[a-z]{0,20}$/), service = z.enum(PAID_SERVICES), on = z.enum(["true", "false"]).transform((x) => x === "true");

/** 0 to 9999,99 KM. */
const price = (x: unknown) => (typeof x === "string" ? parseMoney(x, 4) : null);

export const planAsk = z.object({ branch, kind: z.enum(["package", "on", "off", "function"]), ref: z.string().regex(/^[a-z]{2,20}$/) });
export const planAnswer = z.object({ branch, id: z.uuid(), yes: on, reason_text: z.string().trim().max(300).default("") }).refine((a) => a.yes || a.reason_text.length >= 3, { path: ["reason_text"] });
export const planChange = z.object({ branch, pack, extras: z.array(service) });
/** An empty day means that nothing is free. */
export const freePeriod = z.object({ branch, free: z.union([z.literal("").transform(() => null), z.iso.date().refine((d) => d >= "2026-01-01" && d < "2100-01-01")]) });
export const functionSwitch = z.object({ branch, name: z.enum(FUNCTION_NAMES), on });
/** One field "price-<id of the line>" for each line. */
export const agreedPrices = z.object({ branch }).loose().transform((form, ctx) => {
  const prices: Record<string, number> = {};
  for (const [key, value] of Object.entries(form)) {
    if (!key.startsWith("price-")) continue;
    const n = price(value);
    if (n === null || !z.uuid().safeParse(key.slice(6)).success) { ctx.addIssue({ code: "custom", path: ["prices"], message: "price" }); return z.NEVER; }
    prices[key.slice(6)] = n;
  }
  return { branch: form.branch, prices };
});

const month = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/);
export const invoiceMonth = z.object({ month });
export const invoiceRef = z.object({ id: z.uuid() });
export const invoicePaid = invoiceRef.extend({ paid: on });
/** A minus makes a discount. */
export const invoiceLine = invoiceRef.extend({
  lineText: text(2, 80),
  /** Only on a shared invoice: the shop of this line. Empty for the whole company. */
  lineShop: z.union([z.literal(""), z.uuid()]).optional(),
  amount: z.string().transform((x, ctx) => {
    const minus = /^\s*[-−]/.test(x), n = parseMoney(x.replace(/^\s*[-−]\s*/, ""), 5);
    if (n && n <= 1_000_000) return minus ? -n : n;
    ctx.addIssue({ code: "custom", message: "amount" });
    return z.NEVER;
  }),
});
export const invoiceLineOff = invoiceRef.extend({ n: whole(0, 999), was: z.string().max(200) });

export const klopaCompany = z.object({ name: text(2, 80), address: text(0, 100), jib: digits(13), vat_no: digits(12), account: text(0, 40), bank: text(0, 60), email: z.union([z.literal(""), z.email().max(120)]), due_days: whole(1, 90) });
/** The company on the shared invoice. It must be clear who pays before the first one is made. */
export const companyBilling = z.object({ business: z.uuid(), together: z.string().optional().transform(Boolean), firm: text(0, 80), bill_address: text(0, 100), jib: digits(13), vat_no: digits(12), email: z.union([z.literal(""), z.email().max(120)]) })
  .refine((c) => !c.together || c.firm.length >= 2, { path: ["company"] }).refine((c) => !c.together || c.jib, { path: ["jib"] });
/** Names that Admin corrects. The username of the owner stays. */
export const companyName = z.object({ business: z.uuid(), name: text(2, 80) });
export const ownerName = z.object({ business: z.uuid(), user: z.uuid(), name: text(2, 60) });
export const vatSwitch = z.object({ on });

/** The whole price list in one form: "start-name", "start-price", "start-services" and "svc-menu". */
export const priceList = z.object({ ids: z.string().regex(/^[a-z]{2,20}(,[a-z]{2,20}){0,9}$/), free_months: whole(0, 24), inside: z.array(z.string().max(60)) }).loose().transform((form, ctx) => {
  const wrong = (field: string) => { ctx.addIssue({ code: "custom", path: [field], message: field }); return z.NEVER; };
  const packages = [], services: { service: (typeof PAID_SERVICES)[number]; price: number }[] = [];
  for (const id of form.ids.split(",")) {
    const name_bs = text(2, 40).safeParse(form[`${id}-name`]), name_en = text(0, 40).safeParse(form[`${id}-name_en`]), n = price(form[`${id}-price`]);
    if (!name_bs.success || !name_en.success) return wrong("name");
    if (n === null) return wrong("prices");
    packages.push({ id, name_bs: name_bs.data, name_en: name_en.data, price: n, services: PAID_SERVICES.filter((s) => s === "menu" || form.inside.includes(`${id}:${s}`)) });
  }
  for (const s of PAID_SERVICES) {
    const n = price(form[`svc-${s}`]);
    if (n === null) return wrong("prices");
    services.push({ service: s, price: n });
  }
  return { packages, services, free_months: form.free_months };
});

import { z } from "zod";
import { password, username } from "./accounts";

export const SERVICES = ["menu", "reservations", "tables", "pickup", "delivery"] as const;
export const STATUSES = ["pending", "active", "suspended", "rejected"] as const;

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const details = {
  name: text(2, 60),
  address: text(4, 100),
  phone: z.string().trim().regex(/^\+?[0-9][0-9 /-]{5,18}$/),
  description_bs: text(0, 300),
  description_en: text(0, 300),
};
/** The name of a page on Instagram or Facebook. A copied link becomes the name. Empty: none. */
const social = z.string().trim().transform((x) => x.replace(/^(https?:\/\/)?((www|m)\.)?(instagram|facebook)\.com\//i, "").replace(/[/?#].*$/, "").replace(/^@/, "")).pipe(z.string().regex(/^[A-Za-z0-9._-]{0,60}$/)).optional();
const onOff = z.string().optional().transform(Boolean);

export const shopDetails = z.object({ branch: z.uuid(), ...details, instagram: social, facebook: social, prep_minutes: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().min(5).max(120)).optional() });
const keys = z.array(z.string().regex(/^[a-z0-9_-]{1,40}$/));
/** By these the guests find the shop on the home page. `foods` is only what is not on the menu. */
export const shopKinds = z.object({ branch: z.uuid(), types: keys.min(1).max(5), foods: keys.max(60), cuisines: keys.max(30), halal: onOff });

/** The form for a new shop on the guest website. "website" is hidden: only a program that fills in everything writes there. */
export const application = z.object({
  name: details.name, address: details.address, phone: details.phone, description: details.description_bs, owner: text(2, 60), company: text(0, 80),
  city: text(1, 40), types: z.array(z.string()).min(1).max(5), services: z.array(z.enum(SERVICES)).min(1), listed: onOff, website: z.string().optional(),
});

/** A shop for an owner who is already here, or for a new business with its first owner. */
export const newShop = z.object({ ...details, city: text(1, 40), types: z.array(z.string()).min(1).max(5), services: z.array(z.enum(SERVICES)).min(1), listed: onOff, application: z.uuid().optional(), package: z.string().regex(/^[a-z]{0,20}$/).default("") })
  .and(z.union([
    z.object({ business: z.uuid() }),
    z.object({ business: z.literal("").transform(() => null), company: text(2, 80), owner: text(2, 60), username, password }),
  ]));

export const shopStatus = z.object({ branch: z.uuid(), status: z.enum(STATUSES), listed: onOff });

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** The form sends on1, opens1, closes1 for Monday and so on. A day that is not ticked is closed. */
export const openingHours = z.object({ branch: z.uuid() }).loose().transform((form, ctx) => {
  const hours = [0, 1, 2, 3, 4, 5, 6].filter((d) => form[`on${d}`]).map((weekday) => {
    const opens = time.safeParse(form[`opens${weekday}`]), closes = time.safeParse(form[`closes${weekday}`]);
    if (!opens.success || !closes.success || opens.data === closes.data) {
      ctx.addIssue({ code: "custom", path: ["hours"], message: "hours" });
      return z.NEVER;
    }
    return { weekday, opens: opens.data, closes: closes.data };
  });
  return { branch: form.branch, hours };
});
export const closedDay = z.object({ branch: z.uuid(), day: z.iso.date(), label: text(0, 60) });

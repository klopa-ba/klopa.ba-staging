import { z } from "zod";
import { PHONE, phoneKey } from "./bookings";
import { PLACES } from "./codes";
import { MOST_STAMPS, readNo, REWARD_KINDS } from "./loyalty";
import { parseMoney } from "./menu";

/* What the server accepts for loyalty cards and their rules. */

const branch = z.uuid(), id = z.uuid(), checked = z.string().optional().transform(Boolean), whole = (min: number, max: number) => z.string().trim().regex(/^\d{1,4}$/).transform(Number).pipe(z.number().min(min).max(max));
const phone = z.string().trim().regex(PHONE).refine((x) => phoneKey(x).length >= 6), written = z.string().trim().max(12).default("");
const why = z.string().trim().min(3).max(100);

export const loyaltyRules = z.object({
  branch, earnIn: z.enum(PLACES), useIn: z.enum(PLACES), goal: whole(3, 12), minSpend: written, rewardKind: z.enum(REWARD_KINDS), reward: written, freeDish: z.union([z.uuid(), z.literal("")]).default(""),
  needCode: checked, needBill: checked, dayLimit: whole(1, 200),
}).transform((d, ctx) => {
  const wrong = (field: string) => { ctx.addIssue({ code: "custom", path: [field], message: field }); return z.NEVER; };
  const min = d.minSpend ? parseMoney(d.minSpend) : 0, dish = d.rewardKind === "dish", value = dish ? 0 : parseMoney(d.reward);
  if (min === null) return wrong("goal");
  if (dish ? !d.freeDish : !value || (d.rewardKind === "percent" && value > 10_000)) return wrong("reward");
  return { branch: d.branch, values: { earn_in: d.earnIn, use_in: d.useIn, goal: d.goal, min_spend: min, kind: d.rewardKind, value: value!, dish_id: dish ? d.freeDish : null, need_code: d.needCode, need_bill: d.needBill, day_limit: d.dayLimit } };
});
export const newCard = z.object({ branch, name: z.string().trim().min(2).max(40), phone });
/** A stamp or a reward by hand. `use` is "1" for a reward. */
export const handStamp = z.object({ branch, use: checked, cardNo: z.string().max(30).transform(readNo).refine(Boolean), bill: z.string().trim().max(20).default(""), spent: z.string().trim().max(12).transform((x) => parseMoney(x) ?? 0), guestCode: z.string().trim().max(8).default("") });
export const cardFix = z.object({ branch, id, stamps: whole(0, MOST_STAMPS), why });
/** A lost card gets a new number; blocking and removing need a reason. */
export const cardSet = z.object({ branch, id, to: z.enum(["swap", "active", "blocked", "removed"]), why: z.string().trim().max(100).default("") }).refine((d) => (d.to !== "blocked" && d.to !== "removed") || d.why.length >= 3, { path: ["why"] });
export const lineUndo = z.object({ branch, id });
export const alertCheck = z.object({ branch, alert: z.string().regex(/^[a-z]+:[0-9a-f-]{36}$/) });
export const workerPhone = z.object({ branch, user: z.uuid(), workerPhone: z.union([z.literal(""), phone]) });
export const myCardRef = z.object({ id });
/** What the page of the log shows. `by` is an account, a role or a name. */
export const logFilter = z.object({ by: z.string().max(80).catch(""), what: z.string().max(20).catch(""), days: z.enum(["7", "30", "0"]).catch("30").transform(Number), card: z.union([z.uuid(), z.literal("")]).catch("") });

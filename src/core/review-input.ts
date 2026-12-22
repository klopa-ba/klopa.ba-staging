import { z } from "zod";
import { PHONE, phoneKey } from "./bookings";
import { COMPLAINT_STATUS, googleLink, LONGEST, SUBJECTS } from "./reviews";

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

// Customers
export const newReview = z.object({ id: z.uuid(), stars: z.string().regex(/^[1-5]$/).transform(Number), comment: text(0, LONGEST.review).default("") });
export const newComplaint = z.object({ id: z.uuid(), subject: z.enum(SUBJECTS), problem: text(5, LONGEST.complaint) });
const slug = z.string().max(60);
/** Name and phone are not needed. "website" is hidden: only a program that fills in everything writes there. */
export const newFeedback = z.object({ slug, message: text(5, LONGEST.message), sender: text(0, 60).default(""), phone: z.union([z.literal(""), z.string().trim().regex(PHONE).refine((x) => phoneKey(x).length >= 6)]).default(""), website: z.string().optional() });
export const shopVisit = z.object({ slug, what: z.enum(["rate", "google", "menu", "qr"]) });

// The shop
export const reviewReply = z.object({ branch: z.uuid(), id: z.uuid(), reply: text(2, LONGEST.reply) });
export const googleSetup = z.object({
  branch: z.uuid(), remind: z.string().optional().transform(Boolean),
  link: z.string().trim().max(500).transform((x, ctx) => { const url = x ? googleLink(x) : ""; if (url === null) { ctx.addIssue({ code: "custom", message: "link" }); return z.NEVER; } return url; }),
});

// Klopa
export const complaintAnswer = z.object({ id: z.uuid(), status: z.enum(COMPLAINT_STATUS), resolution: text(0, LONGEST.complaint).default("") }).refine((c) => c.status !== "resolved" || c.resolution.length >= 3, { path: ["resolution"] });

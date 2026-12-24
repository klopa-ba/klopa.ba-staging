import { z } from "zod";
import { dayPlus } from "./hours";

/* Two kinds of reports. A complaint goes from a customer to the shop, about an order. A case goes from a customer or a shop to Klopa.
   Both move through the same steps. No database and no texts here. */

/** What a customer reports to the shop. */
export const SUBJECTS = ["missing", "wrong", "quality", "late", "handover", "cash", "other"] as const;
export type Subject = (typeof SUBJECTS)[number];
/** The shop wants orders without Klopa. This goes to Klopa, and the shop never learns about it. */
export const OUTSIDE = "outside";
/** What is reported to Klopa. "outside" is only possible with an order, "billing" only for the owner. */
export const TOPICS = { customer: ["site", "account", "other"], shop: ["orders", "guest", "site", "account", "billing", "other"] } as const;
export type Topic = (typeof TOPICS)["customer" | "shop"][number] | typeof OUTSIDE;
export type Source = keyof typeof TOPICS;

export const CASE_STATUS = ["open", "progress", "resolved"] as const;
export type CaseStatus = (typeof CASE_STATUS)[number];
export const CASE_STEPS = ["take", "answer", "note", "done", "reopen"] as const;
export type CaseStep = (typeof CASE_STEPS)[number];
/** The sender sees only these. */
export const SEEN_STEPS = ["answer", "done"] as const;
/** Longest texts. The same numbers are in the migrations "reviews" and "cases". */
export const MOST = { complaint: 400, report: 1000, answer: 400 } as const;
/** So many unsolved reports to Klopa may one customer or one shop have. */
export const MOST_OPEN = 10;

/** What may be done now. At Klopa every Admin may also take over a case that somebody else has. */
export const mayDo = (status: CaseStatus, step: CaseStep, klopa = false) =>
  step === "note" || (step === "reopen" ? status === "resolved" : step === "take" ? status === "open" || (klopa && status === "progress") : status !== "resolved");
/** What a step changes. After "reopen" the sender still sees the last answer, because it was already sent. */
export function afterStep(step: CaseStep, text: string): { status?: CaseStatus; resolution?: string; answered_at?: Date | null } {
  if (step === "note") return {};
  if (step === "done") return { status: "resolved", resolution: text, answered_at: new Date() };
  return { status: "progress", answered_at: null, ...(step === "answer" ? { resolution: text } : {}) };
}

const problem = (max: number) => z.string().trim().min(5).max(max);
export const newComplaint = z.object({ id: z.uuid(), subject: z.enum([...SUBJECTS, OUTSIDE]), problem: problem(MOST.complaint) });
export const customerCase = z.object({ topic: z.enum(TOPICS.customer), problem: problem(MOST.report) });
export const shopCase = z.object({ branch: z.uuid(), topic: z.enum(TOPICS.shop), problem: problem(MOST.report) });
export const caseStep = z.object({ id: z.uuid(), step: z.enum(CASE_STEPS), caseText: z.string().trim().max(MOST.answer).default("") }).refine((c) => c.step === "take" || c.caseText.length >= 3, { path: ["caseText"] });

// ---------- How often customers complain about each shop ----------
/** The days of the overview, and how many days one column has. Whole columns, so that they can be compared. */
export const SPANS = { 7: 1, 30: 1, 84: 7, 364: 28 } as const;
export type Span = keyof typeof SPANS;
export const SPAN_DAYS = [7, 30, 84, 364] as const;
/** The last days, with today. `to` and the end of each part are the first day that is not included. */
export function spanOf(today: string, days: Span) {
  const to = dayPlus(today, 1), from = dayPlus(to, -days), size = SPANS[days];
  return { days, from, to, before: dayPlus(from, -days), parts: Array.from({ length: days / size }, (_, i) => ({ from: dayPlus(from, i * size), to: dayPlus(from, (i + 1) * size) })) };
}

export type Reported = { branch: string; subject: Subject; status: CaseStatus; /** The day in Sarajevo. */ day: string; /** Hours until it was solved. */ hours: number | null };
type Shop = { id: string; slug: string; name: string; firm: string; city: string };
const sorted = (list: Reported[]) => SUBJECTS.map((subject) => ({ subject, n: list.filter((c) => c.subject === subject).length })).filter((k) => k.n > 0).sort((a, b) => b.n - a.n);
function count(list: Reported[], from: string) {
  const now = list.filter((c) => c.day >= from), solved = now.flatMap((c) => (c.hours === null ? [] : [c.hours]));
  return { n: now.length, was: list.length - now.length, by: Object.fromEntries(CASE_STATUS.map((s) => [s, now.filter((c) => c.status === s).length])) as Record<CaseStatus, number>, kinds: sorted(now), hours: solved.length ? solved.reduce((a, b) => a + b, 0) / solved.length : null };
}
export type Counted = ReturnType<typeof count>;

/** `list` has the complaints of the period and of the one before, `orders` the number of orders of each shop in the period. The rows of the shops add up to the total. */
export function qualityOf(span: ReturnType<typeof spanOf>, shops: Shop[], list: Reported[], orders: Map<string, number>) {
  const rows = shops.map((s) => ({ ...s, ...count(list.filter((c) => c.branch === s.id), span.from), orders: orders.get(s.id) ?? 0 }));
  return {
    total: { ...count(list, span.from), orders: rows.reduce((n, r) => n + r.orders, 0) },
    shops: rows.filter((r) => r.n || r.was).sort((a, b) => b.n - a.n || b.was - a.was || a.name.localeCompare(b.name)), quiet: rows.filter((r) => !r.n && !r.was).map((r) => r.name),
    parts: span.parts.map((p) => ({ ...p, n: list.filter((c) => c.day >= p.from && c.day < p.to).length })),
  };
}
/** Complaints on 100 orders. Null without orders. */
export const per100 = (x: { n: number; orders: number }) => (x.orders ? (x.n / x.orders) * 100 : null);

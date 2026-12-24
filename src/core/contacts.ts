import { z } from "zod";
import { localTime, moment, toMinutes } from "./hours";
import { plain } from "./menu";

/* A contact of a shop with Klopa: a call, a message, an email or a visit, until it is solved. */

export const CONTACT_KINDS = ["call", "message", "email", "visit", "unknown"] as const;
export type ContactState = "open" | "done" | "wrong";
export const CONTACT_VIEWS = ["all", "open", "done"] as const;
/** Somebody without an account, who only said a name. */
export const OTHER = "other";

const words = (min: number, max: number) => z.string().trim().min(min).max(max), more = words(0, 300).default(""), branch = z.uuid(), SOON = 60_000;

/** Without a day it happened now, and without a day but with a time, today. */
export const contactNew = z.object({
  branch, who: z.union([z.uuid(), z.literal(OTHER)]), name: words(0, 60).default(""), kind: z.enum(CONTACT_KINDS),
  day: z.union([z.literal(""), z.iso.date()]).default(""), contactTime: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/).default(""),
  text: words(3, 1000), state: z.enum(["open", "done"]), contactNext: more, contactOutcome: more, taken: z.string().optional().transform(Boolean),
}).refine((c) => c.who !== OTHER || c.name.length >= 2, { path: ["name"] })
  .refine((c) => !c.day || c.contactTime, { path: ["contactTime"] })
  .refine((c) => c.state === "done" || !c.contactNext || c.contactNext.length >= 3, { path: ["contactNext"] })
  .refine((c) => c.state === "open" || c.contactOutcome.length >= 3, { path: ["contactOutcome"] })
  .transform(({ day, contactTime, ...c }) => ({ ...c, at: contactTime ? new Date(moment(day || localTime(new Date()).day, toMinutes(contactTime))) : new Date() }))
  .refine((c) => c.at.getTime() <= Date.now() + SOON, { path: ["contactDay"] });

export const contactTake = z.object({ branch, id: z.uuid() });
export const contactStep = z.object({ branch, id: z.uuid(), step: z.enum(["note", "next", "done", "reopen", "wrong"]), text: words(3, 300) });
export type StepName = z.output<typeof contactStep>["step"] | "take";

/** What may be done now. `null` is a contact from before the state was saved. */
export const mayStep = (state: ContactState | null, step: StepName) =>
  step === "note" ? state !== "wrong" : step === "wrong" ? state !== "wrong" : step === "reopen" ? state !== "open" : state === "open";

export const fitsContact = (c: { state: ContactState | null; words: string }, view: (typeof CONTACT_VIEWS)[number], q: string) => (view === "all" || c.state === view) && plain(c.words).includes(plain(q));

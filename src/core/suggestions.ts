import { z } from "zod";
import { PORTALS, type Portal } from "@/config/portals";

/* Change suggestions: what can be written, and the text to copy for a plan. */

export const TARGETS = ["element", "section", "page"] as const;
export type Target = (typeof TARGETS)[number];
export const TYPES = ["look", "function", "text", "mistake", "idea"] as const;
export type SuggestionType = (typeof TYPES)[number];
export const PRIORITIES = ["high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const STATUSES = ["new", "agreed", "progress", "done", "rejected"] as const;
export type SuggestionStatus = (typeof STATUSES)[number];
/** What still has to be done or decided. */
export const OPEN: readonly SuggestionStatus[] = ["new", "agreed", "progress"];
export const LONGEST = { text: 10_000, why: 10_000, outcome: 10_000, comment: 10_000, place: 300, name: 40 } as const;

/** A browser sends a new line as two characters, but counts it as one. */
const written = (min: number, max: number) => z.string().transform((x) => x.replace(/\r\n/g, "\n").trim()).pipe(z.string().min(min).max(max));
/** For people it does not matter, so it is cut and not refused. */
const cut = (max: number) => z.string().default("").transform((x) => x.trim().slice(0, max));
const size = z.string().default("").transform((x) => (/^\d{1,5}$/.test(x) ? Math.min(Math.max(Number(x), 1), 20_000) : null));

const content = { sgType: z.enum(TYPES), sgPriority: z.enum(PRIORITIES), sgText: written(3, LONGEST.text), sgWhy: written(0, LONGEST.why).default("") };

/** Sent with the light bulb. */
export const newSuggestion = z.object({
  once: z.uuid(), target: z.enum(TARGETS), place: cut(LONGEST.place).pipe(z.string().min(1)), path: z.string().max(2000).default("/").transform(cleanPath), selector: cut(600), code: cut(300),
  width: size, height: size, sgName: written(2, LONGEST.name), ...content,
});
/** Written by hand in Admin, for example from a meeting. */
export const handSuggestion = z.object({ once: z.uuid(), portal: z.enum(PORTALS), sgPlace: written(2, LONGEST.place), ...content });
/** The reason is needed for a rejection. The version belongs only to what is done. */
export const changedSuggestion = z.object({ id: z.uuid(), ...content, sgStatus: z.enum(STATUSES), sgOutcome: written(0, LONGEST.outcome).default(""), sgVersion: z.string().regex(/^\d{0,5}$/).default("").transform((x) => Number(x) || null) })
  .refine((d) => d.sgStatus !== "rejected" || d.sgOutcome.length >= 3, { path: ["sgOutcome"] })
  .transform((d) => ({ ...d, sgVersion: d.sgStatus === "done" ? d.sgVersion : null }));
export const suggestionComment = z.object({ id: z.uuid(), sgComment: written(2, LONGEST.comment) });
export const suggestionRef = z.object({ id: z.uuid() });

/** Filters that may stay in a saved address. Everything else, such as a search for a name or phone, is left out. */
const KEEP = ["only", "days", "tab", "view", "area", "status", "service"];
export function cleanPath(path: string): string {
  const url = URL.canParse(path, "http://x") && path.startsWith("/") && !path.startsWith("//") ? new URL(path, "http://x") : null;
  if (!url) return "/";
  const kept = new URLSearchParams([...url.searchParams].filter(([key, value]) => KEEP.includes(key) && value.length <= 40)), query = kept.size ? `?${kept}` : "";
  return `${url.pathname}${query}`.slice(0, 400);
}

/** The shop in "/shop/pizzeria-roma/menu" or "/as/pizzeria-roma". */
export const slugIn = (path: string) => /^\/(?:shop|as)\/([a-z0-9-]{1,60})(?=[/?]|$)/.exec(path)?.[1] ?? null;

export type Device = "phone" | "tablet" | "computer";
export const deviceOf = (width: number) => (width < 600 ? "phone" : width < 1100 ? "tablet" : "computer") satisfies Device;

/** The address that opens the page and shows the element. After "#" it never reaches the server. */
export const SHOW = "#suggestion=";
export const showLink = (s: { url: string; selector: string }) => (s.url && s.selector ? `${s.url}${SHOW}${encodeURIComponent(s.selector)}` : s.url);

type Line = { number: number; portal: Portal; place: string; text: string; why: string; type: SuggestionType; priority: Priority; status: SuggestionStatus; outcome: string; version: number | null; author: string; width: number | null; url: string; code: string; selector: string; comments: { who: string; text: string }[] };
export type PlanWords = { title: string; portal: (x: Portal) => string; type: (x: SuggestionType) => string; priority: (x: Priority) => string; status: (x: SuggestionStatus) => string; device: (x: Device) => string; why: string; note: string; version: string; comment: string; by: string; link: string; code: string };

/** The chosen suggestions as text for a plan: by side of the site, the most important first. */
export function planText(list: Line[], w: PlanWords): string {
  const flat = (x: string) => x.replace(/\s*\n\s*/g, " / ");
  const one = (s: Line) => [
    `### #${s.number} ${s.place}`,
    `- ${[w.type(s.type), w.priority(s.priority), w.status(s.status)].join(" · ")}`,
    `- ${flat(s.text)}`,
    s.why && `- ${w.why}: ${flat(s.why)}`,
    s.outcome && `- ${w.note}: ${flat(s.outcome)}`,
    s.version && `- ${w.version}: ${s.version}`,
    ...s.comments.map((c) => `- ${w.comment} (${c.who}): ${flat(c.text)}`),
    `- ${w.by}: ${s.author}${s.width ? `, ${w.device(deviceOf(s.width))} (${s.width} px)` : ""}`,
    s.url && `- ${w.link}: ${s.url}`,
    s.code && `- ${w.code}: ${s.code}`,
    s.selector && `  ${s.selector}`,
  ].filter(Boolean).join("\n");
  const parts = PORTALS.map((p) => ({ p, own: list.filter((s) => s.portal === p).sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.number - b.number) })).filter((x) => x.own.length);
  return [`# ${w.title} (${list.length})`, ...parts.map(({ p, own }) => `## ${w.portal(p)}\n\n${own.map(one).join("\n\n")}`)].join("\n\n") + "\n";
}

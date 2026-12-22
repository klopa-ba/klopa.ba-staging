import { plain } from "./menu";
import { hasContact } from "./messages";

/* No advertising past Klopa: contacts are not allowed in texts, promotion not in names, and Admin can add own words. */

export const PLACES_OF_TEXT = ["name", "desc", "notice", "dish", "message", "reply", "banner"] as const;
export type TextPlace = (typeof PLACES_OF_TEXT)[number];
export type AttemptKind = "contact" | "promo" | "word" | "price";
export const LONGEST_ATTEMPT = 120, MOST_WORDS = 50;

const PROMO = /besplatn|gratis|popust|akcij|snizen|\bfree (delivery|shipping|food|drink)|discount|\d\s*% ?(off|manje|less)|-\s*\d+\s*%/;

/** The first text that is not allowed. `name`: it is seen in lists and in the search, so promotion belongs elsewhere. */
export function findProblem(texts: string[], words: string[], name = false): { kind: Exclude<AttemptKind, "price">; text: string; word: string } | null {
  const list = texts.filter(Boolean), contact = list.find(hasContact), promo = name ? list.find((x) => PROMO.test(plain(x))) : undefined;
  if (contact) return { kind: "contact", text: contact, word: "" };
  if (promo) return { kind: "promo", text: promo, word: "" };
  for (const word of words) { const text = list.find((x) => plain(x).includes(plain(word))); if (text) return { kind: "word", text, word }; }
  return null;
}
/** One word or phrase in each line. Null when one of them is too short. */
export function readWords(text: string): string[] | null {
  const words = [...new Set(text.split("\n").map((x) => x.trim().toLowerCase()).filter(Boolean))];
  return words.some((w) => w.length < 3) ? null : words.slice(0, MOST_WORDS);
}

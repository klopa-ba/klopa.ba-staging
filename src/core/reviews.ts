import type { Lang } from "@/i18n/texts";

/* Reviews, complaints and the link to Google. No database here. What the forms may contain is in review-input.ts. */

export const STARS = [5, 4, 3, 2, 1] as const;
export const SUBJECTS = ["missing", "late", "wrong", "cash", "quality", "outside"] as const;
export const COMPLAINT_STATUS = ["open", "progress", "resolved"] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUS)[number];
/** Longest texts. The same numbers are in the migration "reviews". */
export const LONGEST = { review: 300, reply: 300, complaint: 400, message: 400 } as const;
/** How many reviews the page of a shop shows. */
export const LATEST = 6;

/** `avg` has one decimal, so the filter "4.5 and more" agrees with the number that guests see. */
export type Rating = { avg: number; n: number };
export const NO_RATING: Rating = { avg: 0, n: 0 };

export const starText = (lang: Lang, x: number | string) => (lang === "en" ? String(x) : String(x).replace(".", ","));
export const avgText = (lang: Lang, avg: number) => starText(lang, avg.toFixed(1));

/** "Ana Marić" is shown as "Ana M.". */
export function shortName(name: string): string {
  const [first, ...more] = name.trim().split(/\s+/), last = more.at(-1);
  return last ? `${first} ${[...last][0].toUpperCase()}.` : first;
}

const HOSTS = /^(?:(?:(?:www|search|maps)\.)?google\.(?:com|[a-z]{2}|com?\.[a-z]{2})|g\.page|g\.co|goo\.gl|maps\.app\.goo\.gl)$/;
/** The address of a Google page, or null. Google's own forwarding address could lead anywhere, so it is not allowed. */
export function googleLink(text: string): string | null {
  const url = URL.canParse(text.trim()) ? new URL(text.trim()) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password || url.port || !HOSTS.test(url.hostname) || url.pathname.length < 2) return null;
  if (/^\/(url|amp|search\/url)(\/|$)/.test(url.pathname) || (url.hostname === "goo.gl" && !url.pathname.startsWith("/maps/"))) return null;
  return url.href.length <= 500 ? url.href : null;
}

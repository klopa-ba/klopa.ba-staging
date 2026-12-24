import { hasNumber } from "./bookings";
import { plain } from "./menu";

/* The filters of the page "Zahtjevi" in Admin. */

export const SOURCES = ["all", "new", "existing"] as const;
/** New shops are a source of their own, so they are not among the types. */
export const REQUEST_TYPES = ["services", "plan", "ads"] as const;
export const REQUEST_STATUS = ["open", "done", "approved", "rejected", "replaced"] as const;
export type RequestFilter = { from: (typeof SOURCES)[number]; type: (typeof REQUEST_TYPES)[number] | ""; status: (typeof REQUEST_STATUS)[number] | ""; q: string };

const pick = <T extends string>(list: readonly T[], x: unknown) => list.find((y) => y === x);
/** Reads the web address. Whatever it does not know means "all". A type has no meaning for new shops. */
export function readRequestFilter(query: Record<string, string | string[] | undefined>): RequestFilter {
  const from = pick(SOURCES, query.from) ?? "all";
  return { from, type: from === "new" ? "" : pick(REQUEST_TYPES, query.type) ?? "", status: pick(REQUEST_STATUS, query.status) ?? "", q: typeof query.q === "string" ? query.q.trim().slice(0, 80) : "" };
}

export function fitsRequest(r: { type: string; status: string; words: string; phone: string }, f: RequestFilter) {
  if (f.from !== "all" && (r.type === "shop") !== (f.from === "new")) return false;
  if (f.type && r.type !== f.type) return false;
  if (f.status === "open" ? r.status !== "pending" : f.status === "done" ? r.status === "pending" : f.status && r.status !== f.status) return false;
  return !f.q || plain(r.words).includes(plain(f.q)) || hasNumber(r.phone, f.q);
}

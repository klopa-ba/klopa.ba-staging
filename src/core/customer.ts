import { z } from "zod";
import { password } from "./accounts";
import { email, PHONE, phoneKey } from "./bookings";
import { isCleanJpeg, PROFILE_PHOTO } from "./photo";

/* What a customer types when signing in and in the profile. */

export const askCode = z.object({ email });
/** The page where the person was before Google. Only a page of this website, never "//other-site". */
export const googleStart = z.object({ back: z.string().max(300).transform((x) => {
  const url = URL.canParse(x, "http://page") ? new URL(x, "http://page") : null;
  if (!url || !x.startsWith("/") || url.origin !== "http://page" || url.pathname.startsWith("//") || url.pathname.startsWith("/api/")) return "/profile";
  for (const name of ["google", "error"]) url.searchParams.delete(name);
  return url.pathname + url.search;
}) });
export const checkCode = z.object({ email, code: z.string().trim().max(12) });
export const signInPassword = z.object({ email, password: z.string().max(200) });
export const resetByEmail = checkCode.extend({ password });
/** `current` is empty when there is no password yet. */
export const myPassword = z.object({ current: z.string().max(200).default(""), password });

const phone = z.string().trim().regex(PHONE).refine((x) => phoneKey(x).length >= 6);
/** The profile picture: a small JPEG, written as text. */
const START = "data:image/jpeg;base64,";
const photo = z.string().max(60_000).refine((x) => x.startsWith(START) && /^[A-Za-z0-9+/]+={0,2}$/.test(x.slice(START.length)) && isCleanJpeg(Uint8Array.from(atob(x.slice(START.length)), (c) => c.charCodeAt(0)), PROFILE_PHOTO.bytes));
export const details = z.object({ name: z.string().trim().min(2).max(60), phone });
export const firstDetails = details.extend({ offers: z.string().optional().transform(Boolean), /** The newsletter of Klopa by email. */ news: z.string().optional().transform(Boolean), /** Only who wants one. */ password: z.string().max(128).refine((x) => !x || password.safeParse(x).success).optional() });
export const myPhoto = z.object({ photo: z.union([z.literal("").transform(() => null), photo]) });
export const myOffers = z.object({ on: z.enum(["true", "false"]).transform((x) => x === "true") });
export const heart = z.object({ slug: z.string().max(60), on: z.enum(["true", "false"]).transform((x) => x === "true") });

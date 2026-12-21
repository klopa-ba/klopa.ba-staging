import { z } from "zod";
import { PHONE, phoneKey } from "./bookings";
import { isCleanJpeg, PROFILE_PHOTO } from "./photo";

/* What a customer types when signing in and in the profile. */

export const email = z.string().trim().toLowerCase().max(120).regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/).refine((x) => !x.endsWith(".invalid")); // ".invalid" belongs to the accounts of shops
export const askCode = z.object({ email });
export const checkCode = z.object({ email, code: z.string().trim().max(12) });

const phone = z.string().trim().regex(PHONE).refine((x) => phoneKey(x).length >= 6);
/** The profile picture: a small JPEG, written as text. */
const START = "data:image/jpeg;base64,";
const photo = z.string().max(60_000).refine((x) => x.startsWith(START) && /^[A-Za-z0-9+/]+={0,2}$/.test(x.slice(START.length)) && isCleanJpeg(Uint8Array.from(atob(x.slice(START.length)), (c) => c.charCodeAt(0)), PROFILE_PHOTO.bytes));
export const details = z.object({ name: z.string().trim().min(2).max(60), phone });
export const firstDetails = details.extend({ offers: z.string().optional().transform(Boolean) });
export const myPhoto = z.object({ photo: z.union([z.literal("").transform(() => null), photo]) });
export const myOffers = z.object({ on: z.enum(["true", "false"]).transform((x) => x === "true") });
export const heart = z.object({ slug: z.string().max(60), on: z.enum(["true", "false"]).transform((x) => x === "true") });

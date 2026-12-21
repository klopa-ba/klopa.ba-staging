/** The part after the address of the guest website. In Google it must be written exactly like this ("Authorized redirect URIs"). */
export const GOOGLE_BACK = "/api/auth/callback/google";

type Settings = Record<string, string | undefined>;
const value = (text: string | undefined) => (text ?? "").trim().replace(/^["']|["']$/g, "");

/** The key for "Continue with Google", or null. Without it the button is hidden and everything else works. */
export function googleKey(env: Settings = process.env) {
  const id = value(env.GOOGLE_CLIENT_ID), secret = value(env.GOOGLE_CLIENT_SECRET);
  const own = value(env.VERCEL_PROJECT_PRODUCTION_URL), site = value(env.WEB_URL).replace(/\/+$/, "") || (own ? `https://${own}` : "http://localhost:3000");
  return id.endsWith(".apps.googleusercontent.com") && secret ? { id, secret, back: site + GOOGLE_BACK } : null;
}

/** One line for the log of Vercel. It never shows a value, because somebody may have mixed up the two fields. */
export function googleLine(env: Settings): string {
  const key = googleKey(env);
  if (key) return `Sign-in with Google is on. Google must have this address under "Authorized redirect URIs": ${key.back}`;
  if (!value(env.GOOGLE_CLIENT_ID) && !value(env.GOOGLE_CLIENT_SECRET)) return "Sign-in with Google is off, because it has no key.";
  return `Sign-in with Google is off: ${!value(env.GOOGLE_CLIENT_SECRET) ? "GOOGLE_CLIENT_SECRET is missing" : "GOOGLE_CLIENT_ID is missing or does not end with .apps.googleusercontent.com"}.`;
}

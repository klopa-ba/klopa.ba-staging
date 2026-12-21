import "server-only";
import { headers } from "next/headers";
import { GOOGLE_BACK, googleKey } from "@/config/google";
import { Refused } from "./accounts";
import { auth } from "./auth";
import { allowed, visitorAddress } from "./limits";

/* "Continue with Google", only for customers:
   1. startGoogle gives the address of Google, and the browser goes there. A cookie remembers which browser started.
   2. Google sends the browser back to /api/auth/callback/google, which calls finishGoogle.
   The library checks the cookie, asks Google who it is, and signs the person in. Who may enter is decided in auth.ts (validateUserInfo). */

/** Gives the address of Google. `back` is the page where the person was. */
export async function startGoogle(back: string): Promise<string> {
  if (!googleKey()) throw new Refused("login.googleFailed");
  if (!(await allowed(`google:${await visitorAddress()}`, 30))) throw new Refused("error.tooMany");
  const { url } = await auth().api.signInSocial({ body: { provider: "google", callbackURL: back, errorCallbackURL: back, disableRedirect: true }, headers: await headers() });
  if (!url) throw new Refused("login.googleFailed");
  return url;
}

/** The person comes back from Google. Always answers with a page of ours; "?google=" tells the page what to say (AfterGoogle in SignIn.tsx). */
export async function finishGoogle(request: Request): Promise<Response> {
  const go = (page: string, result?: "ok" | "staff" | "failed", from?: Headers) => {
    const url = new URL(page, "http://page");
    for (const name of ["error", "error_description", "google"]) url.searchParams.delete(name);
    if (result) url.searchParams.set("google", result);
    const answer = new Headers({ Location: url.pathname + url.search, "Cache-Control": "no-store" });
    for (const cookie of from?.getSetCookie() ?? []) answer.append("Set-Cookie", cookie);
    return new Response(null, { status: 303, headers: answer });
  };
  if (!googleKey() || !(await allowed(`google-back:${await visitorAddress()}`, 30))) return go("/profile", "failed");

  const asked = new URL(request.url).searchParams, passed = new URLSearchParams();
  for (const name of ["code", "state", "error"]) if (asked.has(name)) passed.set(name, asked.get(name)!);
  const answer = await auth().handler(new Request(`http://localhost${GOOGLE_BACK}?${passed}`, { headers: request.headers }));

  const to = answer.headers.get("location");
  if (!to) return go("/profile", "failed", answer.headers);
  const url = new URL(to, "http://page"), error = url.searchParams.get("error");
  // Errors before we know who started (an old or foreign link) go to the library's own page, which we do not have.
  const page = url.pathname.startsWith("/api/") ? "/profile" : url.pathname + url.search;
  if (error === "access_denied") return go(page, undefined, answer.headers); // pressed "Cancel" at Google
  return go(page, !error ? "ok" : error === "staff" ? "staff" : "failed", answer.headers);
}

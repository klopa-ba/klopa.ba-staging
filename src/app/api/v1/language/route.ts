import { cookies } from "next/headers";
import { isLang, LANG_COOKIE } from "@/i18n/texts";

/** Saves the language and goes back to the same page. A plain form, so it also works before the page is fully loaded. */
export async function POST(request: Request) {
  const lang = (await request.formData()).get("lang");
  if (!isLang(lang)) return new Response("Unknown language.", { status: 400 });
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });

  const from = request.headers.get("referer");
  const page = from && URL.canParse(from) ? new URL(from) : null;
  // Only the path is used, and never "//other-site", so nobody can be sent to another website.
  const back = page ? `/${page.pathname.replace(/^\/+/, "")}${page.search}` : "/";
  return new Response(null, { status: 303, headers: { Location: back } });
}

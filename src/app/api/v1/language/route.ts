import { cookies } from "next/headers";
import { isMenuLang, MENU_LANG_COOKIE } from "@/core/languages";
import { isLang, LANG_COOKIE } from "@/i18n/texts";

/** Saves the language and goes back to the same page. German and Turkish are only for menus: the page around them is in English. A plain form, so it also works before the page is fully loaded. */
export async function POST(request: Request) {
  const lang = (await request.formData()).get("lang");
  if (!isLang(lang) && !isMenuLang(lang)) return new Response("Unknown language.", { status: 400 });
  const jar = await cookies(), keep = { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true } as const;
  jar.set(LANG_COOKIE, isLang(lang) ? lang : "en", keep);
  if (isMenuLang(lang)) jar.set(MENU_LANG_COOKIE, lang, keep);
  else jar.delete(MENU_LANG_COOKIE);

  const from = request.headers.get("referer");
  const page = from && URL.canParse(from) ? new URL(from) : null;
  // Only the path is used, and never "//other-site", so nobody can be sent to another website.
  const back = page ? `/${page.pathname.replace(/^\/+/, "")}${page.search}` : "/";
  return new Response(null, { status: 303, headers: { Location: back } });
}

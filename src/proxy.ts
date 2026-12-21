import { NextResponse, type NextRequest } from "next/server";
import { portalFor } from "@/config/portals";
import { isMenuLang, MENU_LANG_COOKIE } from "@/core/languages";
import { testAccess } from "@/core/test-access";
import { isLang, LANG_COOKIE } from "@/i18n/texts";

/**
 * Runs before every page. It asks for the test password, then opens the pages of the right portal:
 *   business.localhost:3000/menu  ->  src/app/[lang]/business/menu
 * The portal always comes from the address, so /admin on the public website is simply "not found".
 * This is only routing. Permissions are checked on the server for every request.
 */
export function proxy(request: NextRequest) {
  const access = testAccess(request.headers.get("authorization"), process.env);
  if (access === "not-configured") return new NextResponse("STAGING_PASSWORD is not set.", { status: 503 });
  if (access === "ask")
    return new NextResponse("Password needed.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Staging", charset="UTF-8"' },
    });

  const url = request.nextUrl.clone();
  if (url.pathname.startsWith("/api/")) return NextResponse.next();

  // The QR code of a language: "/shop/pizzeria-roma?lang=de". The choice is saved, then the page opens without it.
  const portal = portalFor(request.headers.get("host")), wanted = url.searchParams.get("lang");
  if (portal === "web" && request.method === "GET" && (isLang(wanted) || isMenuLang(wanted))) {
    url.searchParams.delete("lang");
    const back = NextResponse.redirect(new URL(url.pathname + url.search, `${url.protocol}//${request.headers.get("host") ?? url.host}`)), keep = { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true } as const;
    back.cookies.set(LANG_COOKIE, isLang(wanted) ? wanted : "en", keep);
    if (isMenuLang(wanted)) back.cookies.set(MENU_LANG_COOKIE, wanted, keep);
    else back.cookies.delete(MENU_LANG_COOKIE);
    return back;
  }

  const cookie = request.cookies.get(LANG_COOKIE)?.value;
  const lang = isLang(cookie) ? cookie : "bs";
  url.pathname = `/${lang}/${portal}${url.pathname === "/" ? "" : url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|logo.svg|icon.svg).*)"] };

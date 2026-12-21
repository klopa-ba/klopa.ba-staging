import "server-only";
import { cookies } from "next/headers";
import { MENU_LANG_COOKIE } from "@/core/languages";
import type { Lang } from "@/i18n/texts";
import { getPublicShop } from "./menu";

/** The shop as this guest reads it. German and Turkish count only while the page around the menu is in English. */
export const getGuestShop = async (slug: string, lang: Lang) => getPublicShop(slug, lang === "en" ? (await cookies()).get(MENU_LANG_COOKIE)?.value : undefined);

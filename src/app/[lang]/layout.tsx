import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BRAND } from "@/config/brand";
import { portalFor } from "@/config/portals";
import { isLang, LANGS, type Lang } from "@/i18n/texts";
import { getAdmin } from "@/server/access";
import { suggestionsAreOn } from "@/server/settings";
import "@/ui/look";
import { Suggest } from "@/ui/Suggest";

export const metadata: Metadata = { title: { default: BRAND.name, template: `%s · ${BRAND.name}` }, robots: { index: false, follow: false } };
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export default async function RootLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <html lang={lang}><body>{children}<div id="toast" role="status" popover="manual" /><Suspense fallback={null}><Suggestions lang={lang} /></Suspense></body></html>;
}

/** The light bulb for change suggestions, while Admin has it switched on. The page does not wait for it. */
async function Suggestions({ lang }: { lang: Lang }) {
  await connection();
  const isAdmin = portalFor((await headers()).get("host")) === "admin";
  if (!(await suggestionsAreOn())) return null;
  return <Suggest lang={lang} admin={isAdmin ? (await getAdmin())?.name : undefined} />;
}

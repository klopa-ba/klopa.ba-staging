import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { BRAND } from "@/config/brand";
import { isLang, LANGS } from "@/i18n/texts";
import "@/ui/look";

export const metadata: Metadata = { title: { default: BRAND.name, template: `%s · ${BRAND.name}` }, robots: { index: false, follow: false } };
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export default async function RootLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <html lang={lang}><body>{children}<div id="toast" role="status" popover="manual" /></body></html>;
}

import type { ReactNode } from "react";
import Link from "next/link";
import { BRAND } from "@/config/brand";
import { translator, type Lang } from "@/i18n/texts";
import { LanguageSwitch } from "./LanguageSwitch";

/** Header and page width that all three portals share. */
export function PortalFrame({ lang, label, nav, children }: { lang: Lang; label?: string; nav?: ReactNode; children: ReactNode }) {
  return (
    <>
      <p className="test-note">{translator(lang)("app.test")}</p>
      <header className="top">
        <Link href="/" className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG needs no image optimisation */}
          <img src={BRAND.logo} alt={BRAND.name} width={106} height={27} />
          {label && <span>{label}</span>}
        </Link>
        <LanguageSwitch lang={lang} />
      </header>
      {nav}
      <main className="page">{children}</main>
    </>
  );
}

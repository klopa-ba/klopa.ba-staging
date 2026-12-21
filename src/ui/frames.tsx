import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { isMenuLang, MENU_LANG_COOKIE } from "@/core/languages";
import { translator, type Lang } from "@/i18n/texts";
import { englishIsOn } from "@/server/settings";
import { CartLink } from "./CartLink";
import { Logo } from "./kit";
import { LanguageSwitch } from "./LanguageSwitch";

export const TestBar = ({ lang }: { lang: Lang }) => <div className="demo-bar"><span className="demo-examples">TEST</span><span>{translator(lang)("app.test")}</span></div>;

/** Asks the database whether English is switched on. The rest of the page does not wait for it. */
const Languages = ({ lang }: { lang: Lang }) => <Suspense fallback={<LanguageSwitch lang={lang} english />}><AskedLanguages lang={lang} /></Suspense>;
async function AskedLanguages({ lang }: { lang: Lang }) {
  await connection();
  return <LanguageSwitch lang={lang} english={await englishIsOn()} menuLang={isMenuLang((await cookies()).get(MENU_LANG_COOKIE)?.value)} />;
}

/** Page of the guest website: header, content and footer. `alone` is for a shop that is not in the search: nothing leads away from it. */
export function SiteFrame({ lang, alone, elsewhere, children }: { lang: Lang; alone?: boolean; elsewhere?: boolean | "reservations"; children: ReactNode }) {
  const t = translator(lang);
  if (alone) return <><TestBar lang={lang} /><header className="site-head"><div className="inner"><Logo /><span className="grow" /><CartLink lang={lang} /><Languages lang={lang} /></div></header><main>{children}</main></>;
  return (
    <>
      <TestBar lang={lang} />
      <header className="site-head"><div className="inner">
        <Link href="/" aria-label="Klopa"><Logo /></Link>
        <nav className="site-nav" aria-label={t("nav.main")}><Link href="/" className={elsewhere ? "" : "active"}>{t("app.home")}</Link><Link href="/reservations" className={elsewhere === "reservations" ? "active" : ""}>{t("book.mine")}</Link></nav>
        <span className="grow" /><CartLink lang={lang} /><Languages lang={lang} />
      </div></header>
      <main>{children}</main>
      <footer className="site-foot"><div className="inner"><span>{t("foot.text")}</span><Link className="link" href="/register">{t("foot.partner")}</Link></div></footer>
    </>
  );
}

/** Pages of Business and Admin before sign-in. */
export function SmallFrame({ lang, title, children }: { lang: Lang; title: string; children: ReactNode }) {
  return (
    <>
      <TestBar lang={lang} />
      <header className="site-head"><div className="inner"><Link href="/" aria-label="Klopa"><Logo /></Link><span className="grow" /><Languages lang={lang} /></div></header>
      <main><div className="page narrow"><header className="page-title"><h1>{title}</h1></header>{children}</div></main>
    </>
  );
}

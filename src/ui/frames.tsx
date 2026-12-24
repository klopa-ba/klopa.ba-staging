import { cookies } from "next/headers";
import { cache, Suspense, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { googleKey } from "@/config/google";
import { isMenuLang, MENU_LANG_COOKIE } from "@/core/languages";
import { fill, translator, type Lang } from "@/i18n/texts";
import { getCustomer } from "@/server/access";
import { readMyNews } from "@/server/customer-news";
import { myPulse } from "@/server/customer-orders";
import { englishIsOn } from "@/server/settings";
import { CartLink } from "./CartLink";
import { CartButton, CustomerMenu, LiveOrders, SaidOut, TabBar, type Tab } from "./HeadParts";
import { Icon } from "./Icon";
import { Count, Logo } from "./kit";
import { LanguageSwitch } from "./LanguageSwitch";
import { AfterGoogle, GoogleSwitch, SignInButton } from "./SignIn";

export const TestBar = ({ lang }: { lang: Lang }) => <div className="demo-bar"><span className="demo-examples">TEST</span><span>{translator(lang)("app.test")}</span></div>;

/** Asks the database whether English is switched on. The rest of the page does not wait for it. */
const Languages = ({ lang }: { lang: Lang }) => <Suspense fallback={<LanguageSwitch lang={lang} english />}><AskedLanguages lang={lang} /></Suspense>;
async function AskedLanguages({ lang }: { lang: Lang }) {
  await connection();
  return <LanguageSwitch lang={lang} english={await englishIsOn()} menuLang={isMenuLang((await cookies()).get(MENU_LANG_COOKIE)?.value)} />;
}

/** Who is looking at the page, for the head and the bar at the bottom. Asked once for each page. */
const readHead = cache(async () => {
  await connection();
  const me = await getCustomer();
  if (!me?.ready) return { me: null, half: me?.half, live: 0, version: "", news: 0 };
  const [pulse, news] = await Promise.all([myPulse(me.id), readMyNews(me)]);
  return { me: { id: me.id, name: me.name, email: me.email, photo: me.photo }, half: undefined, ...pulse, news: news.filter((n) => n.fresh).length };
});
async function Tools({ lang, at }: { lang: Lang; at?: Place }) {
  const t = translator(lang), { me, half, live, version, news } = await readHead(), n = at === "news" ? 0 : news, bell = n ? fill(t("feed.newN"), { n }) : t("feed.title");
  if (!me) return <SignInButton lang={lang} look="small light sign-in" icon half={half} />;
  return (
    <>
      <Link href="/notifications" className={`icon-btn bell ${at === "news" ? "active" : ""}`} aria-label={bell} title={bell} aria-current={at === "news" ? "page" : undefined}><Icon name="bell" /><Count n={n} /></Link>
      <CustomerMenu lang={lang} me={me} />
      {live > 0 && <LiveOrders version={version} />}
    </>
  );
}
async function Tabs({ lang, at }: { lang: Lang; at?: Tab }) {
  const { me, live } = await readHead();
  return <TabBar lang={lang} at={at} live={live} guest={!me} />;
}
async function BackFromGoogle({ lang }: { lang: Lang }) {
  const { me, half } = await readHead();
  return <AfterGoogle lang={lang} half={half} name={me?.name} />;
}
async function ProfileWord({ lang }: { lang: Lang }) {
  return translator(lang)((await readHead()).me ? "nav.profile" : "guest.signIn");
}

type Place = Tab | "news";
type Frame = { lang: Lang; alone?: boolean; at?: Place; children: ReactNode };
const NAV = [["home", "/", "nav.home"], ["orders", "/orders", "orders.mine"], ["favorites", "/favorites", "nav.favorites"], ["profile", "/profile", "nav.profile"]] as const;

/** Page of the guest website: head, content, footer and the bar at the bottom of a phone. `alone` is for a shop that is not in the search: nothing leads away from it. */
export function SiteFrame(props: Frame) {
  const google = googleKey() !== null;
  return <GoogleSwitch on={google}><Site {...props} />{google && <Suspense fallback={null}><BackFromGoogle lang={props.lang} /></Suspense>}</GoogleSwitch>;
}
function Site({ lang, alone, at, children }: Frame) {
  const t = translator(lang), tab = at === "news" ? undefined : at;
  if (alone) return <><TestBar lang={lang} /><header className="site-head"><div className="inner"><Logo /><span className="grow" /><CartLink lang={lang} /><Languages lang={lang} /></div></header><main>{children}</main></>;
  return (
    <>
      <TestBar lang={lang} />
      <header className="site-head"><div className="inner">
        <Link href="/" aria-label="Klopa"><Logo /></Link>
        <nav className="site-nav" aria-label={t("nav.main")}>{NAV.map(([id, href, text]) => <Link key={id} href={href} className={id === at ? "active" : ""} aria-current={id === at ? "page" : undefined}>{id === "profile" ? <Suspense fallback={t(text)}><ProfileWord lang={lang} /></Suspense> : t(text)}</Link>)}</nav>
        <span className="grow" /><Languages lang={lang} /><Suspense fallback={null}><Tools lang={lang} at={at} /></Suspense><CartButton lang={lang} />
      </div></header>
      <main>{children}</main>
      <footer className="site-foot"><div className="inner"><span>{t("foot.cash")}</span><Link className="link" href="/help">{t("foot.help")}</Link><Link className="link" href="/register">{t("foot.partner")}</Link></div></footer>
      <Suspense fallback={<TabBar lang={lang} at={tab} live={0} guest />}><Tabs lang={lang} at={tab} /></Suspense>
      <SaidOut lang={lang} />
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

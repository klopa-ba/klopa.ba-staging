"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { markMySeenAction, signOutCustomerAction } from "@/server/actions";
import { AccountMenu } from "./AccountMenu";
import { useAction } from "./ActionButton";
import { clearCart, countOf, useCart } from "./cart";
import { Icon, type IconName } from "./Icon";
import { Count } from "./kit";
import { toast } from "./toast";

/* The parts of the head of the guest website that need the browser. */

export type Tab = "home" | "orders" | "cart" | "favorites" | "profile";
const SAY = "klopa-say";
const cartHref = (cart: { slug: string } | null) => (cart ? `/cart?shop=${cart.slug}` : "/cart");

/** The bar at the bottom of a phone. */
export function TabBar({ lang, at, live, guest }: { lang: Lang; at?: Tab; live: number; guest: boolean }) {
  const t = translator(lang), cart = useCart();
  const tabs: [Tab, string, IconName, TextKey, number][] = [["home", "/", "home", "nav.home", 0], ["orders", "/orders", "receipt", "nav.ordersShort", live], ["cart", cartHref(cart), "cart", "nav.cart", countOf(cart)], ["favorites", "/favorites", "heart", "nav.favorites", 0], ["profile", "/profile", "user", guest ? "guest.signIn" : "nav.profile", 0]];
  return <nav className="tabbar" aria-label={t("nav.main")}>{tabs.map(([id, href, icon, text, n]) => <Link key={id} href={href} className={id === at ? "active" : ""} aria-current={id === at ? "page" : undefined}><Icon name={icon} /><span>{t(text)}</span><Count n={n} /></Link>)}</nav>;
}
/** The cart in the head on a computer. */
export function CartButton({ lang }: { lang: Lang }) {
  const cart = useCart(), n = countOf(cart);
  return <Link className="btn small cart-link" href={cartHref(cart)}><Icon name="cart" />{translator(lang)("nav.cart")}{n > 0 && ` (${n})`}</Link>;
}

/** Signing out also empties the cart, because the next person may use the same device. */
export function useSignOut(lang: Lang) {
  const [run, busy] = useAction(lang);
  return [() => { clearCart(); try { sessionStorage.setItem(SAY, "1"); } catch { /* only the message is missing then */ } run(signOutCustomerAction, {}); }, busy] as const;
}
export function CustomerMenu({ lang, me }: { lang: Lang; me: { id: string; name: string; email: string; photo: string | null } }) {
  const t = translator(lang), [leave, busy] = useSignOut(lang);
  return (
    <AccountMenu label={fill(t("account.menu"), { n: me.name })} name={me.name} photo={me.photo} seed={me.id} look="on" sub={<><span className="signed">{t("account.on")}</span><br />{me.email}</>}>
      <Link href="/profile"><Icon name="user" />{t("nav.profile")}</Link>
      <Link href="/orders"><Icon name="receipt" />{t("orders.mine")}</Link>
      <button type="button" disabled={busy} onClick={leave}><Icon name="out" />{t("guest.signOut")}</button>
    </AccountMenu>
  );
}

const EVERY = 10_000;
/** While an order is going on, the page looks for news by itself and draws itself again. */
export function LiveOrders({ version }: { version: string }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.hidden || document.querySelector("#modal[open]")) return; // an open window keeps its text
      const answer = await fetch("/api/v1/me", { cache: "no-store" }).catch(() => null);
      if (answer && (answer.status === 403 || (answer.ok && (await answer.json()).version !== version))) router.refresh();
    }, EVERY);
    return () => clearInterval(timer);
  }, [version, router]);
  return null;
}
/** Says "signed out" after the full load that follows it. */
export function SaidOut({ lang }: { lang: Lang }) {
  useEffect(() => {
    try { if (sessionStorage.getItem(SAY)) { sessionStorage.removeItem(SAY); toast(translator(lang)("guest.out")); } } catch { /* storage is switched off */ }
  }, [lang]);
  return null;
}
/** The bell is quiet after the page with notifications was opened. */
export function MySeen() {
  useEffect(() => { void markMySeenAction(); }, []);
  return null;
}

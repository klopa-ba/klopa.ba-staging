"use client";
import { useState } from "react";
import Link from "next/link";
import { formatMoney } from "@/core/menu";
import { priceLine, type Group, type Line } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import type { Dish } from "@/server/menu";
import { Confirm } from "./ActionButton";
import { addToCart, countOf, useCart } from "./cart";
import { DishWindow } from "./DishWindow";
import { toast } from "./toast";

export type Seller = { slug: string; name: string; color: string; groups: Group[];
  /** At a table after scanning its code, or for delivery and pickup. Empty: the guest can only look. */
  how: "tables" | "online" | "" };

/** The window of a dish for a guest. At a table, for delivery and for pickup the dish goes into the cart. */
export function GuestDish({ lang, shop, dish, onClose }: { lang: Lang; shop: Seller; dish: Dish; onClose: () => void }) {
  const t = translator(lang), cart = useCart(), [waiting, setWaiting] = useState<Line>();
  const put = (line: Line) => { addToCart(shop.slug, shop.name, line); toast(t("cart.added")); onClose(); };
  return (
    <>
      <DishWindow lang={lang} dish={dish} groups={shop.groups} color={shop.color} onClose={onClose} order={shop.how ? { onPut: (line) => (cart && cart.slug !== shop.slug ? setWaiting(line) : put(line)) } : undefined} />
      {waiting && cart && <Confirm lang={lang} title={t("cart.switchTitle")} text={fill(t("cart.switchText"), { a: cart.shop, b: shop.name })} yes={t("cart.switchYes")} look="" onYes={() => put(waiting)} onClose={() => setWaiting(undefined)} />}
    </>
  );
}

/** The button at the bottom of the menu that opens the cart. */
export function CartBar({ lang, shop, dishes }: { lang: Lang; shop: Seller; dishes: Dish[] }) {
  const cart = useCart();
  if (!shop.how || cart?.slug !== shop.slug) return null;
  const total = cart.lines.reduce((n, l) => n + (priceLine(l, dishes.find((d) => d.id === l.dish), shop.groups)?.unit ?? 0) * l.qty, 0);
  return <><div className="cart-space" /><Link className="btn cart-bar" href={`/cart?shop=${shop.slug}`}><span>{translator(lang)("cart.title")} ({countOf(cart)})</span><span className="num">{formatMoney(total)}</span></Link></>;
}

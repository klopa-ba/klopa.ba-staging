"use client";
import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import { countOf, useCart } from "./cart";
import { Icon } from "./Icon";
import { Count } from "./kit";

/** The cart in the head of a shop that stands alone, only while something is in it. */
export function CartLink({ lang }: { lang: Lang }) {
  const cart = useCart(), n = countOf(cart), name = `${translator(lang)("cart.open")} (${n})`;
  return cart ? <Link className="icon-btn bell" href={`/cart?shop=${cart.slug}`} aria-label={name} title={name}><Icon name="cart" /><Count n={n} /></Link> : null;
}

"use client";
import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import { countOf, useCart } from "./cart";
import { Icon } from "./Icon";
import { Count } from "./kit";

/** The cart in the head of the page, only while something is in it. */
export function CartLink({ lang }: { lang: Lang }) {
  const n = countOf(useCart()), name = `${translator(lang)("cart.open")} (${n})`;
  return n ? <Link className="icon-btn bell" href="/cart" aria-label={name} title={name}><Icon name="cart" /><Count n={n} /></Link> : null;
}

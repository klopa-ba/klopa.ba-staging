import type { ReactNode } from "react";
import Link from "next/link";
import { Photo } from "./Photo";

type Shop = { name: string; address: string; city: string; color: string; logo_text: string };

export function ShopCard({ shop, href, cover, children }: { shop: Shop; href?: string; cover?: string | null; children?: ReactNode }) {
  return (
    <li className={cover ? "card with-cover" : "card"}>
      {cover && <Photo id={cover} size="small" alt="" className="cover" />}
      <span className="shop-logo" style={{ background: shop.color }} aria-hidden="true">{shop.logo_text}</span>
      <div>
        <h2>{href ? <Link href={href} className="link">{shop.name}</Link> : shop.name}</h2>
        <p className="muted">{shop.address}, {shop.city}</p>
        {children}
      </div>
    </li>
  );
}

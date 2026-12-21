import type { ReactNode } from "react";
import Link from "next/link";

type Shop = { name: string; address: string; city: string; color: string; logo_text: string };

export function ShopCard({ shop, href, children }: { shop: Shop; href?: string; children?: ReactNode }) {
  return (
    <li className="card">
      <span className="shop-logo" style={{ background: shop.color }} aria-hidden="true">{shop.logo_text}</span>
      <div>
        <h2>{href ? <Link href={href} className="link">{shop.name}</Link> : shop.name}</h2>
        <p className="muted">{shop.address}, {shop.city}</p>
        {children}
      </div>
    </li>
  );
}

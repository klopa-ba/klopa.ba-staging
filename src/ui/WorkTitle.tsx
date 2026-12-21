"use client";
import { createContext, useContext, type ReactNode } from "react";

const Inside = createContext(false);

/** Admin shows the pages of a shop below the name of the shop. Their headings are then one level smaller. */
export const ShopEmbed = ({ children }: { children: ReactNode }) => <Inside value={true}><div className="shop-embed">{children}</div></Inside>;

export function WorkTitle({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  const Heading = useContext(Inside) ? "h2" : "h1";
  return <header className="work-title"><div><Heading>{title}</Heading>{sub && <p>{sub}</p>}</div><div className="row wrap">{children}</div></header>;
}

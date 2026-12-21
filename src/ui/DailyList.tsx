"use client";
import { useState } from "react";
import type { Lang } from "@/i18n/texts";
import type { Dish } from "@/server/menu";
import { DishCard } from "./MenuView";
import { CartBar, GuestDish, type Seller } from "./OrderToTable";

/** Today's offer on its own page. */
export function DailyList({ lang, dishes, all, shop }: { lang: Lang; dishes: Dish[]; all: Dish[]; shop: Seller }) {
  const [open, setOpen] = useState<Dish>();
  return (
    <>
      <div className="menu-list daily-list">{dishes.map((d) => <DishCard key={d.id} lang={lang} dish={d} add={Boolean(shop.how)} onOpen={() => setOpen(d)} />)}</div>
      {open && <GuestDish lang={lang} shop={shop} dish={open} onClose={() => setOpen(undefined)} />}
      <CartBar lang={lang} shop={shop} dishes={all} />
    </>
  );
}

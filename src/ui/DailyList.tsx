"use client";
import { useState } from "react";
import type { Lang } from "@/i18n/texts";
import type { Dish } from "@/server/menu";
import { DishCard, DishWindow } from "./MenuView";

/** Today's offer on its own page. */
export function DailyList({ lang, dishes, color }: { lang: Lang; dishes: Dish[]; color: string }) {
  const [open, setOpen] = useState<Dish>();
  return (
    <>
      <div className="menu-list daily-list">{dishes.map((d) => <DishCard key={d.id} lang={lang} dish={d} onOpen={() => setOpen(d)} />)}</div>
      {open && <DishWindow lang={lang} dish={open} color={color} onClose={() => setOpen(undefined)} />}
    </>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { plain } from "@/core/menu";
import { fill, translator, type Lang } from "@/i18n/texts";
import type { Dish, Menu } from "@/server/menu";
import { Art, Icon } from "./Icon";
import { Empty, LabelPills, Pill, Price, say, Thumb } from "./kit";
import { Modal } from "./Modal";
import { Photo } from "./Photo";

type Props = { lang: Lang; menu: Menu; id: string; color: string; daily: Dish[]; day: string; dailyLink: string };

/** The menu for guests, with search in both languages, today's offer and the recommended dishes. */
export function MenuView({ lang, id, menu, color, daily, day, dailyLink }: Props) {
  const t = translator(lang), [text, setText] = useState(""), [open, setOpen] = useState<Dish>(), find = plain(text.trim()), nav = useRef<HTMLElement>(null);
  const fits = (d: Dish) => plain([d.name_bs, d.name_en, d.description_bs, d.description_en, d.highlight_bs, d.highlight_en].join(" ")).includes(find);
  const shown = menu.map((c) => ({ ...c, dishes: find ? c.dishes.filter(fits) : c.dishes })).filter((c) => c.dishes.length), today = find ? daily.filter(fits) : daily;
  const picks = find ? [] : menu.flatMap((c) => c.dishes).filter((d) => d.recommended && d.available), ids = shown.map((c) => c.id).join();
  const [at, setAt] = useState(menu[0]?.id);

  // Marks the category that is on the screen now.
  useEffect(() => {
    const spy = new IntersectionObserver((entries) => {
      const hit = entries.find((e) => e.isIntersecting), id = hit?.target.id.slice(4);
      if (!id) return;
      setAt(id);
      const button = nav.current?.querySelector<HTMLElement>(`[data-id="${id}"]`);
      if (button) nav.current!.scrollTo({ left: button.offsetLeft - 40, behavior: "smooth" });
    }, { rootMargin: "-90px 0px -70% 0px" });
    for (const id of ids.split(",").filter(Boolean)) spy.observe(document.getElementById(`cat-${id}`)!);
    return () => spy.disconnect();
  }, [ids]);

  const cards = (dishes: Dish[]) => <div className="menu-list">{dishes.map((d) => <DishCard key={d.id} lang={lang} dish={d} onOpen={() => setOpen(d)} />)}</div>;
  if (!menu.length && !daily.length) return <Empty title={t("menu.soonTitle")} text={t("menu.soonText")} />;
  return (
    <div id={id} className="profile-menu">
      <label className="dish-search"><Icon name="search" /><span className="sr-only">{t("menu.searchGuest")}</span><input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("menu.searchGuest")} autoComplete="off" /></label>
      {today.length > 0 && <section className="panel daily-box"><div className="panel-head"><div><h2>{t("daily.title")}</h2><p>{day}</p></div><Link className="link" href={dailyLink}>{t("daily.open")}</Link></div>{cards(today)}</section>}
      {picks.length > 0 && (
        <section className="picks-box"><h2>{t("menu.recommendedTitle")}</h2><div className="picks">{picks.map((d) => (
          <button key={d.id} type="button" className="pick" onClick={() => setOpen(d)}><span className="pick-art" style={{ background: color }}>{d.photo ? <Photo id={d.photo} size="small" alt="" /> : <Art spec={d.art} />}</span><strong>{say(lang, d)}</strong><LabelPills dish={d} lang={lang} /><span className="price num"><Price dish={d} lang={lang} /></span></button>
        ))}</div></section>
      )}
      {shown.length > 0 && <nav ref={nav} className="cat-nav" aria-label={t("shop.menu")}>{shown.map((c) => <button key={c.id} type="button" data-id={c.id} className={`chip ${c.id === at ? "active" : ""}`} onClick={() => document.getElementById(`cat-${c.id}`)?.scrollIntoView({ behavior: "smooth" })}>{say(lang, c)}</button>)}</nav>}
      {shown.map((c) => <section key={c.id} className="menu-section" id={`cat-${c.id}`}><h2>{say(lang, c)}</h2>{cards(c.dishes)}</section>)}
      {!shown.length && !today.length && <Empty title={t("menu.nothing")} text={fill(t("menu.nothingText"), { n: text })}><button type="button" className="btn light" onClick={() => setText("")}>{t("menu.clearSearch")}</button></Empty>}
      <p className="muted sm">{t("menu.allergyNote")}</p>
      {open && <DishWindow lang={lang} dish={open} color={color} onClose={() => setOpen(undefined)} />}
    </div>
  );
}

export function DishCard({ lang, dish: d, onOpen }: { lang: Lang; dish: Dish; onOpen: () => void }) {
  const text = lang === "en" ? d.description_en || d.description_bs : d.description_bs;
  return (
    <button type="button" className="menu-item" disabled={!d.available} onClick={onOpen}>
      <Thumb dish={d} />
      <span className="grow"><h3>{say(lang, d)}</h3><LabelPills dish={d} lang={lang} /><p>{text}</p><span className="price num"><Price dish={d} lang={lang} /></span>{!d.available && <> <Pill tone="red">{translator(lang)("menu.sold")}</Pill></>}</span>
    </button>
  );
}

/** Everything about one dish. */
export function DishWindow({ lang, dish: d, color, onClose }: { lang: Lang; dish: Dish; color: string; onClose: () => void }) {
  const t = translator(lang), text = lang === "en" ? d.description_en || d.description_bs : d.description_bs;
  return (
    <Modal lang={lang} title={say(lang, d)} onClose={onClose}>
      <div className="stack">
        <div className="item-art" style={{ background: color }}>{d.photo ? <Photo id={d.photo} size="large" alt={say(lang, d)} /> : <Art spec={d.art} />}</div>
        <LabelPills dish={d} lang={lang} />
        <strong className="price"><Price dish={d} lang={lang} /></strong>
        {text && <p>{text}</p>}
        {d.allergens.length > 0 && <p className="notice">{t("menu.allergens")}: {d.allergens.map((a) => t(`allergen.${a}`)).join(", ")}</p>}
      </div>
    </Modal>
  );
}

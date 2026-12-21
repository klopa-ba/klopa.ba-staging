"use client";
import { useRef, useState } from "react";
import { formatMoney, plain } from "@/core/menu";
import { translator, type Lang } from "@/i18n/texts";
import type { Dish, Menu } from "@/server/menu";
import { Photo } from "./Photo";

/** The menu for guests, with search in both languages. */
export function MenuView({ lang, menu }: { lang: Lang; menu: Menu }) {
  const t = translator(lang), [text, setText] = useState(""), find = plain(text.trim());
  const name = (x: { name_bs: string; name_en: string }) => (lang === "en" ? x.name_en || x.name_bs : x.name_bs);
  const fits = (d: Dish) => plain([d.name_bs, d.name_en, d.description_bs, d.description_en].join(" ")).includes(find);
  const shown = menu.map((c) => ({ ...c, dishes: find ? c.dishes.filter(fits) : c.dishes })).filter((c) => c.dishes.length);
  const recommended = find ? [] : menu.flatMap((c) => c.dishes).filter((d) => d.recommended && d.available);
  if (!menu.length) return <p className="box">{t("menu.none")}</p>;
  return (
    <>
      <label className="field"><span>{t("menu.search")}</span><input type="search" value={text} onChange={(e) => setText(e.target.value)} /></label>
      {!find && <nav className="chips" aria-label={t("shop.menu")}>{shown.map((c) => <a key={c.id} href={`#c-${c.id}`}>{name(c)}</a>)}</nav>}
      {recommended.length > 0 && <Part title={t("menu.recommendedTitle")} dishes={recommended} lang={lang} />}
      {shown.map((c) => <Part key={c.id} id={`c-${c.id}`} title={name(c)} dishes={c.dishes} lang={lang} />)}
      {!shown.length && <p className="box" role="status">{t("menu.nothing")}</p>}
      <p className="muted">{t("menu.allergyNote")}</p>
    </>
  );
}

function Part({ id, title, dishes, lang }: { id?: string; title: string; dishes: Dish[]; lang: Lang }) {
  return (
    <section id={id} className="box menu-part">
      <h2>{title}</h2>
      {/* Only the real place of a dish gets an address, not its copy under "Recommended". */}
      <ul>{dishes.map((d) => <DishRow key={d.id} id={id && `d-${d.id}`} dish={d} lang={lang} />)}</ul>
    </section>
  );
}

function DishRow({ id, dish: d, lang }: { id?: string; dish: Dish; lang: Lang }) {
  const t = translator(lang), big = useRef<HTMLDialogElement>(null), [opened, setOpened] = useState(false);
  const name = lang === "en" ? d.name_en || d.name_bs : d.name_bs, description = lang === "en" ? d.description_en || d.description_bs : d.description_bs;
  const about = (
    <>
      {description && <p>{description}</p>}
      {(d.labels.length > 0 || !d.available) && (
        <ul className="pills">
          {!d.available && <li className="stop">{t("menu.sold")}</li>}
          {d.labels.map((l) => <li key={l}>{t(`label.${l}`)}</li>)}
        </ul>
      )}
      {d.allergens.length > 0 && <small>{t("menu.allergens")}: {d.allergens.map((a) => t(`allergen.${a}`).toLowerCase()).join(", ")}</small>}
    </>
  );
  return (
    <li id={id} className={d.available ? "dish" : "dish sold"}>
      {d.photo && (
        <button type="button" className="thumb" aria-label={`${t("photo.show")}: ${name}`} onClick={() => { setOpened(true); big.current?.showModal(); }}>
          <Photo id={d.photo} size="small" alt="" />
        </button>
      )}
      <div><h3>{name}</h3>{about}</div>
      <span className="price">{formatMoney(d.price)}</span>
      {d.photo && (
        <dialog ref={big} className="dish-window" aria-label={name} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
          <div>
            {opened && <Photo id={d.photo} size="large" alt={name} />}
            <h3>{name}</h3>
            {about}
            <p className="price">{formatMoney(d.price)}</p>
            <button type="button" className="button quiet" onClick={() => big.current?.close()}>{t("photo.close")}</button>
          </div>
        </dialog>
      )}
    </li>
  );
}

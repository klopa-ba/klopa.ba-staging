"use client";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { DIETS, ROWS, type Find } from "@/core/find";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { Chip } from "./Chip";
import { Art, Icon } from "./Icon";
import { SERVICE_ICON } from "./kit";
import { Modal } from "./Modal";

type Tile = { id: string; text: string; art: string; hint?: string };
type Props = { lang: Lang; find: Find; text: string; count: number; towns: { id: string; name: string }[]; types: Tile[]; foods: Tile[]; services: string[];
  /** Filters that Admin switched off. */
  off: string[]; children: ReactNode };

const rememberTown = (town: string) => { document.cookie = `klopa_town=${encodeURIComponent(town || "all")}; path=/; max-age=31536000; samesite=lax`; };

/** The search of the home page with its two rows of categories and the filters. Every choice is in the web address. The children are the shops. */
export function HomeSearch({ lang, find: saved, text, count, towns, types, foods, services, off, children }: Props) {
  const t = translator(lang), router = useRouter(), [busy, start] = useTransition(), [find, show] = useOptimistic(saved), [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(text), wait = useRef<ReturnType<typeof setTimeout>>(undefined);

  function go(change: Partial<Find>, words = typed) {
    const next = { ...find, ...change }, params = new URLSearchParams(), q = words.trim();
    if (q) params.set("q", q);
    if (next.town !== saved.town) rememberTown(next.town);
    params.set("town", next.town || "all");
    for (const row of ["types", "foods", "services"] as const) for (const id of next[row]) params.append(ROWS[row], id);
    for (const d of next.diets) params.set(d, "on");
    if (next.open) params.set("open", "on");
    clearTimeout(wait.current);
    start(() => { show(next); router.replace(`/?${params}`, { scroll: false }); });
  }
  const flip = <K extends "types" | "foods" | "services" | "diets">(key: K, id: string) => go({ [key]: (find[key] as string[]).includes(id) ? find[key].filter((x) => x !== id) : [...find[key], id] });
  const clear = () => { setTyped(""); go({ types: [], foods: [], services: [], diets: [], open: false }, ""); };
  const diets = DIETS.filter((d) => !off.includes(d)), chosen = find.services.length + find.diets.length + Number(find.open);

  const openChip = !off.includes("open") && <Chip on={find.open} icon="clock" onClick={() => go({ open: !find.open })}>{t("home.open")}</Chip>;
  const serviceChips = services.map((s) => <Chip key={s} on={find.services.includes(s)} icon={SERVICE_ICON[s]} onClick={() => flip("services", s)}>{t(`service.${s}` as TextKey)}</Chip>);
  const dietList = (list: readonly (typeof DIETS)[number][]) => list.map((d) => ({ id: d, on: find.diets.includes(d), text: t(`label.${d}`) }));

  return (
    <>
      <section className="hero">
        <h1>{t("home.title")}</h1><p>{t("home.sub")}</p>
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); go({}); document.getElementById("venues")?.scrollIntoView({ behavior: "smooth" }); }}>
          <label><Icon name="search" /><span className="sr-only">{t("home.search")}</span><input name="q" value={typed} maxLength={60} placeholder={t("home.example")} autoComplete="off" onChange={(e) => { const words = e.target.value; setTyped(words); clearTimeout(wait.current); wait.current = setTimeout(() => go({}, words), 300); }} /></label>
          <label><Icon name="pin" /><span className="sr-only">{t("admin.city")}</span><select value={find.town} onChange={(e) => go({ town: e.target.value })}><option value="">{t("home.allTowns")}</option>{towns.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <button type="submit" className="btn">{t("home.find")}</button>
        </form>
        <div className="hero-art"><Art spec="mixed" /></div>
      </section>
      {types.length > 0 && <Row kind="types" label={t("home.types")} lang={lang}>{types.map((x) => { const on = find.types.includes(x.id); return <button key={x.id} type="button" className={`type-pill ${on ? "active" : ""}`} aria-pressed={on} onClick={() => flip("types", x.id)}><Art spec={x.art} />{x.text}</button>; })}</Row>}
      {foods.length > 0 && <Row kind="foods" label={t("home.foods")} lang={lang}>{foods.map((x) => { const on = find.foods.includes(x.id); return <button key={x.id} type="button" className={`food-tile ${on ? "active" : ""}`} title={x.hint} aria-pressed={on} onClick={() => flip("foods", x.id)}><i><Art spec={x.art} /></i><span>{x.text}</span></button>; })}</Row>}
      <div className="filters">
        <button type="button" className={`chip filter-open ${chosen ? "active" : ""}`} onClick={() => setOpen(true)}><Icon name="filter" />{t("home.filters")}{chosen > 0 && ` (${chosen})`}</button>
        {openChip}{serviceChips}{dietList(find.diets).map((d) => <Chip key={d.id} on icon="x" onClick={() => flip("diets", d.id)}>{d.text}</Chip>)}
      </div>
      <div className="town-lead"><div className="filters" role="group" aria-label={t("home.pickTown")}><Chip on={!find.town} onClick={() => go({ town: "" })}>{t("home.allTowns")}</Chip>{towns.map((x) => <Chip key={x.id} on={find.town === x.id} icon="pin" onClick={() => go({ town: x.id })}>{x.name}</Chip>)}</div></div>
      <div id="venues" aria-busy={busy}>{children}</div>
      {open && (
        <Modal lang={lang} title={t("home.filters")} onClose={() => setOpen(false)}>
          <div className="stack filter-window">
            {openChip && <fieldset className="stack tight"><legend className="label">{t("home.quick")}</legend><div className="chips">{openChip}</div></fieldset>}
            <fieldset className="stack tight"><legend className="label">{t("shops.services")}</legend><p className="sm muted">{t("home.servicesHint")}</p><div className="chips">{serviceChips}</div></fieldset>
            {diets.length > 0 && <fieldset className="stack tight"><legend className="label">{t("home.diet")}</legend><p className="sm muted">{t("home.dietHint")}</p><div className="chips">{dietList(diets).map((d) => <Chip key={d.id} on={d.on} onClick={() => flip("diets", d.id)}>{d.text}</Chip>)}</div></fieldset>}
            <div className="modal-foot"><button type="button" className="btn light" onClick={clear}>{t("home.clear")}</button><button type="button" className="btn" onClick={() => { setOpen(false); document.getElementById("venues")?.scrollIntoView({ behavior: "smooth" }); }}>{count ? fill(t("home.show"), { n: plural(lang, count, "shops") }) : t("home.nothing")}</button></div>
          </div>
        </Modal>
      )}
    </>
  );
}

/** One row of categories that slides sideways. The arrows are there only when it does not fit. */
function Row({ kind, label, lang, children }: { kind: "types" | "foods"; label: string; lang: Lang; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null), [fits, setFits] = useState(true), t = translator(lang);
  useEffect(() => {
    const look = new ResizeObserver(() => { if (row.current) setFits(row.current.scrollWidth <= row.current.clientWidth); });
    look.observe(row.current!);
    return () => look.disconnect();
  }, [children]);
  return (
    <div className={`food-nav ${kind} ${fits ? "fits" : ""}`}>
      <div ref={row} className={kind === "types" ? "type-row" : "food-row"} role="group" aria-label={label}>{children}</div>
      <span className="slide-arrows">{[-1, 1].map((to) => <button key={to} type="button" className="icon-btn" aria-label={`${t(to < 0 ? "app.back" : "home.next")}: ${label}`} onClick={() => row.current!.scrollBy({ left: to * row.current!.clientWidth * 0.8, behavior: "smooth" })}>{to < 0 ? "‹" : "›"}</button>)}</span>
    </div>
  );
}

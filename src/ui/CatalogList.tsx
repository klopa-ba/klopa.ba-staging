"use client";
import { useState } from "react";
import type { ListKind } from "@/core/admin-input";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { deleteEntryAction, moveEntryAction, saveEntryAction, switchEntryAction } from "@/server/actions";
import type { Catalog } from "@/server/catalog";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { DRAWINGS } from "./drawings";
import { Field, Select, TextField } from "./Field";
import { Art, Icon } from "./Icon";
import { say, WorkTitle } from "./kit";
import { Modal } from "./Modal";
import { toast } from "./toast";
import { Toggle } from "./Toggle";

type City = Catalog["cities"][number];
type Type = Catalog["types"][number];
type Food = Catalog["foods"][number];
type Cuisine = Catalog["cuisines"][number];
type Entry = { kind: "cities"; x?: City } | { kind: "types"; x?: Type } | { kind: "foods"; x?: Food } | { kind: "cuisines"; x?: Cuisine };
type Props = { lang: Lang; kind: ListKind; catalog: Catalog; children: React.ReactNode };

/** One of the lists that guests and shops choose from. The children are the tabs. */
export function CatalogList({ lang, kind, catalog, children }: Props) {
  const t = translator(lang), [open, setOpen] = useState<Entry>(), { foods } = catalog;
  const list = kind === "cities" ? catalog.cities.map((x) => ({ kind, x }) as const) : kind === "types" ? catalog.types.map((x) => ({ kind, x }) as const) : kind === "foods" ? catalog.foods.map((x) => ({ kind, x }) as const) : catalog.cuisines.map((x) => ({ kind, x }) as const);
  const nameOf = (e: Entry) => (e.kind === "cities" ? e.x!.name : say(lang, e.x!));
  const about = (e: Entry) => {
    if (e.kind === "foods") return lang === "en" ? e.x!.hint_en || e.x!.hint_bs : e.x!.hint_bs;
    if (e.kind === "types") return `${t("cat.suggests")}: ${e.x!.foods.includes("*") ? t("cat.all").toLowerCase() : foods.filter((f) => e.x!.foods.includes(f.id)).map((f) => say(lang, f)).join(", ") || t("cat.nothing")}`;
    return "";
  };
  return (
    <>
      <WorkTitle title={t("cat.title")} sub={t(`cat.sub.${kind}`)}><button type="button" className="btn" onClick={() => setOpen({ kind } as Entry)}><Icon name="plus" />{t(`cat.add.${kind}`)}</button></WorkTitle>
      {children}
      <section className="panel cat-list">
        {list.map((e, i) => {
          const x = e.x, name = nameOf(e), text = about(e), used = plural(lang, x.used, "shops");
          return (
            <div key={x.id} className={`cat-line ${x.active ? "" : "off"}`}>
              {(e.kind === "types" || e.kind === "foods") && <span className="thumb sm"><Art spec={e.x.art} /></span>}
              <div className="grow">
                <strong>{name}</strong>{e.kind !== "cities" && <> <span className="muted">{lang === "en" ? e.x.name_bs : e.x.name_en}</span></>}<br />
                <small>{used}{e.kind !== "cities" && <>, <code>{x.id}</code></>}</small>{text && <p className="sm">{text}</p>}
              </div>
              <div className="cat-tools">
                <Toggle lang={lang} action={switchEntryAction} fields={{ kind, id: x.id }} on={x.active} name={`${name}: ${t("cat.visible")}`} yes="cat.visible" no="cat.hidden" />
                <span className="row nowrap">
                  {kind !== "cities" && ([[-1, "up"], [1, "down"]] as const).map(([step, icon]) => list[i + step]
                    ? <ActionButton key={icon} lang={lang} action={moveEntryAction} fields={{ kind, id: x.id, step: String(step) }} label={`cat.${icon}`} about={name} icon={icon} small />
                    : <button key={icon} type="button" className="icon-btn" disabled aria-label={`${t(`cat.${icon}`)}: ${name}`}><Icon name={icon} /></button>)}
                  <button type="button" className="icon-btn" aria-label={`${t("cat.edit")}: ${name}`} title={`${t("cat.edit")}: ${name}`} onClick={() => setOpen(e)}><Icon name="edit" /></button>
                  {x.used > 0 && (kind === "cities" || kind === "types")
                    ? <button type="button" className="icon-btn" aria-label={`${t("cat.delete")}: ${name}`} title={`${t("cat.delete")}: ${name}`} onClick={() => toast(fill(t("cat.inUseN"), { n: used }), true)}><Icon name="trash" /></button>
                    : <ActionButton lang={lang} action={deleteEntryAction} fields={{ kind, id: x.id }} label="cat.delete" about={name} icon="trash" small said="done.deleted" ask={{ title: `${t("cat.delete")}: ${name}`, text: x.used ? fill(t(kind === "foods" ? "cat.deleteFood" : "cat.deleteCuisine"), { n: name, v: used }) : name }} />}
                </span>
              </div>
            </div>
          );
        })}
      </section>
      {open && <Modal lang={lang} title={open.x ? `${t("cat.edit")}: ${nameOf(open)}` : t(`cat.add.${kind}`)} onClose={() => setOpen(undefined)}><EntryForm lang={lang} entry={open} foods={foods} onClose={() => setOpen(undefined)} /></Modal>}
    </>
  );
}

function EntryForm({ lang, entry: e, foods, onClose }: { lang: Lang; entry: Entry; foods: Food[]; onClose: () => void }) {
  const t = translator(lang), [art, setArt] = useState(e.kind === "cities" || e.kind === "cuisines" ? "" : e.x?.art ?? "mixed"), [all, setAll] = useState(e.kind === "types" && Boolean(e.x?.foods.includes("*")));
  const drawings = DRAWINGS.some(([a]) => a === art) ? DRAWINGS : [[art, art, art] as const, ...DRAWINGS];
  return (
    <ActionForm lang={lang} action={saveEntryAction} button="shop.save" keep onDone={onClose} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
      <input type="hidden" name="kind" value={e.kind} />{e.x && <input type="hidden" name="id" value={e.x.id} />}
      {e.kind === "cities" ? <Field label={t("cat.name")} name="name" defaultValue={e.x?.name} minLength={2} maxLength={40} /> : (
        <div className="field-row">
          <Field label={t(e.kind === "types" ? "cat.oneBs" : "cat.nameBs")} hint={e.kind === "types" ? t("cat.oneHint") : undefined} name="name" defaultValue={e.x?.name_bs} minLength={2} maxLength={60} />
          <Field label={t(e.kind === "types" ? "cat.oneEn" : "cat.nameEn")} name="name_en" defaultValue={e.x?.name_en} maxLength={60} required={false} />
        </div>
      )}
      {e.kind === "types" && (
        <div className="field-row">
          <Field label={t("cat.manyBs")} hint={t("cat.manyHint")} name="many_bs" defaultValue={e.x?.many_bs} maxLength={60} required={false} />
          <Field label={t("cat.manyEn")} name="many_en" defaultValue={e.x?.many_en} maxLength={60} required={false} />
        </div>
      )}
      {(e.kind === "types" || e.kind === "foods") && (
        <div className="row nowrap"><span className="thumb"><Art spec={art} /></span><div className="grow"><Select label={t("menu.drawing")} name="art" value={art} onChange={(x) => setArt(x.target.value)}>{drawings.map(([a, bs, en]) => <option key={a} value={a}>{lang === "en" ? en : bs}</option>)}</Select></div></div>
      )}
      {e.kind === "foods" && (
        <>
          <TextField label={t("cat.hintBs")} name="hint_bs" defaultValue={e.x?.hint_bs} maxLength={160} rows={2} />
          <TextField label={t("cat.hintEn")} name="hint_en" defaultValue={e.x?.hint_en} maxLength={160} rows={2} />
          <p className="sm muted">{t("cat.foodHint")}</p>
        </>
      )}
      {e.kind === "types" && (
        <fieldset className="stack tight">
          <legend className="label">{t("cat.suggestFor")}</legend>
          <p className="sm muted">{t("cat.suggestHint")}</p>
          <label className="check"><input type="checkbox" name="all" checked={all} onChange={(x) => setAll(x.target.checked)} /><strong>{t("cat.all")}</strong></label>
          {!all && <div className="check-grid">{foods.map((f) => <label key={f.id} className="check"><input type="checkbox" name="foods" value={f.id} defaultChecked={e.x?.foods.includes(f.id)} />{say(lang, f)}</label>)}</div>}
        </fieldset>
      )}
      {e.x && e.kind !== "cities" && <p className="sm muted">{t("cat.key")}: <code>{e.x.id}</code></p>}
    </ActionForm>
  );
}

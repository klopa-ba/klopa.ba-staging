"use client";
import { useOptimistic, useState, useTransition } from "react";
import { plain } from "@/core/menu";
import type { Group } from "@/core/orders";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { deleteCategoryAction, deleteDishAction, discardDraftAction, moveCategoryAction, publishDraftAction, restoreMenuAction, saveCategoryAction, setAvailableAction, setRecommendedAction, startDraftAction } from "@/server/actions";
import type { Dish, Menu } from "@/server/menu";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { DishForm } from "./DishForm";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Empty, LabelPills, Pill, Price, say, Thumb, WorkTitle } from "./kit";
import { Modal } from "./Modal";
import { Options } from "./Options";
import { toast } from "./toast";

type Category = Menu[number];
type Props = { lang: Lang; branch: string; manages: boolean; draft: boolean; previous: boolean; menu: Menu; groups: Group[]; foods: { id: string; name_bs: string; name_en: string }[]; limits: Record<string, number> };
type Open = { what: "category"; category?: Category } | { what: "dish"; dish?: Dish; category?: string } | { what: "options" } | { what: "preview" };

/** The menu page of a shop. The owner and manager edit everything, everybody else only marks what is sold out. */
export function MenuEditor({ lang, branch, manages, draft, previous, menu, groups, foods, limits }: Props) {
  const t = translator(lang), [text, setText] = useState(""), [open, setOpen] = useState<Open>(), find = plain(text.trim()), close = () => setOpen(undefined);
  const all = menu.flatMap((c) => c.dishes), off = all.filter((d) => !d.available).length;
  const newDish = (category?: string) => (menu.length ? setOpen({ what: "dish", category }) : toast(t("menu.categoryFirst")));
  const shown = menu.map((c) => ({ c, dishes: find ? c.dishes.filter((d) => plain(`${d.name_bs} ${d.name_en}`).includes(find)) : c.dishes })).filter((x) => !find || x.dishes.length);
  return (
    <>
      {manages && all.length + menu.length > 0 && (
        <div className="row wrap mix-links">
          {draft ? (
            <>
              <p className="notice amber">{t("draft.editing")}</p>
              <button type="button" className="btn light small" onClick={() => setOpen({ what: "preview" })}>{t("draft.preview")}</button>
              <ActionButton lang={lang} action={discardDraftAction} fields={{ branch }} label="draft.discard" look="light small" ask={{ title: t("draft.discard"), text: t("draft.discardAsk") }} />
              <ActionButton lang={lang} action={publishDraftAction} fields={{ branch }} label="draft.publish" look="green small" ask={{ title: t("draft.publish"), text: t("draft.publishAsk"), look: "green" }} said="draft.published" />
            </>
          ) : (
            <>
              <ActionButton lang={lang} action={startDraftAction} fields={{ branch }} label="draft.start" look="light small" />
              {previous && <ActionButton lang={lang} action={restoreMenuAction} fields={{ branch }} label="draft.restore" look="light small" ask={{ title: t("draft.restore"), text: t("draft.restoreAsk"), look: "" }} />}
            </>
          )}
        </div>
      )}
      <WorkTitle title={t("shop.menu")} sub={`${plural(lang, all.length, "dishes")}${off ? `, ${fill(t("menu.offN"), { n: off })}` : ""}`}>
        {manages && <><button type="button" className="btn light" onClick={() => setOpen({ what: "options" })}>{t("opt.title")}</button><button type="button" className="btn light" onClick={() => setOpen({ what: "category" })}>{t("menu.newCategory")}</button><button type="button" className="btn" onClick={() => newDish()}><Icon name="plus" />{t("menu.newDish")}</button></>}
      </WorkTitle>
      <div className="filter-bar"><input className="input grow" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("menu.search")} aria-label={t("menu.search")} /></div>
      <div className="stack">
        {shown.map(({ c, dishes }, i) => (
          <section key={c.id} className="panel">
            <div className="panel-head">
              <h2>{say(lang, c)} <span className="muted sm">{dishes.length}</span></h2>
              {manages && (
                <div className="row" style={{ gap: 6 }}>
                  {!find && i > 0 && <ActionButton lang={lang} action={moveCategoryAction} fields={{ branch, id: c.id, step: "-1" }} label="menu.up" about={say(lang, c)} icon="up" small />}
                  {!find && i < shown.length - 1 && <ActionButton lang={lang} action={moveCategoryAction} fields={{ branch, id: c.id, step: "1" }} label="menu.down" about={say(lang, c)} icon="down" small />}
                  <IconButton icon="edit" label={`${t("menu.editCategory")}: ${say(lang, c)}`} onClick={() => setOpen({ what: "category", category: c })} />
                  {c.dishes.length ? <IconButton icon="trash" label={`${t("menu.deleteCategory")}: ${say(lang, c)}`} onClick={() => toast(fill(t("menu.categoryNotEmpty"), { n: plural(lang, c.dishes.length, "dishes") }))} />
                    : <ActionButton lang={lang} action={deleteCategoryAction} fields={{ branch, id: c.id }} label="menu.deleteCategory" about={say(lang, c)} icon="trash" small ask={{ title: t("menu.deleteCategory"), text: say(lang, c) }} said="done.deleted" />}
                  <IconButton icon="plus" label={`${t("menu.newDish")}: ${say(lang, c)}`} onClick={() => newDish(c.id)} />
                </div>
              )}
            </div>
            {dishes.map((d) => <Row key={d.id} lang={lang} branch={branch} dish={d} manages={manages} draft={draft} onEdit={() => setOpen({ what: "dish", dish: d })} />)}
            {!dishes.length && <p className="muted sm">{t("menu.emptyCategory")}</p>}
          </section>
        ))}
        {find && !shown.length && <p className="muted">{t("menu.nothing")}</p>}
        {!menu.length && <Empty title={t("menu.none")} text={manages ? t("menu.noneText") : ""} pic="bread">{manages && <button type="button" className="btn" onClick={() => setOpen({ what: "category" })}>{t("menu.newCategory")}</button>}</Empty>}
      </div>

      {open?.what === "category" && (
        <Modal lang={lang} title={t(open.category ? "menu.editCategory" : "menu.newCategory")} onClose={close}>
          <ActionForm lang={lang} action={saveCategoryAction} button="shop.save" onDone={close} keep beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            <input type="hidden" name="branch" value={branch} />{open.category && <input type="hidden" name="id" value={open.category.id} />}
            <div className="field-row">
              <Field label={t("menu.nameBs")} name="name" defaultValue={open.category?.name_bs} minLength={2} maxLength={60} />
              <Field label={t("menu.nameEn")} name="name_en" defaultValue={open.category?.name_en} maxLength={60} required={false} />
            </div>
          </ActionForm>
        </Modal>
      )}
      {open?.what === "dish" && <DishForm lang={lang} branch={branch} dish={open.dish} category={open.category} menu={menu} groups={groups} foods={foods} draft={draft} limit={open.dish && limits[open.dish.original_id ?? open.dish.id]} onClose={close} />}
      {open?.what === "options" && <Options lang={lang} branch={branch} groups={groups} dishes={all} onClose={close} />}
      {open?.what === "preview" && (
        <Modal lang={lang} title={t("draft.preview")} sub={t("draft.previewText")} onClose={close}>
          {menu.filter((c) => c.dishes.length).map((c) => (
            <section key={c.id} className="stack">
              <h3>{say(lang, c)}</h3>
              {c.dishes.map((d) => (
                <div key={d.id} className="list-line">
                  <Thumb dish={d} />
                  <div className="grow"><b>{say(lang, d)}</b> <LabelPills dish={d} lang={lang} /><p>{lang === "en" ? d.description_en || d.description_bs : d.description_bs}</p><small>{d.allergens.map((a) => t(`allergen.${a}`)).join(", ")}</small></div>
                  {d.available ? <span className="num"><Price dish={d} lang={lang} /></span> : <Pill tone="red">{t("menu.sold")}</Pill>}
                </div>
              ))}
            </section>
          ))}
        </Modal>
      )}
    </>
  );
}

const IconButton = ({ icon, label, onClick }: { icon: "edit" | "trash" | "plus"; label: string; onClick: () => void }) => <button type="button" className="icon-btn" aria-label={label} title={label} onClick={onClick}><Icon name={icon} /></button>;

function Row({ lang, branch, dish: d, manages, draft, onEdit }: { lang: Lang; branch: string; dish: Dish; manages: boolean; draft: boolean; onEdit: () => void }) {
  const t = translator(lang), name = say(lang, d), description = lang === "en" ? d.description_en || d.description_bs : d.description_bs;
  return (
    <div className={`menu-row ${d.available ? "" : "off"}`}>
      <Thumb dish={d} small />
      <div className="grow"><strong>{name}</strong> <LabelPills dish={d} lang={lang} /><br /><small>{description}</small></div>
      <strong className="num"><Price dish={d} lang={lang} /></strong>
      {manages && <ActionButton lang={lang} action={setRecommendedAction} fields={{ branch, id: d.id, recommended: String(!d.recommended) }} label={d.recommended ? "menu.unpick" : "menu.pick"} about={name} icon="star" fill={d.recommended} small look={d.recommended ? "on" : ""} said={d.recommended ? "menu.unpicked" : "menu.picked"} />}
      {/* "Sold out" is about today, so it is never part of a draft. A dish that is new in the draft cannot be sold out yet. */}
      {draft && !d.original_id ? <Pill tone="blue">{t("draft.new")}</Pill> : <Available lang={lang} id={d.original_id ?? d.id} name={name} available={d.available} />}
      {manages && (
        <>
          <IconButton icon="edit" label={`${t("menu.editDish")}: ${name}`} onClick={onEdit} />
          <ActionButton lang={lang} action={deleteDishAction} fields={{ branch, id: d.id }} label="menu.deleteDish" about={name} icon="trash" small ask={{ title: `${t("menu.deleteDish")}?`, text: `${name}. ${t(draft ? "draft.deleteAsk" : "menu.deleteAsk")}` }} said="done.deleted" />
        </>
      )}
    </div>
  );
}

/** The switch "Available". Everybody who works in the shop can use it. */
export function Available({ lang, id, name, available }: { lang: Lang; id: string; name: string; available: boolean }) {
  const t = translator(lang), [on, setOn] = useOptimistic(available), [busy, start] = useTransition();
  const change = () => start(async () => {
    const next = !on, data = new FormData();
    setOn(next);
    data.set("id", id);
    data.set("available", String(next));
    const { error } = await setAvailableAction({}, data);
    toast(error ? t(error) : fill(t(next ? "menu.nowOn" : "menu.nowOff"), { n: name }), Boolean(error));
  });
  return <label className="toggle"><input type="checkbox" role="switch" checked={on} disabled={busy} onChange={change} aria-label={`${name}: ${t("menu.available")}`} /><i /><span>{t(on ? "menu.available" : "menu.sold")}</span></label>;
}

"use client";
import { useEffect, useId, useState } from "react";
import { WEEK } from "@/core/hours";
import { ALLERGENS, formatAmount, formatMoney, LABELS } from "@/core/menu";
import type { Group } from "@/core/orders";
import { translator, type Lang } from "@/i18n/texts";
import { saveDailyAction, saveDishAction } from "@/server/actions";
import type { Dish, Menu } from "@/server/menu";
import { ActionForm } from "./ActionForm";
import { Checks } from "./Checks";
import { DRAWINGS } from "./drawings";
import { Field, Select, TextField } from "./Field";
import { say, Thumb } from "./kit";
import { Modal } from "./Modal";
import { addPhoto } from "./shrink";

type Name = { id: string; name_bs: string; name_en: string };
type Props = { lang: Lang; branch: string; dish?: Dish; menu: Menu; groups: Group[]; onClose: () => void } &
  ({ daily?: undefined; category?: string; foods: Name[]; limit?: number; draft: boolean } | { daily: number[] });

/** The window for one dish of the menu, or with `daily` for one of the daily offer. */
export function DishForm(props: Props) {
  const { lang, branch, dish, menu, groups, onClose } = props, t = translator(lang), id = useId();
  const [copy, setCopy] = useState<Dish>(), start = dish ?? copy; // a daily dish can begin as a copy of a dish from the menu
  const [art, setArt] = useState(dish?.art ?? "mixed"), [photo, setPhoto] = useState(dish?.photo ?? null), [file, setFile] = useState<{ file: File; url: string }>();
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);
  const drawings = DRAWINGS.some(([a]) => a === art) ? DRAWINGS : [[art, art, art] as const, ...DRAWINGS];

  async function prepare(data: FormData) {
    if (!file) return;
    try {
      await addPhoto(data, file.file, "dish");
    } catch {
      return "error.photo" as const;
    }
  }

  return (
    <Modal lang={lang} title={t(props.daily ? (dish ? "daily.edit" : "daily.add") : dish ? "menu.editDish" : "menu.newDish")} onClose={onClose}>
      <ActionForm lang={lang} action={props.daily ? saveDailyAction : saveDishAction} button="shop.save" prepare={prepare} onDone={onClose} keep
        beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <input type="hidden" name="branch" value={branch} />
        {dish && <input type="hidden" name="id" value={dish.id} />}
        {dish?.photo && !photo && !file && <input type="hidden" name="no_photo" value="1" />}
        {props.daily && !dish && (
          <Select label={t("daily.from")} value={copy?.id ?? ""} onChange={(e) => { const from = menu.flatMap((c) => c.dishes).find((d) => d.id === e.target.value); setCopy(from); setArt(from?.art ?? "mixed"); }}>
            <option value="">{t("menu.newDish")}</option>
            {menu.map((c) => <optgroup key={c.id} label={say(lang, c)}>{c.dishes.map((d) => <option key={d.id} value={d.id}>{say(lang, d)} ({formatMoney(d.price)})</option>)}</optgroup>)}
          </Select>
        )}
        <div className="row top">
          {/* eslint-disable-next-line @next/next/no-img-element -- a picture from this device, not sent yet */}
          {file ? <span className="thumb"><img src={file.url} alt="" /></span> : <Thumb dish={{ photo, art }} />}
          <div className="stack tight grow">
            <label className="label" htmlFor={id}>{t("photo.title")}</label>
            <input id={id} type="file" accept="image/*" onChange={(e) => { const chosen = e.target.files?.[0]; setFile(chosen && { file: chosen, url: URL.createObjectURL(chosen) }); }} />
            {(photo || file) && <button type="button" className="link" style={{ justifySelf: "start" }} onClick={() => { setPhoto(null); setFile(undefined); (document.getElementById(id) as HTMLInputElement).value = ""; }}>{t("photo.delete")}</button>}
            <div className="field">
              <select name="art" aria-label={t("menu.drawing")} value={art} onChange={(e) => setArt(e.target.value)}>{drawings.map(([a, bs, en]) => <option key={a} value={a}>{lang === "en" ? en : bs}</option>)}</select>
              <small>{t("menu.photoHint")}{!props.daily && props.draft && dish?.original_id ? ` ${t("draft.photo")}` : ""}</small>
            </div>
          </div>
        </div>
        {/* The key fills the fields again after choosing a dish to copy. */}
        <div key={start?.id} className="form">
          <div className="field-row">
            <Field label={t("menu.nameBs")} name="name" defaultValue={start?.name_bs} minLength={2} maxLength={80} />
            <Field label={t("menu.nameEn")} name="name_en" defaultValue={start?.name_en} maxLength={80} required={false} />
          </div>
          {props.daily ? (
            <>
              <Field label={t("daily.price")} name="price" inputMode="decimal" placeholder="12,50" defaultValue={start && formatAmount(start.price)} maxLength={6} />
              <Checks label={t("daily.days")} name="weekdays" chosen={(dish?.weekdays ?? props.daily).map(String)} options={WEEK.map((d) => ({ id: String(d), text: t(`day.${d}`) }))} />
            </>
          ) : (
            <>
              <div className="field-row">
                <Select label={t("menu.category")} name="category" defaultValue={dish?.category_id ?? props.category}>{menu.map((c) => <option key={c.id} value={c.id}>{say(lang, c)}</option>)}</Select>
                <Select label={t("menu.food")} name="food" defaultValue={!dish || dish.food_auto ? "" : dish.food_id ?? "-"}>
                  <option value="">{t("menu.foodAuto")}</option>{props.foods.map((f) => <option key={f.id} value={f.id}>{say(lang, f)}</option>)}<option value="-">{t("menu.foodNone")}</option>
                </Select>
              </div>
              <div className="field-row">
                <Field label={t("menu.price")} name="price" inputMode="decimal" placeholder="12,50" defaultValue={dish && formatAmount(dish.price)} maxLength={6} />
                <Field label={t("menu.oldPrice")} hint={props.limit ? `${t("menu.oldPriceHint")} ${formatMoney(props.limit)}.` : t("menu.oldPriceNew")} name="old_price" inputMode="decimal" defaultValue={dish?.old_price ? formatAmount(dish.old_price) : ""} maxLength={6} required={false} disabled={!props.limit} />
                {!props.limit && <input type="hidden" name="old_price" value="" />}
              </div>
            </>
          )}
          <TextField label={t("shop.description_bs")} name="description_bs" defaultValue={start?.description_bs} maxLength={400} />
          <Field label={t("shop.description_en")} name="description_en" defaultValue={start?.description_en} maxLength={400} required={false} />
          <Checks label={t("menu.labels")} name="labels" chosen={start?.labels} options={LABELS.map((l) => ({ id: l, text: t(`label.${l}`) }))} />
          <div className="field-row">
            <Field label={t("menu.highlight")} hint={t("menu.highlightHint")} name="highlight" defaultValue={start?.highlight_bs} maxLength={30} required={false} />
            <Field label={t("menu.highlightEn")} name="highlight_en" defaultValue={start?.highlight_en} maxLength={30} required={false} />
          </div>
          {groups.length > 0 && <Checks label={t("opt.title")} name="groups" chosen={start?.groups} options={groups.map((g) => ({ id: g.id, text: say(lang, g) }))} />}
          <TextField label={t("opt.parts")} hint={t("opt.partsHint")} name="parts" rows={3} defaultValue={start?.parts.map((p) => [p.name_bs, p.name_en].filter(Boolean).join(" | ")).join("\n")} />
          <Checks label={t("menu.allergens")} name="allergens" chosen={start?.allergens} options={ALLERGENS.map((a) => ({ id: a, text: t(`allergen.${a}`) }))} />
          {!props.daily && <div className="checks"><label className="check"><input type="checkbox" name="recommended" defaultChecked={dish?.recommended} />{t("menu.recommended")}</label></div>}
        </div>
      </ActionForm>
    </Modal>
  );
}

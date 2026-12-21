"use client";
import { useState } from "react";
import { fill, translator, type Lang } from "@/i18n/texts";
import { saveKindsAction } from "@/server/actions";
import type { Kinds } from "@/server/manage-shops";
import { ActionForm } from "./ActionForm";
import { Checks } from "./Checks";
import { Icon } from "./Icon";
import { say } from "./kit";
import { toast } from "./toast";

/** Types, food, cuisines and halal of a shop. Guests find the shop by them. */
export function KindsForm({ lang, branch, kinds: k }: { lang: Lang; branch: string; kinds: Kinds }) {
  const t = translator(lang), [types, setTypes] = useState(k.own.types), [foods, setFoods] = useState(k.own.foods);
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  /** Suggestions of the chosen types. They never limit what a shop can tick. */
  function suggest() {
    const wanted = k.types.filter((x) => types.includes(x.id)).flatMap((x) => x.foods);
    setFoods([...new Set([...foods, ...k.foods.filter((f) => wanted.includes("*") || wanted.includes(f.id)).map((f) => f.id)])]);
    toast(t("kinds.suggested"));
  }
  return (
    <ActionForm lang={lang} action={saveKindsAction} button="shop.save" keep className="stack">
      <input type="hidden" name="branch" value={branch} />
      <fieldset className="stack tight">
        <legend className="label">{t("cat.types")}</legend><p className="sm muted">{t("kinds.typesHint")}</p>
        <div className="check-grid">{k.types.map((x) => <label key={x.id} className="check"><input type="checkbox" name="types" value={x.id} checked={types.includes(x.id)} onChange={() => setTypes(flip(types, x.id))} />{say(lang, x)}</label>)}</div>
      </fieldset>
      <fieldset className="stack tight">
        <legend className="label">{t("cat.foods")}</legend><p className="sm muted">{t("kinds.foodHint")}</p>
        <div className="check-grid">{k.foods.map((f) => { const n = k.onMenu[f.id] ?? 0; return <label key={f.id} className="check" title={lang === "en" ? f.hint_en || f.hint_bs : f.hint_bs}><input type="checkbox" name="foods" value={f.id} checked={n > 0 || foods.includes(f.id)} disabled={n > 0} onChange={() => setFoods(flip(foods, f.id))} />{say(lang, f)}{n > 0 && <small>{fill(t("kinds.onMenu"), { n })}</small>}</label>; })}</div>
        <div><button type="button" className="btn light small" onClick={suggest}><Icon name="check" />{t("kinds.suggest")}</button></div>
      </fieldset>
      <Checks label={t("cat.cuisines")} name="cuisines" look="grid" chosen={k.own.cuisines} options={k.cuisines.map((x) => ({ id: x.id, text: say(lang, x) }))} />
      <div className="stack tight"><label className="check"><input type="checkbox" name="halal" defaultChecked={k.halal} />{t("home.halal")}</label><p className="sm muted">{t("kinds.halalHint")}</p></div>
    </ActionForm>
  );
}

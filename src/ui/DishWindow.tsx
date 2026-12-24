"use client";
import { useState } from "react";
import { formatMoney } from "@/core/menu";
import { groupsOf, MOST, priceLine, type Group, type Line } from "@/core/orders";
import { translator, type Lang } from "@/i18n/texts";
import type { Dish } from "@/server/menu";
import { Art } from "./Icon";
import { LabelPills, Pill, Price, say } from "./kit";
import { Modal } from "./Modal";
import { Photo } from "./Photo";

type Props = { lang: Lang; dish: Dish; groups: Group[]; color: string; onClose: () => void;
  /** Without this the window only shows the dish. */
  order?: { line?: Line; staff?: boolean; onPut: (line: Line) => void } };

/** Everything about one dish. At a table, and for the staff, the guest's choices go into an order here. */
export function DishWindow({ lang, dish: d, groups, color, order, onClose }: Props) {
  const t = translator(lang), text = lang === "en" ? d.description_en || d.description_bs : d.description_bs, mine = groupsOf(d, groups), old = order?.line, most = order?.staff ? MOST.staff : MOST.guest;
  const [choices, setChoices] = useState<Record<string, string[]>>(() => Object.fromEntries(mine.map((g) => {
    const kept = (old?.choices[g.id] ?? []).filter((id) => g.choices.some((c) => c.id === id));
    return [g.id, kept.length || g.kind === "multi" ? kept : [g.choices[0].id]];
  })));
  const [without, setWithout] = useState(() => (old?.without ?? []).filter((id) => d.parts.some((p) => p.id === id))), [note, setNote] = useState(old?.note ?? ""), [qty, setQty] = useState(old?.qty ?? 1);
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const unit = priceLine({ choices, without }, { ...d, available: true }, groups)?.unit ?? d.price;
  const about = (
    <>
      {!order?.staff && <div className="item-art" style={{ background: color }}>{d.photo ? <Photo id={d.photo} size="large" alt={say(lang, d)} /> : <Art spec={d.art} />}</div>}
      <LabelPills dish={d} lang={lang} />
      <strong className="price"><Price dish={d} lang={lang} /></strong>
      {text && <p>{text}</p>}
      {d.allergens.length > 0 && <p className="notice">{t("menu.allergens")}: {d.allergens.map((a) => t(`allergen.${a}`)).join(", ")}</p>}
    </>
  );
  if (!order)
    return (
      <Modal lang={lang} title={say(lang, d)} onClose={onClose}>
        <div className="stack">
          {about}
          {mine.map((g) => <section key={g.id}><h3>{say(lang, g)}</h3>{g.choices.map((c) => <div key={c.id} className="row between"><span>{say(lang, c)}</span><b className="num">{g.kind === "single" ? formatMoney(d.price + c.price) : c.price ? `+${formatMoney(c.price)}` : t("dish.free")}</b></div>)}</section>)}
        </div>
      </Modal>
    );
  return (
    <Modal lang={lang} title={say(lang, d)} onClose={onClose}>
      <form method="post" className="form" onSubmit={(e) => { e.preventDefault(); order.onPut({ dish: d.id, qty, choices, without, note: note.trim() }); }}>
        {about}
        {mine.map((g) => (
          <fieldset key={g.id} className="option-group">
            <legend>{say(lang, g)} <Pill>{t(g.kind === "single" ? "dish.required" : "dish.optional")}</Pill></legend>
            {g.choices.map((c) => (
              <label key={c.id} className="option">
                <input type={g.kind === "single" ? "radio" : "checkbox"} name={g.id} checked={choices[g.id].includes(c.id)} onChange={() => setChoices({ ...choices, [g.id]: g.kind === "single" ? [c.id] : flip(choices[g.id], c.id) })} />
                <span className="grow">{say(lang, c)}</span>{c.price > 0 && <span className="num muted">+{formatMoney(c.price)}</span>}
              </label>
            ))}
          </fieldset>
        ))}
        {d.parts.length > 0 && (
          <fieldset className="option-group">
            <legend>{t("dish.leaveOut")} <Pill>{t("dish.optional")}</Pill></legend>
            <div className="leave-out">{d.parts.map((p) => <label key={p.id} className="chip"><input type="checkbox" checked={without.includes(p.id)} onChange={() => setWithout(flip(without, p.id))} />{t("dish.no")} {say(lang, p)}</label>)}</div>
          </fieldset>
        )}
        <div className="field"><label htmlFor="dish-note">{t("dish.note")}</label><textarea id="dish-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} placeholder={t("dish.notePh")} /></div>
        <div className="buy-bar">
          <div className="stepper big">
            <button type="button" aria-label={t("dish.less")} onClick={() => setQty(Math.max(1, qty - 1))}>−</button><b aria-live="polite">{qty}</b><button type="button" aria-label={t("dish.more")} onClick={() => setQty(Math.min(most, qty + 1))}>+</button>
          </div>
          <button type="submit" className="btn grow">{t(old ? "dish.save" : "dish.add")} <span className="num">{formatMoney(unit * qty)}</span></button>
        </div>
      </form>
    </Modal>
  );
}

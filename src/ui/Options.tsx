"use client";
import { useState } from "react";
import { formatAmount, formatMoney } from "@/core/menu";
import type { Group } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import { deleteGroupAction, saveGroupAction } from "@/server/actions";
import type { Dish } from "@/server/menu";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { say } from "./kit";
import { Modal } from "./Modal";

/** The window with sizes, sauces and extras of a shop. */
export function Options({ lang, branch, groups, dishes, onClose }: { lang: Lang; branch: string; groups: Group[]; dishes: Dish[]; onClose: () => void }) {
  const t = translator(lang), [edit, setEdit] = useState<Group | "new">(), old = edit === "new" ? undefined : edit;
  if (edit)
    return (
      <Modal key="edit" lang={lang} title={t(old ? "opt.edit" : "opt.add")} onClose={() => setEdit(undefined)}>
        <ActionForm lang={lang} action={saveGroupAction} button="shop.save" keep onDone={() => setEdit(undefined)} beside={<button type="button" className="btn light" onClick={() => setEdit(undefined)}>{t("app.back")}</button>}>
          <input type="hidden" name="branch" value={branch} />{old && <input type="hidden" name="id" value={old.id} />}
          <div className="field-row"><Field label={t("menu.nameBs")} name="name" defaultValue={old?.name_bs} minLength={2} maxLength={60} /><Field label={t("menu.nameEn")} name="name_en" defaultValue={old?.name_en} maxLength={60} required={false} /></div>
          <Select label={t("opt.type")} name="kind" defaultValue={old?.kind}><option value="single">{t("opt.single")}</option><option value="multi">{t("opt.multi")}</option></Select>
          <TextField label={t("opt.choices")} hint={t("opt.choicesHint")} name="choices" rows={6} required defaultValue={old?.choices.map((c) => [c.name_bs, c.name_en, formatAmount(c.price)].join(" | ")).join("\n")} />
        </ActionForm>
      </Modal>
    );
  return (
    <Modal key="list" lang={lang} title={t("opt.title")} sub={t("opt.sub")} onClose={onClose}>
      <div>
        {groups.map((g) => {
          const used = dishes.filter((d) => d.groups.includes(g.id)).length;
          return (
            <div key={g.id} className="list-line">
              <span className="grow"><strong>{say(lang, g)}</strong> <small>{t(`opt.${g.kind}`)}</small><br /><small>{g.choices.map((c) => `${say(lang, c)}${c.price ? ` +${formatMoney(c.price)}` : ""}`).join(", ")}</small><br /><small className="muted">{fill(t("opt.usedN"), { n: used })}</small></span>
              <button type="button" className="icon-btn" aria-label={`${t("opt.edit")}: ${say(lang, g)}`} title={t("opt.edit")} onClick={() => setEdit(g)}><Icon name="edit" /></button>
              <ActionButton lang={lang} action={deleteGroupAction} fields={{ branch, id: g.id }} label="opt.delete" about={say(lang, g)} icon="trash" small ask={{ title: `${t("opt.delete")}?`, text: `${say(lang, g)}. ${t("opt.deleteText")}` }} said="done.deleted" />
            </div>
          );
        })}
        {!groups.length && <p className="muted">{t("opt.none")}</p>}
      </div>
      <button type="button" className="btn" onClick={() => setEdit("new")}><Icon name="plus" />{t("opt.add")}</button>
    </Modal>
  );
}

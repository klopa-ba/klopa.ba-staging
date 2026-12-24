"use client";
import { useState, type ReactNode } from "react";
import { WEEK } from "@/core/hours";
import { formatMoney } from "@/core/menu";
import type { Group } from "@/core/orders";
import { translator, type Lang } from "@/i18n/texts";
import { deleteDishAction } from "@/server/actions";
import type { Dish, Menu } from "@/server/menu";
import { ActionButton } from "./ActionButton";
import { DishForm } from "./DishForm";
import { Icon } from "./Icon";
import { Pill, say, Thumb, WorkTitle } from "./kit";
import { Available } from "./MenuEditor";

type Props = { lang: Lang; branch: string; manages: boolean; today: number; daily: Dish[]; menu: Menu; groups: Group[]; children: ReactNode };

/** Dishes for chosen weekdays, day by day. The children are the card with the link. */
export function DailyEditor({ lang, branch, manages, today, daily, menu, groups, children }: Props) {
  const t = translator(lang), [open, setOpen] = useState<{ dish?: Dish; days: number[] }>();
  return (
    <>
      <WorkTitle title={t("daily.title")} sub={t("daily.text")}>{manages && <button type="button" className="btn" onClick={() => setOpen({ days: [1, 2, 3, 4, 5] })}><Icon name="plus" />{t("daily.add")}</button>}</WorkTitle>
      <div className="grid-2 wide-left">
        <div className="stack days">
          {WEEK.map((day) => {
            const dishes = daily.filter((d) => d.weekdays!.includes(day)), name = t(`day.${day}`);
            return (
              <section key={day} className="panel">
                <div className="panel-head">
                  <h2>{name} {day === today && <Pill tone="green">{t("daily.today")}</Pill>}</h2>
                  {manages && <button type="button" className="icon-btn" aria-label={`${t("daily.add")}: ${name}`} title={`${t("daily.add")}: ${name}`} onClick={() => setOpen({ days: [day] })}><Icon name="plus" /></button>}
                </div>
                {dishes.map((d) => {
                  const text = lang === "en" ? d.description_en || d.description_bs : d.description_bs;
                  return (
                    <div key={d.id} className="list-line wrap">
                      <Thumb dish={d} small />
                      <span className="grow"><strong>{say(lang, d)}</strong>{text && <><br /><small>{text}</small></>}</span>
                      <b className="num">{formatMoney(d.price)}</b>
                      {day === today && <Available lang={lang} id={d.id} name={say(lang, d)} available={d.available} />}
                      {manages && (
                        <>
                          <button type="button" className="icon-btn" aria-label={`${t("daily.edit")}: ${say(lang, d)}`} title={t("daily.edit")} onClick={() => setOpen({ dish: d, days: [] })}><Icon name="edit" /></button>
                          <ActionButton lang={lang} action={deleteDishAction} fields={{ branch, id: d.id }} label="menu.deleteDish" about={say(lang, d)} icon="trash" small ask={{ title: `${t("menu.deleteDish")}?`, text: `${say(lang, d)}. ${t("daily.deleteAsk")}` }} said="done.deleted" />
                        </>
                      )}
                    </div>
                  );
                })}
                {!dishes.length && <p className="muted sm">{t("daily.none")}</p>}
              </section>
            );
          })}
        </div>
        <div className="stack">{children}</div>
      </div>
      {open && <DishForm lang={lang} branch={branch} dish={open.dish} daily={open.days} menu={menu} groups={groups} onClose={() => setOpen(undefined)} />}
    </>
  );
}

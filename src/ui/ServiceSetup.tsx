"use client";
import { useState } from "react";
import { SERVICES } from "@/core/shop";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { askServicesAction, closeRequestAction, publishServicesAction } from "@/server/actions";
import type { ServicesNow } from "@/server/admin-shops";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Select } from "./Field";

type Service = (typeof SERVICES)[number];
const QUICK: [TextKey, Service[]][] = [
  ["service.menu", ["menu"]], ["service.reservations", ["reservations"]], ["setup.menuBooking", ["menu", "reservations"]], ["setup.online", ["menu", "reservations", "pickup", "delivery"]],
];

/** Which services a shop uses. The shop asks for a change, Admin publishes it. */
export function ServiceSetup({ lang, branch, now, admin }: { lang: Lang; branch: string; now: ServicesNow; admin?: boolean }) {
  const t = translator(lang), start = now.request ?? now, [keys, setKeys] = useState<string[]>(start.services), [listed, setListed] = useState(start.listed), [agreed, setAgreed] = useState(false), [seen, setSeen] = useState(now.state);
  if (seen !== now.state) { setSeen(now.state); setKeys(start.services); setListed(start.listed); setAgreed(false); } // something was saved: begin again from it
  // After every change the owner has to agree again.
  const choose = (next: string[]) => { setKeys(SERVICES.filter((s) => next.includes(s))); setAgreed(false); };
  const names = (list: readonly string[]) => list.map((s) => t(`service.${s}` as TextKey)).join(" · ") || "–", place = (on: boolean) => t(on ? "services.market" : "shops.link");
  const noMenu = !now.hasMenu && keys.some((s) => s !== "reservations");
  return (
    <section className="panel">
      {now.request && <div className="notice amber row between wrap" style={{ marginBottom: 16 }}><span>{t(admin ? "setup.asked" : "setup.pending")}</span>{admin && <ActionButton lang={lang} action={closeRequestAction} fields={{ branch }} label="setup.dismiss" look="light small" ask={{ title: t("setup.dismiss"), text: t("setup.dismissAsk") }} />}</div>}
      <ActionForm lang={lang} action={admin ? publishServicesAction : askServicesAction} button={admin ? "setup.publish" : "setup.ask"} keep>
        <input type="hidden" name="branch" value={branch} /><input type="hidden" name="state" value={now.state} />
        <div className="stack tight"><h3>{t("setup.quick")}</h3><div className="row wrap">{QUICK.map(([text, list]) => <button key={text} type="button" className="btn light small" onClick={() => choose(list)}>{t(text)}</button>)}</div></div>
        <fieldset className="stack tight">
          <legend className="label">{t("setup.base")}</legend>
          <div className="mix-options">
            {SERVICES.map((s) => <label key={s} className="mix-option"><input type="checkbox" name="services" value={s} checked={keys.includes(s)} onChange={(e) => choose(e.target.checked ? [...keys, s] : keys.filter((x) => x !== s))} /><span>{t(`service.${s}`)}</span></label>)}
          </div>
        </fieldset>
        <Select label={t("admin.visible")} name="listed" value={listed ? "on" : ""} onChange={(e) => { setListed(e.target.value === "on"); setAgreed(false); }}><option value="on">{t("services.market")}</option><option value="">{t("shops.link")}</option></Select>
        <section className="mix-preview stack" aria-live="polite">
          <h3>{t("setup.preview")}</h3>
          <p><b>{t("setup.now")}</b> · {place(now.listed)}<br />{names(now.services)}</p>
          <p><b>{t("setup.next")}</b> · {place(listed)}<br />{names(keys)}</p>
          {keys.some((s) => s !== "menu") && <small>{t("setup.later")}</small>}
          {noMenu && <p className="notice amber">{t("setup.menuFirst")}</p>}
        </section>
        {admin && <label className="check"><input type="checkbox" name="agreed" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />{t("setup.agree")}</label>}
      </ActionForm>
    </section>
  );
}

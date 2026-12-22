"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AdKind } from "@/core/marketing";
import { fill, translator, type Lang } from "@/i18n/texts";
import { deleteOwnBannerAction, moveRowAction, pauseAdAction, rejectAdAction, saveGuestTownAction, saveOwnBannerAction, switchOwnBannerAction } from "@/server/actions";
import { ActionButton, useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { BannerBox, type BannerLook } from "./Banner";
import { BannerFields } from "./BannerFields";
import { Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { toast } from "./toast";
import { Toggle } from "./Toggle";

/* Small parts of the marketing pages in Admin that need the browser. */

type Town = { id: string; name: string };

export function RejectAd({ lang, id, about }: { lang: Lang; id: string; about: string }) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false);
  return (
    <>
      <button type="button" className="btn danger small" onClick={() => setOpen(true)}>{t("board.reject")}</button>
      {open && <Modal lang={lang} title={t("mk.reject")} sub={about} onClose={close}><ActionForm lang={lang} action={rejectAdAction} button="board.reject" look="danger" onDone={close} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}><input type="hidden" name="id" value={id} /><TextField label={t("mk.reason")} name="reason" maxLength={160} hint={t("mk.reasonHint")} /></ActionForm></Modal>}
    </>
  );
}

/** Pause and resume. The days of a pause come on top of the end. */
export const PauseAd = ({ lang, id, paused, about }: { lang: Lang; id: string; paused: boolean; about: string }) => <ActionButton lang={lang} action={pauseAdAction} fields={{ id, on: String(!paused) }} label={paused ? "camp.resume" : "camp.pause"} about={about} look={paused ? "green small" : "light small"} said={paused ? "done.saved" : "camp.pauseDone"} />;

/** Whose banners and rows a visitor without a town sees. */
export function GuestTown({ lang, towns, chosen }: { lang: Lang; towns: Town[]; chosen: string }) {
  const t = translator(lang), router = useRouter(), [run, busy] = useAction(lang);
  return <select className="input" style={{ width: "auto" }} aria-label={t("pos.start")} value={chosen} disabled={busy} onChange={(e) => run(saveGuestTownAction, { guestTown: e.target.value }, () => { toast(t("done.saved")); router.refresh(); })}>{towns.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="">{t("pos.startMix")}</option></select>;
}

/** Arrows that move a whole row of the home page up or down. */
export function MoveRow({ lang, town, kind, row, rows }: { lang: Lang; town: string; kind: Exclude<AdKind, "banner">; row: number; rows: number }) {
  const t = translator(lang), router = useRouter(), [run, busy] = useAction(lang), name = t(`home.row.${kind}`);
  const step = (to: number, label: "pos.up" | "pos.down", sign: string) => <button type="button" className="icon-btn" aria-label={`${t(label)}: ${name}`} title={t(label)} disabled={busy || to < 1 || to > rows} onClick={() => run(moveRowAction, { town, row: kind, to: String(to) }, () => { toast(fill(t("pos.rowMoved"), { n: name, p: to })); router.refresh(); })}>{sign}</button>;
  return <><strong>{fill(t("pos.row"), { n: row })}</strong>{step(row - 1, "pos.up", "↑")}{step(row + 1, "pos.down", "↓")}</>;
}

/** The form for one of Klopa's own banners. */
export function OwnBannerButton({ lang, towns, town, banner }: { lang: Lang; towns: Town[]; town?: string; banner?: BannerLook & { id: string; city_id: string | null } }) {
  const t = translator(lang), router = useRouter(), [open, setOpen] = useState(false), close = () => setOpen(false), name = t(banner ? "ban.edit" : "ban.add");
  return (
    <>
      {banner ? <button type="button" className="icon-btn" aria-label={`${name}: ${banner.title_bs}`} title={name} onClick={() => setOpen(true)}><Icon name="edit" /></button> : <button type="button" className="btn light small" onClick={() => setOpen(true)}><Icon name="plus" />{name}</button>}
      {open && (
        <Modal lang={lang} title={name} wide onClose={close}>
          <ActionForm lang={lang} action={saveOwnBannerAction} button="shop.save" keep onDone={() => { close(); router.refresh(); }} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            <input type="hidden" name="banner" value={banner?.id ?? ""} /><BannerFields lang={lang} start={banner} paid={false} />
            <Select label={t("admin.city")} name="banTown" defaultValue={banner ? banner.city_id ?? "" : town}><option value="">{t("home.allTowns")}</option>{towns.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
          </ActionForm>
        </Modal>
      )}
    </>
  );
}
export function OwnBanner({ lang, towns, banner: b }: { lang: Lang; towns: Town[]; banner: BannerLook & { id: string; city_id: string | null; town: string | null; active: boolean } }) {
  const t = translator(lang);
  return (
    <div className="stack tight">
      <div style={b.active ? undefined : { opacity: 0.45 }}><BannerBox lang={lang} banner={b} /></div><small>{b.town ?? t("home.allTowns")}</small>
      <div className="row between"><Toggle lang={lang} action={switchOwnBannerAction} fields={{ id: b.id }} on={b.active} name={b.title_bs} yes="cat.visible" no="cat.hidden" /><span className="row"><OwnBannerButton lang={lang} towns={towns} banner={b} /><ActionButton lang={lang} action={deleteOwnBannerAction} fields={{ id: b.id }} label="cat.delete" about={b.title_bs} small icon="trash" ask={{ title: t("ban.delete"), text: b.title_bs }} said="done.deleted" /></span></div>
    </div>
  );
}

/** Another day for the page "Positions". */
export function DayPick({ lang, town, day, today }: { lang: Lang; town: string; day: string; today: string }) {
  const router = useRouter(), t = translator(lang);
  return <label className="row nowrap sm"><span>{t("pos.onDay")}</span><input className="input" type="date" min={today} value={day} onChange={(e) => router.replace(`/marketing?tab=positions&town=${encodeURIComponent(town)}&day=${e.target.value}`, { scroll: false })} /></label>;
}

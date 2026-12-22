"use client";
import { useId, useRef, useState } from "react";
import { BANNER_COLORS, BANNER_PHOTO } from "@/core/marketing";
import { translator, type Lang } from "@/i18n/texts";
import { BannerBox, type BannerLook } from "./Banner";
import { DRAWINGS } from "./drawings";
import { Field, Select } from "./Field";
import { smallPicture } from "./shrink";
import { toast } from "./toast";

/** The text and look of a banner with a live preview. The same for a shop, for a campaign and for Klopa's own banner. */
export function BannerFields({ lang, start, paid = true }: { lang: Lang; start?: Partial<BannerLook> | null; paid?: boolean }) {
  const t = translator(lang), id = useId(), file = useRef<HTMLInputElement>(null), [b, setB] = useState<BannerLook>({ title_bs: "", title_en: "", text_bs: "", text_en: "", art: "pizza", color: BANNER_COLORS[0], photo: null, ...start }), [fresh, setFresh] = useState("");
  const change = (x: Partial<BannerLook>) => setB((old) => ({ ...old, ...x })), noPhoto = () => { setFresh(""); change({ photo: null }); if (file.current) file.current.value = ""; };
  async function pick(chosen?: File) {
    if (!chosen) return;
    try { const photo = await smallPicture(chosen, BANNER_PHOTO); setFresh(photo); change({ photo }); } catch { toast(t("error.photo"), true); }
  }
  const drawings = DRAWINGS.some(([a]) => a === b.art) ? DRAWINGS : [[b.art, b.art, b.art] as const, ...DRAWINGS];
  return (
    <div className="stack banner-form">
      <BannerBox lang={lang} paid={paid} banner={{ ...b, title_bs: b.title_bs || t("ban.titleHere") }} />
      <div className="field-row"><Field label={t("ban.titleBs")} name="banTitle" value={b.title_bs} onChange={(e) => change({ title_bs: e.target.value })} maxLength={40} autoComplete="off" /><Field label={t("ban.titleEn")} name="banTitleEn" value={b.title_en} onChange={(e) => change({ title_en: e.target.value })} maxLength={40} required={false} autoComplete="off" /></div>
      <div className="field-row"><Field label={t("ban.textBs")} name="banText" value={b.text_bs} onChange={(e) => change({ text_bs: e.target.value })} maxLength={70} required={false} autoComplete="off" /><Field label={t("ban.textEn")} name="banTextEn" value={b.text_en} onChange={(e) => change({ text_en: e.target.value })} maxLength={70} required={false} autoComplete="off" /></div>
      <div className="field-row">
        <Select label={t("menu.drawing")} name="banArt" value={b.art} onChange={(e) => { noPhoto(); change({ art: e.target.value }); }}>{drawings.map(([a, bs, en]) => <option key={a} value={a}>{lang === "en" ? en : bs}</option>)}</Select>
        <div className="field"><label htmlFor={id}>{t("ban.photo")}</label><input ref={file} id={id} type="file" accept="image/*" onChange={(e) => void pick(e.target.files?.[0])} />{b.photo && <button type="button" className="link" style={{ justifySelf: "start" }} onClick={noPhoto}>{t("photo.delete")}</button>}</div>
      </div>
      <fieldset className="stack tight"><legend className="label">{t("ban.color")}</legend><div className="swatches">{BANNER_COLORS.map((c, i) => <label key={c}><input type="radio" name="banColor" value={c} checked={b.color === c} onChange={() => change({ color: c })} /><i style={{ background: c }} /><span className="sr-only">{t("ban.color")} {i + 1}</span></label>)}</div></fieldset>
      <input type="hidden" name="banPhoto" value={fresh} />{!b.photo && <input type="hidden" name="noPhoto" value="1" />}
    </div>
  );
}

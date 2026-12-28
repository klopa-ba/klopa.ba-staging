"use client";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { fill, translator, type Lang } from "@/i18n/texts";
import { saveMyDetailsAction, saveMyNewsAction, saveMyOffersAction, saveMyPhotoAction } from "@/server/actions";
import { useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Avatar } from "./Avatar";
import { Field } from "./Field";
import { useSignOut } from "./HeadParts";
import { smallPicture } from "./shrink";
import { Toggle } from "./Toggle";
import { toast } from "./toast";

type Me = { id: string; name: string; email: string; phone: string; photo: string | null; offers: boolean; news: boolean; google: boolean };

/** My details: picture, name, phone and whether offers may come. */
export function ProfileForm({ lang, me }: { lang: Lang; me: Me }) {
  const t = translator(lang), router = useRouter(), file = useRef<HTMLInputElement>(null), [run, busy] = useAction(lang), [leave, leaving] = useSignOut(lang);
  const savePhoto = (photo: string) => run(saveMyPhotoAction, { photo }, () => { if (file.current) file.current.value = ""; toast(t("done.saved")); router.refresh(); });
  async function pick(chosen?: File) {
    if (!chosen) return;
    try { savePhoto(await smallPicture(chosen)); } catch { toast(t("error.photo"), true); }
  }
  return (
    <section className="panel stack">
      <h2>{t("profile.details")}</h2>
      <div className="row wrap">
        <Avatar name={me.name} photo={me.photo} seed={me.id} look="big on" />
        <div className="stack tight grow"><label className="label" htmlFor="my-photo">{t("account.photo")}</label><input ref={file} id="my-photo" type="file" accept="image/*" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />{me.photo && <div><button type="button" className="link" disabled={busy} onClick={() => savePhoto("")}>{t("account.photoOff")}</button></div>}</div>
      </div>
      <ActionForm lang={lang} action={saveMyDetailsAction} button="shop.save" keep onDone={() => router.refresh()}>
        <div className="field-row"><Field label={t("book.name")} name="name" defaultValue={me.name} maxLength={60} autoComplete="name" /><Field label={t("shop.phone")} name="phone" type="tel" defaultValue={me.phone} maxLength={20} autoComplete="tel" /></div>
      </ActionForm>
      <p className="sm muted">{fill(t(me.google ? "login.as.google" : "login.as.email"), { n: me.email })}</p>
      <div><Toggle lang={lang} action={saveMyOffersAction} fields={{}} on={me.offers} name={t("msg.optIn")} yes="msg.optIn" no="msg.optIn" said={["msg.offersOn", "msg.offersOff"]} /><p className="sm muted">{t("msg.optInHint")}</p></div>
      <div><Toggle lang={lang} action={saveMyNewsAction} fields={{}} on={me.news} name={t("nl.optIn")} yes="nl.optIn" no="nl.optIn" said={["nl.on", "nl.offNow"]} /><p className="sm muted">{t("nl.optInHint")}</p></div>
      <div><button type="button" className="btn light" disabled={leaving} onClick={leave}>{t("guest.signOut")}</button></div>
    </section>
  );
}

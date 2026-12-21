"use client";
import { useId, useState, useTransition } from "react";
import { translator, type Lang } from "@/i18n/texts";
import { deletePhotoAction, savePhotoAction } from "@/server/actions";
import { ActionButton } from "./ActionButton";
import { Photo } from "./Photo";
import { addPhoto } from "./shrink";
import { toast } from "./toast";

/** Chooses, shows and deletes the cover photo of a shop. */
export function CoverForm({ lang, branch, photo }: { lang: Lang; branch: string; photo: string | null }) {
  const t = translator(lang), id = useId(), [busy, start] = useTransition(), [error, setError] = useState("");

  const choose = (file: File | undefined) => file && start(async () => {
    setError("");
    const data = new FormData();
    data.set("branch", branch);
    try {
      await addPhoto(data, file, "cover");
    } catch {
      return setError(t("error.photo"));
    }
    const result = await savePhotoAction({}, data);
    if (result.error) setError(t(result.error));
    else toast(t("done.saved"));
  });

  return (
    <>
      {photo && <Photo id={photo} size="large" alt={t("photo.now")} className="photo-now" />}
      <div className="stack tight">
        <label className="label" htmlFor={id}>{t(photo ? "photo.change" : "photo.add")}</label>
        <input id={id} type="file" accept="image/*" disabled={busy} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
        <small>{busy ? t("photo.sending") : t("photo.coverHint")}</small>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {photo && <div><ActionButton lang={lang} action={deletePhotoAction} fields={{ branch }} label="photo.delete" look="light small" icon="trash" ask={{ title: t("photo.delete"), text: t("photo.deleteAsk") }} /></div>}
    </>
  );
}

"use client";
import { startTransition, useActionState, useState } from "react";
import { MAX_BYTES, SMALL } from "@/core/photo";
import { translator, type Lang } from "@/i18n/texts";
import { deletePhotoAction, savePhotoAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import { Photo } from "./Photo";

/** Draws the picture again, smaller. This also removes the camera data, such as the place where it was taken. */
async function shrink(picture: ImageBitmap, width: number, height: number, maxBytes: number): Promise<Blob> {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = width;
  canvas.height = height;
  pen.fillStyle = "#fff"; // behind transparent pictures
  pen.fillRect(0, 0, width, height);
  const scale = Math.max(width / picture.width, height / picture.height), w = picture.width * scale, h = picture.height * scale;
  pen.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
  for (const quality of [0.82, 0.7, 0.55, 0.4]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= maxBytes) return blob;
  }
  throw new Error("The picture stays too large.");
}

/** Chooses, shows and deletes one photo. Without a dish it is the cover of the shop. */
export function PhotoForm({ lang, branch, dish, photo }: { lang: Lang; branch: string; dish?: string; photo: string | null }) {
  const t = translator(lang), [result, send, busy] = useActionState(savePhotoAction, {}), [unreadable, setUnreadable] = useState(false);

  async function choose(file: File | undefined) {
    if (!file) return;
    setUnreadable(false);
    try {
      const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
      const scale = Math.min(1, 1200 / Math.max(picture.width, picture.height)), [w, h] = SMALL[dish ? "dish" : "cover"];
      const data = new FormData();
      data.set("branch", branch);
      if (dish) data.set("dish", dish);
      data.set("small", await shrink(picture, w, h, MAX_BYTES.small), "small.jpg");
      data.set("large", await shrink(picture, Math.max(1, Math.round(picture.width * scale)), Math.max(1, Math.round(picture.height * scale)), MAX_BYTES.large), "large.jpg");
      startTransition(() => send(data));
    } catch {
      setUnreadable(true);
    }
  }

  return (
    <div className="form">
      {photo && <Photo id={photo} size="large" alt={t("photo.now")} className="photo-now" />}
      <label className="field">
        <span>{t(photo ? "photo.change" : "photo.add")}</span>
        <input type="file" accept="image/*" disabled={busy} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
        <small className="muted">{t("photo.hint")}</small>
      </label>
      {busy && <p className="muted" role="status">{t("photo.sending")}</p>}
      {!busy && (unreadable || result.error) && <p className="message error" role="alert">{t(unreadable ? "error.photo" : result.error!)}</p>}
      {!busy && !unreadable && result.done && <p className="message" role="status">{t("done.saved")}</p>}
      {photo && (
        <ActionForm lang={lang} action={deletePhotoAction} button="photo.delete" ask={t("photo.deleteAsk")} quiet silent>
          <input type="hidden" name="branch" value={branch} />
          {dish && <input type="hidden" name="dish" value={dish} />}
        </ActionForm>
      )}
    </div>
  );
}

"use client";
import { useOptimistic, useState, useTransition } from "react";
import { fill, translator, type Lang } from "@/i18n/texts";
import { heartAction } from "@/server/actions";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { type Half, SignInBox } from "./SignIn";
import { toast } from "./toast";

type Props = { lang: Lang; shop: { slug: string; name: string }; on: boolean; guest: boolean; half?: Half };

/** Keeps a shop among the favourites. They belong to the profile, so a guest signs in first. */
export function Heart({ lang, shop, on: saved, guest, half }: Props) {
  const t = translator(lang), [on, setOn] = useOptimistic(saved), [busy, start] = useTransition(), [asking, setAsking] = useState(false), name = fill(t(on ? "fav.remove" : "fav.add"), { n: shop.name });
  const flip = () => start(async () => {
    const data = new FormData();
    data.set("slug", shop.slug);
    data.set("on", String(!on));
    setOn(!on);
    const { error } = await heartAction({}, data);
    toast(t(error ?? (on ? "fav.removed" : "fav.addedAlert")), Boolean(error));
  });
  return (
    <>
      <button type="button" className={`icon-btn ${on ? "on" : ""}`} aria-label={name} title={name} aria-pressed={on} disabled={busy} onClick={() => (guest ? setAsking(true) : flip())}><Icon name="heart" fill={on} /></button>
      {asking && guest && <Modal lang={lang} title={t("nav.favorites")} sub={t("fav.noneText")} onClose={() => setAsking(false)}><SignInBox lang={lang} half={half} /></Modal>}
    </>
  );
}

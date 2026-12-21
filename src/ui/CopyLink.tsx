"use client";
import { translator, type Lang } from "@/i18n/texts";
import { Icon } from "./Icon";
import { toast } from "./toast";

/** Copies a link. Without a text only the icon is shown, and a phone opens its own window for sharing. */
export function CopyLink({ lang, link, text, look }: { lang: Lang; link: string; text?: string; look: string }) {
  const t = translator(lang);
  const copy = async () => {
    const url = new URL(link, location.href).href;
    if (!text && matchMedia("(pointer: coarse)").matches && navigator.share) return void navigator.share({ title: document.title, url }).catch(() => {}); // closing the window is not an error
    try { await navigator.clipboard.writeText(url); toast(t("qr.copied")); } catch { toast(url); }
  };
  return <button type="button" className={look} onClick={copy} aria-label={text ? undefined : t("qr.copyShop")} title={text ? undefined : t("qr.copyShop")}><Icon name="link" />{text}</button>;
}

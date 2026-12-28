"use client";
import { useState } from "react";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import type { GuestBookingData } from "@/server/guest-bookings";
import { BookForm } from "./BookForm";
import { toast } from "./toast";

type Props = { lang: Lang; slug: string; name: string; label: TextKey; look?: string; /** The reservation to change. */ edit?: string };

/** Loads the free times of the shop only when a guest wants to reserve, so they are always fresh. */
export function BookButton({ lang, slug, name, label, look = "", edit }: Props) {
  const t = translator(lang), [data, setData] = useState<(GuestBookingData & { me?: { name: string; phone: string; email: string } }) | null>(null), [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    try {
      const answer = await fetch(`/api/v1/shop/${slug}/booking?lang=${lang}${edit ? `&edit=${edit}` : ""}`);
      if (answer.ok) setData(await answer.json());
      else toast(t(answer.status === 404 ? "book.changed" : "app.error"), true);
    } catch {
      toast(t("app.error"), true);
    }
    setBusy(false);
  }
  return (
    <>
      <button type="button" className={`btn ${look}`} disabled={busy} onClick={load}>{t(label)}</button>
      {data && <BookForm lang={lang} name={name} slug={slug} phone={data.phone} floors={data.floors} now={data.now} shop={data.shop} old={data.old} me={data.me} onClose={() => setData(null)} onRefused={load} />}
    </>
  );
}

"use client";
import { useEffect } from "react";
import { countVisitAction } from "@/server/actions";

/** Counts one visit of the menu. Going to a dish or to the cart and back is still the same visit, until the tab is closed. */
export function MenuSeen({ slug, table }: { slug: string; table: boolean }) {
  useEffect(() => {
    const what = table ? "qr" : "menu", key = `klopa-seen-${what}-${slug}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* storage is switched off: every opening counts */ }
    const data = new FormData(); data.set("slug", slug); data.set("what", what);
    void countVisitAction(data);
  }, [slug, table]);
  return null;
}

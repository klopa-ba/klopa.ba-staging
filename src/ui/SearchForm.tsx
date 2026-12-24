"use client";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useTransition, type ReactNode } from "react";
import type { IconName } from "./Icon";
import { Choice } from "./Segment";

type Views = { /** Its name in the web address. */ name: string; label: string; chosen: string; /** This one is not written in the address. */ usual?: string; options: { id: string; text: string; icon?: IconName }[]; place?: "above" | "first" | "last" };

/** A search in a list. It searches while typing and keeps the choice in the web address.
    Buttons that filter the same list belong in `views`. A Segment beside the form would write its own address, and the later one would undo the other. */
export function SearchForm({ path, views, children }: { path: string; views?: Views; children: ReactNode }) {
  const router = useRouter(), form = useRef<HTMLFormElement>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined), [busy, start] = useTransition();
  const [view, setView] = useOptimistic(views?.chosen ?? ""); // the pressed button, also while the list is still loading
  useEffect(() => () => clearTimeout(wait.current), []);
  function search(next = view) {
    clearTimeout(wait.current);
    const params = new URLSearchParams();
    if (views && next !== views.usual) params.set(views.name, next);
    for (const [key, value] of new FormData(form.current!)) if (value) params.append(key, String(value));
    start(() => { setView(next); router.replace(`${path}?${params}`, { scroll: false }); });
  }
  const latest = useRef(search);
  useEffect(() => { latest.current = search; });
  const buttons = views && <Choice label={views.label} chosen={view} options={views.options} onPick={search} />, place = views?.place ?? "above";
  return (
    <>
      {place === "above" && buttons && <div className="filter-bar">{buttons}</div>}
      <form ref={form} className="filter-bar" role="search" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); search(); }}
        onChange={(e) => { clearTimeout(wait.current); wait.current = setTimeout(() => latest.current(), (e.target as Element).tagName === "INPUT" ? 300 : 0); }}>
        {place === "first" && buttons}{children}{place === "last" && buttons}
      </form>
    </>
  );
}

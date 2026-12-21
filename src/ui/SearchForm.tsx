"use client";
import { useRouter } from "next/navigation";
import { useRef, useTransition, type ReactNode } from "react";

/** A search in a list. It searches while typing and keeps the choice in the web address. */
export function SearchForm({ path, children }: { path: string; children: ReactNode }) {
  const router = useRouter(), form = useRef<HTMLFormElement>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined), [busy, start] = useTransition();
  function search() {
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form.current!)) if (value) params.append(key, String(value));
    start(() => router.replace(`${path}?${params}`, { scroll: false }));
  }
  return (
    <form ref={form} className="filter-bar" role="search" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); clearTimeout(wait.current); search(); }}
      onChange={(e) => { clearTimeout(wait.current); wait.current = setTimeout(search, (e.target as Element).tagName === "INPUT" ? 300 : 0); }}>
      {children}
    </form>
  );
}

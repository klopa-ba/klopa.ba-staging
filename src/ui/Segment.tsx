"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";

/** A choice between a few views. Each view has its own web address. */
export function Segment({ label, chosen, options }: { label: string; chosen: string; options: { id: string; text: string; href: string }[] }) {
  const router = useRouter(), [busy, start] = useTransition();
  return (
    <div className="segment" role="group" aria-label={label} aria-busy={busy}>
      {options.map((o) => <button key={o.id} type="button" className={o.id === chosen ? "active" : ""} aria-pressed={o.id === chosen} onClick={() => start(() => router.replace(o.href, { scroll: false }))}>{o.text}</button>)}
    </div>
  );
}

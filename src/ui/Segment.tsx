"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { Count } from "./kit";

type Option = { id: string; text: string; icon?: IconName };
/** A choice between a few views on the same page. */
export const Choice = ({ label, chosen, options, busy, look = "", onPick }: { look?: string; label: string; chosen: string; options: Option[]; busy?: boolean; onPick: (id: string) => void }) => (
  <div className={`segment ${look}`} role="group" aria-label={label} aria-busy={busy}>
    {options.map((o) => <button key={o.id} type="button" className={o.id === chosen ? "active" : ""} aria-pressed={o.id === chosen} disabled={busy} onClick={() => onPick(o.id)}>{o.icon && <Icon name={o.icon} />}{o.text}</button>)}
  </div>
);

/** A choice between a few views. Each view has its own web address. */
export function Segment({ label, chosen, options }: { label: string; chosen: string; options: (Option & { href: string; /** How many things wait there. */ n?: number })[] }) {
  const router = useRouter(), [busy, start] = useTransition();
  return (
    <div className="segment" role="group" aria-label={label} aria-busy={busy}>
      {options.map((o) => <button key={o.id} type="button" className={o.id === chosen ? "active" : ""} aria-pressed={o.id === chosen} onClick={() => start(() => router.replace(o.href, { scroll: false }))}>{o.icon && <Icon name={o.icon} />}{o.text}<Count n={o.n ?? 0} /></button>)}
    </div>
  );
}

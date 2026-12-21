"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Avatar } from "./Avatar";

type Props = { label: string; name: string; sub: ReactNode; photo?: string | null; seed?: string; look?: string; children: ReactNode };

/** The round picture in the head that opens a small menu. It closes after a click anywhere. */
export function AccountMenu({ label, name, sub, photo, seed, look, children }: Props) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => { if (box.current && (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current.contains(e.target as Node) || (e.target as Element).closest?.(".account-box a"))) box.current.open = false; };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  const face = <Avatar name={name} photo={photo} seed={seed} look={look} />;
  return (
    <details className="account" ref={box}>
      <summary aria-label={label} title={name}>{face}</summary>
      <div className="account-box"><div className="row">{face}<div><strong>{name}</strong><br /><small>{sub}</small></div></div>{children}</div>
    </details>
  );
}

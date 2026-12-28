"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { translator, type Lang } from "@/i18n/texts";
import { Icon } from "./Icon";

type Props = { lang: Lang; title: ReactNode; sub?: ReactNode; wide?: boolean; /** "sheet" fills the screen of a phone. */ look?: "" | "sheet"; onClose: () => void; children: ReactNode };

/** A window over the page. The parent shows it only while it is open. */
export function Modal({ lang, title, sub, wide, look = "", onClose, children }: Props) {
  const box = useRef<HTMLDialogElement>(null), t = translator(lang);
  useEffect(() => {
    const dialog = box.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  function outside(e: React.MouseEvent<HTMLDialogElement>) {
    if (e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
  }
  return createPortal(
    <dialog ref={box} id="modal" className={wide ? "wide" : look} aria-labelledby="modal-title" onMouseDown={outside} onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}>
      <div className="modal-head">
        <div><h2 id="modal-title">{title}</h2>{sub && <p>{sub}</p>}</div>
        <button type="button" className="icon-btn" aria-label={t("photo.close")} title={t("photo.close")} onClick={onClose}><Icon name="x" /></button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>,
    document.body,
  );
}

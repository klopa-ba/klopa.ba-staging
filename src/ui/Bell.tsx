"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { fill, translator, type Lang } from "@/i18n/texts";
import { latestNewsAction } from "@/server/actions";
import type { LatestNews } from "@/server/latest-news";
import { Icon } from "./Icon";
import { Count } from "./kit";
import { NewsRow } from "./NewsRow";

type Props = { lang: Lang; /** The page with all of them. */ href: string; /** Empty for a customer and for Admin itself. */ shop?: string; /** That page is open now. */ active: boolean; n: number; /** When the newest one arrived. */ latest: number };

/** The bell in the head. It opens a small window with the newest notifications, and from there the whole page. */
export function Bell({ lang, href, shop = "", active, n, latest }: Props) {
  const t = translator(lang), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), asked = useRef(0);
  const [open, setOpen] = useState(false), [news, setNews] = useState<LatestNews | "failed" | null>(null);
  // Quiet as soon as they were seen, until something newer arrives. Each shop has its own bell.
  const [heard, setHeard] = useState<Record<string, number>>({}), quiet = (heard[href] ?? 0) >= latest;
  if (active && !quiet) setHeard({ ...heard, [href]: latest });
  const unread = active || quiet ? 0 : n, name = unread ? fill(t("feed.newN"), { n: unread }) : t("feed.title");

  useEffect(() => {
    if (!open) return;
    const press = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("click", press);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", press); document.removeEventListener("keydown", key); };
  }, [open]);

  async function show() {
    const turn = ++asked.current; // an answer for an earlier press or another shop comes too late
    setNews(null); setOpen(true);
    const found = await latestNewsAction(lang, shop).catch(() => null);
    if (turn !== asked.current) return;
    setNews(found ?? "failed");
    if (found && !found.more) setHeard((h) => ({ ...h, [href]: Math.max(latest, found.list[0]?.at ?? 0) }));
  }
  const close = () => setOpen(false);
  return (
    <div className="bell-wrap" ref={box}>
      <button ref={button} type="button" className={`icon-btn bell ${active || open ? "active" : ""}`} aria-label={name} title={name} aria-expanded={open} aria-haspopup="dialog" onClick={() => (open ? close() : void show())}><Icon name="bell" /><Count n={unread} /></button>
      {open && (
        <div className="bell-box" role="dialog" aria-label={t("feed.title")}>
          <div className="bell-head"><strong>{t("feed.title")}</strong><button type="button" className="icon-btn" aria-label={t("photo.close")} title={t("photo.close")} onClick={() => { close(); button.current?.focus(); }}><Icon name="x" /></button></div>
          <div className="bell-list" aria-live="polite" aria-busy={!news}>
            {!news ? <p className="muted sm">{t("app.loading")}</p> : news === "failed" ? <p className="muted sm">{t("feed.failed")}</p> : !news.list.length ? <p className="muted sm">{t("feed.none")}</p>
              : <ul className="feed">{news.list.map((x) => <li key={x.id} className={x.fresh ? "new" : ""}><NewsRow lang={lang} n={x} onOpen={close} /><time className="num">{x.when}</time></li>)}</ul>}
          </div>
          <div className="bell-foot">{news && news !== "failed" && news.more > 0 && <small>{fill(t("feed.moreNew"), { n: news.more })}</small>}<Link className="btn light" href={href} onClick={close}>{t("feed.see")}</Link></div>
        </div>
      )}
    </div>
  );
}

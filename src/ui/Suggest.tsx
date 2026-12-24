"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { LONGEST, SHOW, type Target } from "@/core/suggestions";
import { translator, type Lang } from "@/i18n/texts";
import { suggestAction } from "@/server/actions";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";
import { around, chainAt, codeOf, describe, pageName, scrollUnder, selectorOf, startOf, topWindow, type Grabbed } from "./grab";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ContentFields } from "./SuggestionFields";
import { toast } from "./toast";

/* The light bulb on every page: choose an element, a section or the whole page, and write what should change. */

const NAME = "klopa-suggest-name", SPOT = "klopa-suggest-spot", SIZE = 48;
const read = (key: string) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* a private window may refuse */ } };

/** Follows windows that open and close, because everything outside of an open window cannot be pressed. */
function watchWindows(changed: () => void) {
  const watch = new MutationObserver(changed);
  watch.observe(document.body, { childList: true });
  watch.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] });
  return () => watch.disconnect();
}

type Pick = { chain: Element[]; at: number };
type Chosen = { target: Target; place: string; selector: string; code: string };

export function Suggest({ lang, admin }: { lang: Lang; /** The name of the signed-in Admin. */ admin?: string }) {
  const t = translator(lang), over = useSyncExternalStore(watchWindows, () => topWindow() ?? document.body, () => null);
  const [mode, setMode] = useState<"" | "menu" | "element" | "section">(""), [chosen, setChosen] = useState<Chosen | null>(null);
  const say = (g: Grabbed) => `${t(`sg.kind.${g.kind}`)}${g.name ? ` “${g.name}”` : ""}`;

  useEffect(() => showFromLink(translator(lang)("sg.notHere")), [lang]);

  const page = () => setChosen({ target: "page", place: pageName(), selector: "", code: "" });
  const take = (el: Element) => setChosen({ target: mode === "section" ? "section" : "element", place: [pageName(), ...around(el).map(say), say(describe(el))].join(" › ").slice(0, LONGEST.place), selector: selectorOf(el), code: codeOf(el) });
  if (!over) return null;
  if (chosen) return <Write lang={lang} admin={admin} chosen={chosen} onClose={() => { setChosen(null); setMode(""); }} />;
  return createPortal(
    <div data-suggest="">
      {mode === "element" || mode === "section" ? <Grabber key={mode} lang={lang} section={mode === "section"} say={say} onTake={take} onClose={() => setMode("")} /> : (
        <Bulb label={t("sg.title")} open={mode === "menu"} onPress={() => setMode(mode ? "" : "menu")}>
          {mode === "menu" && (
            <div className="sg-menu" role="group" aria-label={t("sg.title")} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setMode(""); } }}>
              <strong>{t("sg.title")}</strong>
              <button type="button" onClick={() => setMode("element")}><Icon name="search" /><span>{t("sg.element")}<small>{t("sg.elementText")}</small></span></button>
              <button type="button" onClick={() => setMode("section")}><Icon name="grid" /><span>{t("sg.section")}<small>{t("sg.sectionText")}</small></span></button>
              <button type="button" onClick={page}><Icon name="file" /><span>{t("sg.page")}<small>{t("sg.pageText")}</small></span></button>
            </div>
          )}
        </Bulb>
      )}
    </div>, over);
}

/** The round button. It can be pulled aside, and the browser remembers where. */
function Bulb({ label, open, onPress, children }: { label: string; open: boolean; onPress: () => void; children: React.ReactNode }) {
  const [spot, setSpot] = useState(() => { const [x, y] = read(SPOT).split(",").map(Number); return x >= 0 && y >= 0 && read(SPOT) ? { x, y } : null; });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const place = spot ? { right: `clamp(8px, ${spot.x}px, calc(100vw - ${SIZE + 8}px))`, bottom: `clamp(8px, ${spot.y}px, calc(100dvh - ${SIZE + 8}px))` } : undefined;
  return (
    <div className={`sg-bulb ${spot && spot.x > innerWidth / 2 ? "left" : ""} ${spot && spot.y > innerHeight / 2 ? "top" : ""}`} style={place}>
      {children}
      <button type="button" aria-label={label} title={label} aria-expanded={open}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8)) return;
          d.moved = true;
          setSpot({ x: Math.max(Math.round(document.documentElement.clientWidth - e.clientX - SIZE / 2), 8), y: Math.max(Math.round(innerHeight - e.clientY - SIZE / 2), 8) });
        }}
        onPointerCancel={() => { drag.current = null; }}
        onClick={() => {
          const moved = drag.current?.moved;
          drag.current = null;
          if (moved) { if (spot) write(SPOT, `${spot.x},${spot.y}`); } else onPress();
        }}><Icon name="bulb" /></button>
    </div>
  );
}

/** A clear shield over the page: nothing below can be pressed while somebody chooses. */
function Grabber({ lang, section, say, onTake, onClose }: { lang: Lang; section: boolean; say: (g: Grabbed) => string; onTake: (el: Element) => void; onClose: () => void }) {
  const t = translator(lang), [pick, setPick] = useState<Pick | null>(null), [fixed, setFixed] = useState(false), [, moved] = useState(0), press = useRef<{ x: number; y: number; far: boolean } | null>(null), close = useRef(onClose), shield = useRef<HTMLDivElement>(null);
  const el = pick?.chain[pick.at], r = el?.getBoundingClientRect();
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const again = () => moved((n) => n + 1);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close.current(); } };
    // Not with onWheel: React cannot stop the page behind an open window from moving too.
    const cover = shield.current!, wheel = (e: WheelEvent) => { if (e.ctrlKey) return; e.preventDefault(); scrollUnder(e.clientX, e.clientY, e.deltaX, e.deltaY); };
    cover.addEventListener("wheel", wheel, { passive: false });
    addEventListener("scroll", again, true); addEventListener("resize", again); addEventListener("keydown", key, true);
    return () => { cover.removeEventListener("wheel", wheel); removeEventListener("scroll", again, true); removeEventListener("resize", again); removeEventListener("keydown", key, true); };
  }, []);
  const point = (x: number, y: number) => {
    const chain = chainAt(x, y), at = startOf(chain, section);
    if (chain.length && chain[at] !== el) setPick({ chain, at });
    return chain.length > 0;
  };
  const step = (n: number) => pick && setPick({ ...pick, at: pick.at + n });
  const shown = el && say(describe(el)), high = r && r.top > innerHeight / 2 && r.bottom > innerHeight - 150;
  return (
    <>
      <div ref={shield} className="sg-shield"
        onPointerDown={(e) => { press.current = { x: e.clientX, y: e.clientY, far: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const p = press.current;
          if (!p) { if (!fixed && e.pointerType === "mouse") point(e.clientX, e.clientY); return; }
          if (!p.far && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
          scrollUnder(p.x, p.y, p.x - e.clientX, p.y - e.clientY);
          press.current = { x: e.clientX, y: e.clientY, far: true };
        }}
        onPointerCancel={() => { press.current = null; }}
        onPointerUp={(e) => { const p = press.current; press.current = null; if (p && !p.far) setFixed(point(e.clientX, e.clientY)); }} />
      {r && <div className={`sg-frame ${fixed ? "fixed" : ""}`} style={{ left: r.left, top: r.top, width: r.width, height: r.height }}><span className={r.top < 30 ? "in" : ""}>{shown}</span></div>}
      <div className={`sg-bar ${high ? "high" : ""}`} role="group" aria-label={t("sg.title")}>
        <p role="status">{fixed && shown ? shown : t(section ? "sg.pointSection" : "sg.pointElement")}</p>
        {fixed && pick && el && (
          <>
            <button type="button" className="btn light small" disabled={pick.at === 0} onClick={() => step(-1)}><Icon name="down" />{t("sg.smaller")}</button>
            <button type="button" className="btn light small" disabled={pick.at >= pick.chain.length - 1} onClick={() => step(1)}><Icon name="up" />{t("sg.larger")}</button>
            <button type="button" className="btn small" onClick={() => onTake(el)}>{t("sg.go")}</button>
          </>
        )}
        <button type="button" className="icon-btn" aria-label={t("sg.stop")} title={t("sg.stop")} onClick={onClose}><Icon name="x" /></button>
      </div>
    </>
  );
}

function Write({ lang, admin, chosen, onClose }: { lang: Lang; admin?: string; chosen: Chosen; onClose: () => void }) {
  const t = translator(lang), [once] = useState(() => crypto.randomUUID()), [size] = useState(() => ({ width: innerWidth, height: innerHeight, path: location.pathname + location.search }));
  useEffect(() => { document.querySelector<HTMLElement>("dialog[open] [name=sgText]")?.focus(); }, []); // the window itself would choose its ✕
  return (
    <Modal lang={lang} title={t("sg.title")} sub={chosen.place} onClose={onClose}>
      <ActionForm lang={lang} action={suggestAction} button="sg.send" said="sg.sent" onDone={onClose} prepare={async (data) => { write(NAME, String(data.get("sgName") ?? "")); }} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <span data-suggest-form="" hidden />
        {Object.entries({ once, ...chosen, ...size }).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
        <ContentFields lang={lang} />
        {admin ? <input type="hidden" name="sgName" value={admin.slice(0, LONGEST.name)} /> : <Field label={t("sg.name")} name="sgName" defaultValue={read(NAME)} minLength={2} maxLength={LONGEST.name} autoComplete="off" />}
      </ActionForm>
    </Modal>
  );
}

/** Opened from the list in Admin: goes to the element and frames it for a few seconds. */
function showFromLink(missing: string) {
  if (!location.hash.startsWith(SHOW)) return;
  let tries = 0, frame: HTMLElement | null = null, end: ReturnType<typeof setTimeout> | undefined;
  const path = location.hash.slice(SHOW.length);
  const look = setInterval(() => {
    let el: Element | null = null;
    try { el = document.querySelector(decodeURIComponent(path)); } catch { tries = 99; }
    if (!el && ++tries < 16) return; // parts of the page may still be loading
    clearInterval(look);
    history.replaceState(history.state, "", location.pathname + location.search);
    if (!el) return toast(missing, true);
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    frame = document.body.appendChild(document.createElement("div"));
    frame.className = "sg-frame fixed show";
    Object.assign(frame.style, { position: "absolute", left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px` });
    end = setTimeout(() => frame?.remove(), 6000);
  }, 400);
  return () => { clearInterval(look); clearTimeout(end); frame?.remove(); };
}

/* Finds what somebody points at and describes it in words. Never reads what was typed into a field. */

export type Kind = "button" | "link" | "choice" | "field" | "picture" | "heading" | "text" | "row" | "card" | "section" | "window" | "head" | "menu" | "area";
export type Grabbed = { kind: Kind; name: string };

const OWN = "[data-suggest]", PRESS = "button, a[href], input, select, textarea, label, summary, [role=button]";
const PARTS = "section, article, header, nav, footer, form, aside, table, tr, li, details, .panel, .kpi, .venue-card, .menu-item, .slide, .hero, .kpis, .filter-bar, .modal-body";
const SKIP = "input, textarea, select, script, style, svg, .icon";

const TICK = "input[type=radio], input[type=checkbox]";

/** The open window on top of the page, but not our own. */
export const topWindow = () => [...document.querySelectorAll<HTMLElement>("dialog:modal")].filter((d) => !d.querySelector("[data-suggest-form]")).at(-1) ?? null;

const box = (el: Element) => el.getBoundingClientRect();
const sameBox = (a: DOMRect, b: DOMRect) => Math.abs(a.left - b.left) + Math.abs(a.top - b.top) + Math.abs(a.right - b.right) + Math.abs(a.bottom - b.bottom) < 6;

/** From the smallest thing under the pointer to the largest. Things of the same size count once. */
export function chainAt(x: number, y: number): Element[] {
  let el = document.elementsFromPoint(x, y).find((e) => !e.closest(OWN)) ?? null;
  el = el?.closest("svg")?.parentElement ?? el;
  if (el?.matches(TICK)) el = el.closest("label") ?? el; // the small dot is often invisible, people see its label
  const chain: Element[] = [];
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const last = chain.at(-1);
    if (last && sameBox(box(last), box(el))) { if (kindOf(last) === "area" || (kindOf(last) === "text" && kindOf(el) !== "area")) chain[chain.length - 1] = el; } else chain.push(el);
    if (el.tagName === "DIALOG" || el.tagName === "MAIN") break;
  }
  return chain;
}
/** Where the choice begins: the button and not its icon, or the whole section. */
export function startOf(chain: Element[], section: boolean): number {
  const at = chain.findIndex((el) => (section ? el.matches(PARTS) && !el.matches(PRESS) : el.matches(PRESS)));
  return at >= 0 ? at : section ? Math.max(chain.length - 2, 0) : 0;
}

export function kindOf(el: Element): Kind {
  if (el.matches("dialog")) return "window";
  if (el.matches(TICK) || (el.matches("label") && el.querySelector(TICK))) return "choice";
  if (el.matches("input, select, textarea") || (el.matches("label") && el.querySelector("input, select, textarea"))) return "field";
  if (el.matches("button, summary, [role=button], a.btn")) return "button";
  if (el.matches("a[href]")) return "link";
  if (el.matches("img, .art, .cover, .thumb")) return "picture";
  if (el.matches("h1, h2, h3, h4")) return "heading";
  if (el.matches("tr")) return "row";
  if (el.matches("nav, aside")) return "menu";
  if (el.matches("header.site-head, header.work-head, thead")) return "head";
  if (el.matches("article, li, .kpi, .venue-card, .menu-item, .slide")) return "card";
  if (el.matches("section, form, footer, table, details, .panel, .hero, .kpis, .filter-bar, .modal-body, main")) return "section";
  return el.childElementCount === 0 && el.textContent?.trim() ? "text" : "area";
}

/** The words inside, up to 60 letters, without fields. */
function words(el: Element): string {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (n) => (n instanceof Element && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  let text = "";
  while (text.length < 80 && walk.nextNode()) if (walk.currentNode.nodeType === Node.TEXT_NODE) text += ` ${walk.currentNode.textContent}`;
  return short(text);
}
const short = (text: string) => { const x = text.replace(/\s+/g, " ").trim(); return x.length > 60 ? `${x.slice(0, 58).trim()}…` : x; };

function nameOf(el: Element, kind: Kind): string {
  const said = el.getAttribute("aria-label") ?? "";
  if (kind === "field" || kind === "choice") {
    const field = el.matches("label") ? el.querySelector("input, select, textarea")! : el, label = (field as HTMLInputElement).labels?.[0];
    return short(field.getAttribute("aria-label") ?? "") || (label ? words(label) : "") || short(field.getAttribute("placeholder") ?? "");
  }
  if (kind === "picture") return short(el.getAttribute("alt") ?? el.querySelector("img")?.alt ?? "");
  if (["button", "link", "heading", "text", "row"].includes(kind)) return words(el) || short(said) || short(el.getAttribute("title") ?? "");
  for (const head of el.querySelectorAll("h1, h2, h3, h4, legend, summary, .kpi > span, strong")) {
    const name = short(said) || words(head);
    if (/^\D*\p{L}/u.test(name)) return name; // a number or a price says nothing
  }
  return short(said) || words(el);
}
export const describe = (el: Element): Grabbed => { const kind = kindOf(el); return { kind, name: nameOf(el, kind) }; };

/** What the element is in, from outside to inside: at most two named sections or windows. */
export function around(el: Element): Grabbed[] {
  const found: Grabbed[] = [], known = [describe(el).name, pageName()];
  for (let up = el.parentElement; up && up !== document.body && found.length < 2; up = up.parentElement) {
    const kind = kindOf(up);
    if (!["window", "section", "card", "menu", "head"].includes(kind)) continue;
    const name = nameOf(up, kind);
    if (name && !known.includes(name)) { known.push(name); found.unshift({ kind, name }); }
  }
  return found;
}

/** The name of the open page. */
export const pageName = () => words(document.querySelector("main h1, .work-body h1, h1") ?? document.createElement("p")) || document.title;

/** A path that finds the element again, as long as the page is built the same way. */
export function selectorOf(el: Element): string {
  const path: string[] = [];
  for (let at: Element | null = el; at && at !== document.documentElement; at = at.parentElement) {
    if (/^[a-z][\w-]*$/i.test(at.id)) { path.unshift(`#${at.id}`); break; } // names made by React are left out, they change
    if (at === document.body) { path.unshift("body"); break; }
    const tag = at.tagName.toLowerCase(), same = [...(at.parentElement?.children ?? [])].filter((x) => x.tagName === at!.tagName);
    path.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(at) + 1})` : tag);
  }
  return path.join(" > ");
}
export const codeOf = (el: Element) => `<${el.tagName.toLowerCase()}${el.id ? ` id="${el.id}"` : ""}${el.getAttribute("class") ? ` class="${el.getAttribute("class")}"` : ""}>`.slice(0, 300);

/** Moves what lies under the pointer, because our shield catches the wheel and the finger. */
export function scrollUnder(x: number, y: number, dx: number, dy: number) {
  let el = document.elementsFromPoint(x, y).find((e) => !e.closest(OWN)) ?? null;
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const style = getComputedStyle(el), before = el.scrollTop + el.scrollLeft;
    if (!/auto|scroll/.test(style.overflowY + style.overflowX)) continue;
    el.scrollBy(dx, dy);
    if (el.scrollTop + el.scrollLeft !== before) return;
  }
  if (!topWindow()) window.scrollBy(dx, dy);
}

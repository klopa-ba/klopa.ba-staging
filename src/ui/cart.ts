import { useSyncExternalStore } from "react";
import { MOST, putLine, type Line } from "@/core/orders";

/* The cart of a guest. It stays in this browser until the order is sent; the server checks everything again. */

export type Cart = { slug: string; shop: string; lines: Line[]; once: string };
const KEY = "klopa-cart", listeners = new Set<() => void>();
let text: string | null | undefined, cart: Cart | null = null;

const isLine = (l: Line) => typeof l?.dish === "string" && Number.isInteger(l.qty) && l.qty > 0 && typeof l.choices === "object" && l.choices !== null && Object.values(l.choices).every(Array.isArray) && Array.isArray(l.without) && typeof l.note === "string";
function read(): Cart | null {
  let now: string | null = null;
  try { now = localStorage.getItem(KEY); } catch { /* storage is switched off: the cart then lives only on this page */ now = text ?? null; }
  if (now === text) return cart;
  text = now;
  try {
    const x = JSON.parse(now ?? "null") as Cart | null;
    cart = x && typeof x.slug === "string" && Array.isArray(x.lines) && x.lines.length && x.lines.every(isLine) ? x : null;
  } catch { cart = null; }
  return cart;
}
function write(next: Cart | null) {
  const value = next?.lines.length ? JSON.stringify(next) : null;
  try { if (value) localStorage.setItem(KEY, value); else localStorage.removeItem(KEY); } catch { text = value; cart = next?.lines.length ? next : null; }
  for (const tell of listeners) tell();
}
const listen = (tell: () => void) => { listeners.add(tell); window.addEventListener("storage", tell); return () => { listeners.delete(tell); window.removeEventListener("storage", tell); }; };

/** Like crypto.randomUUID, which a browser offers only on a secure address. */
export function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
/** Null while the page loads, and when the cart is empty. */
export const useCart = () => useSyncExternalStore(listen, read, () => null);
export const countOf = (cart: Cart | null) => cart?.lines.reduce((n, l) => n + l.qty, 0) ?? 0;
/** Every change is a new order, so it also gets a new key. See orders.once in the database. */
export const setLines = (slug: string, shop: string, lines: Line[]) => write({ slug, shop, lines, once: newId() });
export const clearCart = () => write(null);
export function addToCart(slug: string, shop: string, line: Line) {
  const now = read();
  setLines(slug, shop, putLine(now?.slug === slug ? now.lines : [], line, MOST.guest));
}

// ---------- Delivery or pickup ----------
const WAY = "klopa-way";
let lastWay: string | null = null;
const readWay = () => { try { return localStorage.getItem(WAY); } catch { return lastWay; } };
export function setWay(way: "delivery" | "pickup") {
  lastWay = way;
  try { localStorage.setItem(WAY, way); } catch { /* it then lives only on this page */ }
  for (const tell of listeners) tell();
}
/** What the guest chose last, if the shop offers it. Otherwise the first way of the shop. */
export function useWay<W extends string>(ways: W[]): W | undefined {
  const saved = useSyncExternalStore(listen, readWay, () => null);
  return ways.find((w) => w === saved) ?? ways[0];
}

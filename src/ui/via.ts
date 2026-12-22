/* Which paid place brought the customer to a shop, and what was already counted. Only in this tab, until it is closed. */
const VIA = "klopa-via", SEEN = "klopa-ads-seen";
const get = (key: string) => { try { return sessionStorage.getItem(key) ?? ""; } catch { return ""; } };
const set = (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* storage is switched off: then nothing is remembered */ } };

export const keepVia = (slug: string, kind: string) => set(VIA, `${slug}:${kind}`);
/** The last place that was opened, if it leads to this shop. */
export function viaOf(slug: string): string { const [shop, kind] = get(VIA).split(":"); return shop === slug ? kind ?? "" : ""; }
/** Those that this visitor has not seen yet. They count as seen now. */
export function freshSeen(places: string[]): string[] {
  const seen = new Set(get(SEEN).split(",").filter(Boolean)), fresh = [...new Set(places)].filter((p) => !seen.has(p));
  if (fresh.length) set(SEEN, [...seen, ...fresh].join(","));
  return fresh;
}

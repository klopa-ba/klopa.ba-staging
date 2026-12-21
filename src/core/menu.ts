/** The 14 allergens that food rules name. */
export const ALLERGENS = ["gluten", "crustaceans", "eggs", "fish", "peanuts", "soy", "milk", "nuts", "celery", "mustard", "sesame", "sulphites", "lupin", "molluscs"] as const;
export type Allergen = (typeof ALLERGENS)[number];
export const LABELS = ["hot", "vegetarian", "vegan", "gluten_free", "new", "for_two"] as const;
export type Label = (typeof LABELS)[number];

const SEAFOOD: Allergen[] = ["fish", "crustaceans", "molluscs"];
const STOPS: Partial<Record<Label, Allergen[]>> = { vegetarian: SEAFOOD, vegan: [...SEAFOOD, "milk", "eggs"], gluten_free: ["gluten"] };

/** True when a label says something that an allergen contradicts, such as vegan with milk. PostgreSQL checks the same. */
export const contradicts = (labels: Label[], allergens: Allergen[]) => labels.some((l) => STOPS[l]?.some((a) => allergens.includes(a)));

/** "12,50", "12.5" or "12" becomes 1250 feninga. Anything unclear becomes null, never a guess. */
export function parseMoney(text: string, digits = 3): number | null {
  const m = new RegExp(`^(\\d{1,${digits}})(?:[.,](\\d{1,2}))?$`).exec(text.trim());
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
export const formatAmount = (feninga: number) => `${Math.floor(feninga / 100)},${String(feninga % 100).padStart(2, "0")}`;
export const formatMoney = (feninga: number) => `${formatAmount(feninga)} KM`;

/** Small letters without č, ć, š, ž, đ and other marks, to compare names while searching. */
export const plain = (s: string) => s.toLowerCase().replaceAll("đ", "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Part of the web address: "Ćevabdžinica Soni Han" becomes "cevabdzinica-soni-han". Adds a number when it is taken. */
export function slugFor(name: string, taken: string[]): string {
  const base = plain(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50).replace(/-$/, "") || "objekat";
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!taken.includes(slug)) return slug;
  }
}

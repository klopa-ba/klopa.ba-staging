/** The three portals. Each one has its own web address. */
export const PORTALS = ["web", "business", "admin"] as const;
export type Portal = (typeof PORTALS)[number];

/** The addresses in a setting. Also understands "https://example.com/", because that is what people copy from the browser. */
export const hosts = (value: string | undefined, fallback = "") =>
  (value?.trim() || fallback).split(",").map((h) => h.trim().toLowerCase().replace(/^["']|["']$/g, "").replace(/^https?:\/\//, "").replace(/[/:].*$/, "")).filter(Boolean);

/** Which portal belongs to this address? An unknown address always gets the public website, never Business or Admin. */
export function portalFor(host: string | null, env: Record<string, string | undefined> = process.env): Portal {
  const name = (host ?? "").toLowerCase().replace(/:\d+$/, "");
  if (hosts(env.ADMIN_HOSTS, "admin.localhost").includes(name)) return "admin";
  if (hosts(env.BUSINESS_HOSTS, "business.localhost").includes(name)) return "business";
  return "web";
}

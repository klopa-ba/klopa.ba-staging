import type { Metadata } from "next";
import { BRAND } from "@/config/brand";
import NotFound from "@/ui/NotFound";
import "@/ui/styles.css";

export const metadata: Metadata = { title: BRAND.name };

/** Shown for every address that has no page. */
export default function GlobalNotFound() {
  return <html lang="bs"><body><NotFound /></body></html>;
}

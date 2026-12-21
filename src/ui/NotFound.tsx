import Link from "next/link";
import { TEXTS } from "@/i18n/texts";

/** Next.js does not tell this page the language, so it shows both. */
export default function NotFound() {
  return (
    <main className="page">
      <h1>{TEXTS["app.notFound"][0]}</h1>
      <p className="muted" lang="en">{TEXTS["app.notFound"][1]}</p>
      <p><Link href="/" className="link">{TEXTS["app.home"].join(" / ")}</Link></p>
    </main>
  );
}

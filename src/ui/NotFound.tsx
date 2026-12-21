import Link from "next/link";
import { TEXTS, type TextKey } from "@/i18n/texts";
import { Empty } from "./kit";

/** Next.js does not tell this page the language, so it shows both. */
export default function NotFound({ text = "app.notFound" }: { text?: TextKey }) {
  return <main className="page narrow"><Empty title={TEXTS[text][0]} text={TEXTS[text][1]}><Link href="/" className="btn">{TEXTS["app.home"].join(" / ")}</Link></Empty></main>;
}

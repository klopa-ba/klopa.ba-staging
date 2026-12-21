"use client";
import { TEXTS } from "@/i18n/texts";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page narrow">
      <h1>{TEXTS["app.error"][0]}</h1>
      <p className="muted" lang="en">{TEXTS["app.error"][1]}</p>
      <button className="btn light" onClick={reset}>{TEXTS["app.retry"].join(" / ")}</button>
    </main>
  );
}

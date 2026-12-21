"use client";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { DIETS, type Find } from "@/core/find";
import { translator, type Lang } from "@/i18n/texts";

type Option = { id: string; text: string };
type Props = { lang: Lang; find: Find; text: string; towns: Option[]; types: Option[]; services: Option[] };

/** Searches while the guest types. Without JavaScript the button does the same. */
export function HomeFilters({ lang, find, text, towns, types, services }: Props) {
  const t = translator(lang), router = useRouter(), form = useRef<HTMLFormElement>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [busy, startTransition] = useTransition();

  function search() {
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form.current!)) if (value) params.set(key, String(value));
    startTransition(() => router.replace(`/?${params}`, { scroll: false }));
  }
  function changed(e: React.ChangeEvent<HTMLFormElement>) {
    if (e.target.name === "town") document.cookie = `klopa_town=${encodeURIComponent(e.target.value)}; path=/; max-age=31536000; samesite=lax`;
    clearTimeout(wait.current);
    wait.current = setTimeout(search, e.target.name === "q" ? 300 : 0);
  }

  const choice = (name: string, label: string, all: string, value: string, options: Option[], none = "") => (
    <label className="field">
      <span>{label}</span>
      <select name={name} defaultValue={value || none}>
        <option value={none}>{all}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
      </select>
    </label>
  );
  return (
    <form ref={form} className="box find" role="search" aria-busy={busy} onChange={changed} onSubmit={(e) => { e.preventDefault(); clearTimeout(wait.current); search(); }}>
      <label className="field"><span>{t("home.search")}</span><input type="search" name="q" defaultValue={text} maxLength={60} placeholder={t("home.example")} /></label>
      <div className="find-row">
        {choice("town", t("admin.city"), t("home.allTowns"), find.town, towns, "all")}
        <label className="check"><input type="checkbox" name="open" defaultChecked={find.open} />{t("home.open")}</label>
      </div>
      <details open={Boolean(find.type || find.service || find.diets.length) || undefined}>
        <summary>{t("home.more")}</summary>
        <div className="find-row">
          {choice("type", t("admin.types"), t("home.allTypes"), find.type, types)}
          {choice("service", t("home.service"), t("home.allServices"), find.service, services)}
        </div>
        <div className="checks">
          {DIETS.map((d) => <label key={d} className="check"><input type="checkbox" name={d} defaultChecked={find.diets.includes(d)} />{t(`label.${d}`)}</label>)}
        </div>
      </details>
      <noscript><button className="button">{t("admin.show")}</button></noscript>
    </form>
  );
}

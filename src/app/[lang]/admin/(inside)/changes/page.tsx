import { CHANGES } from "@/i18n/changes";
import { translator, type Lang } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";

export const instant = false; // private page: read fresh for each person

export default async function ChangesPage({ params }: { params: Promise<{ lang: Lang }> }) {
  await requireAdmin();
  const { lang } = await params, t = translator(lang);
  return (
    <>
      <h1>{t("changes.title")}</h1>
      {CHANGES.map((c) => (
        <section key={c.title[1]} className="box">
          <h2>{c.title[lang === "en" ? 1 : 0]}</h2>
          <p className="muted">{c.date.split("-").reverse().join(".")}.</p>
          <ul className="log">
            {c.items.map((i) => <li key={i.en}><strong>{t(`${i.area}.name`)}</strong>{i[lang]}</li>)}
          </ul>
        </section>
      ))}
    </>
  );
}

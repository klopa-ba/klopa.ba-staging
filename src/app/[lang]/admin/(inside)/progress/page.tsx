import { AREAS, count, FUNCTIONS, stateOf, type State } from "@/config/progress";
import { plain } from "@/core/menu";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { requireAdmin } from "@/server/access";
import { Empty, Pill, WorkTitle, type Tone } from "@/ui/kit";
import { SearchForm } from "@/ui/SearchForm";

export const instant = false; // private page: read fresh for each person

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const TONE: Record<State, Tone> = { done: "green", part: "amber", no: "", skip: "blue" };
const STATES: State[] = ["done", "part", "no", "skip"];

/** The checklist: all functions of the prototype and how far staging is. */
export default async function ProgressPage({ params, searchParams }: Props) {
  await requireAdmin();
  const { lang } = await params, t = translator(lang), n = lang === "en" ? 1 : 0, chosen = await searchParams, one = (key: string) => { const x = chosen[key]; return typeof x === "string" ? x : ""; };
  const areaName = (a: string) => t(({ C: "area.web", B: "area.business", A: "area.admin", S: "progress.shared" } as Record<string, TextKey>)[a]);
  const phases = [...new Set(FUNCTIONS.map((f) => f.phase))].filter(Boolean).sort(), find = plain(one("q").trim());
  const list = FUNCTIONS.filter((f) => (!one("area") || f.id[0] === one("area")) && (!one("phase") || String(f.phase) === one("phase")) && (!one("state") || stateOf(f) === one("state")) && plain(`${f.id} ${f.name.join(" ")}`).includes(find));
  const sum = (c: ReturnType<typeof count>) => fill(t("progress.count"), { a: c.done, b: c.all, c: c.part });
  const pill = (s: State) => <Pill tone={TONE[s]}>{t(`progress.${s}`)}</Pill>;
  const pick = (name: string, label: TextKey, options: [string, string][]) => <select className="input" name={name} aria-label={t(label)} defaultValue={one(name)}><option value="">{t(label)}</option>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>;
  const box = (title: string, c: ReturnType<typeof count>) => (
    <section key={title} className="panel stack tight">
      <h2>{title}</h2>
      <div className="progress-bar" aria-hidden="true"><i style={{ width: `${(c.done / c.all) * 100}%` }} /><i style={{ width: `${(c.part / c.all) * 100}%` }} /></div>
      <p className="muted sm">{sum(c)}</p>
    </section>
  );
  return (
    <>
      <WorkTitle title={t("progress.title")} sub={t("progress.text")} />
      <div className="stack" style={{ marginBottom: 16 }}>
        {box(t("progress.all"), count(FUNCTIONS))}
        <div className="progress-boxes">{phases.map((p) => box(`${t("progress.phase")} ${p}: ${t(`phase.${p}` as TextKey)}`, count(FUNCTIONS.filter((f) => f.phase === p))))}</div>
      </div>
      <SearchForm path="/progress">
        <input className="input grow" type="search" name="q" defaultValue={one("q")} placeholder={t("progress.search")} aria-label={t("progress.search")} />
        {pick("area", "progress.areas", AREAS.map((a) => [a, areaName(a)]))}
        {pick("phase", "progress.phases", phases.map((p) => [String(p), `${t("progress.phase")} ${p}`]))}
        {pick("state", "progress.states", STATES.map((s) => [s, t(`progress.${s}`)]))}
      </SearchForm>
      {!list.length ? <Empty title={t("home.nothing")} text={t("home.nothingText")} /> : (
        <div className="table-wrap"><table>
          <thead><tr><th>{t("progress.name")}</th><th>{t("progress.phase")}</th><th>{t("progress.works")}</th><th>{t("progress.look")}</th><th>{t("progress.missing")}</th></tr></thead>
          <tbody>{list.map((f) => <tr key={f.id}><td><strong>{f.name[n]}</strong><small>{f.id}</small></td><td>{f.phase || "–"}</td><td>{pill(f.works)}</td><td>{pill(f.look)}</td><td className="sm">{f.note?.[n]}</td></tr>)}</tbody>
        </table></div>
      )}
    </>
  );
}

import type { ReactNode } from "react";
import { mayDo, SEEN_STEPS, type CaseStatus, type CaseStep, type Subject, type Topic } from "@/core/cases";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { stepCaseAction, stepComplaintAction } from "@/server/actions";
import { ActionButton } from "./ActionButton";
import { AskText } from "./AskText";
import { CASE_TONE, Pill } from "./kit";
import { clock, Rows, type Row } from "./RequestHistory";

/* One complaint or one report to Klopa: what was sent, what was done about it and what may be done now. */

export const topicText = (lang: Lang, topic: Subject | Topic, klopa: boolean) => translator(lang)((klopa ? `case.topic.${topic}` : `complaint.${topic}`) as TextKey);
export const CasePill = ({ lang, status }: { lang: Lang; status: CaseStatus }) => <Pill tone={CASE_TONE[status]}>{translator(lang)(`complaint.status.${status}`)}</Pill>;

type Step = { id: string; at: Date; step: CaseStep; text: string; by: string };
type Props = { lang: Lang; title: string; /** Under the title. */ about: ReactNode; text: string; status: CaseStatus; rows: Row[]; steps: Step[]; /** Written instead of the steps when there are none. */ noSteps?: string; children?: ReactNode };

export function CaseItem({ lang, title, about, text, status, rows, steps, noSteps, children }: Props) {
  const t = translator(lang), when = clock(lang);
  return (
    <details className="request-item" open={status !== "resolved"}>
      <summary><span className="grow"><strong>{title}</strong><small>{about}</small></span><CasePill lang={lang} status={status} /></summary>
      <Rows lang={lang} rows={[["case.text", <span key="text" className="wrap-text">{text}</span>], ...rows]} />
      {(steps.length > 0 || noSteps) && <h3 className="sm">{t("contact.steps")}</h3>}
      {steps.length > 0 ? <ol className="contact-steps">{steps.map((s) => <li key={s.id}><strong>{t(`case.step.${s.step}`)}</strong>{s.text && `: ${s.text}`}<small>{s.by && `${s.by} · `}<span className="num">{when.format(s.at)}</span></small></li>)}</ol> : noSteps && <p className="sm muted">{noSteps}</p>}
      {children}
    </details>
  );
}

const ASKS: { step: Exclude<CaseStep, "take">; field: TextKey; look: string }[] = [
  { step: "done", field: "case.outcome", look: "green small" }, { step: "answer", field: "case.answer", look: "light small" }, { step: "note", field: "case.note", look: "light small" }, { step: "reopen", field: "req.reason", look: "light small" },
];
/** `klopa`: a report that Klopa answers. `mine`: this Admin already has it. */
export function CaseButtons({ lang, id, status, about, klopa, mine }: { lang: Lang; id: string; status: CaseStatus; about: string; klopa?: boolean; mine?: boolean }) {
  const action = klopa ? stepCaseAction : stepComplaintAction;
  return (
    <div className="row wrap">
      {mayDo(status, "take", klopa) && !mine && <ActionButton lang={lang} action={action} fields={{ id, step: "take" }} label="contact.do.take" about={about} look="small" said="done.saved" />}
      {ASKS.filter((a) => mayDo(status, a.step, klopa)).map(({ step, field, look }) => (
        <AskText key={step} lang={lang} action={action} fields={{ id, step }} about={about} label={`case.do.${step}`} title={`case.do.${step}`} field={field} name="caseText" most={400} look={look} sure={step === "done" ? "green" : ""}
          hint={(SEEN_STEPS as readonly string[]).includes(step) ? (klopa ? "case.seenSender" : "case.seenCustomer") : klopa ? "case.insideKlopa" : "case.insideShop"} />
      ))}
    </div>
  );
}

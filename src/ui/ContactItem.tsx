import type { ReactNode } from "react";
import { mayStep, type StepName } from "@/core/contacts";
import { translator, type Lang, type TextKey } from "@/i18n/texts";
import { stepContactAction, takeContactAction } from "@/server/actions";
import type { Contact } from "@/server/contacts";
import { ActionButton } from "./ActionButton";
import { AskText } from "./AskText";
import { Pill, type Tone } from "./kit";
import { answerText, clock, Rows } from "./RequestHistory";

const TONE: Record<string, Tone> = { open: "amber", done: "green", wrong: "red" };
/** What is written at each step, and how the button looks. */
const ASKS: { step: Exclude<StepName, "take">; field: TextKey; look: string }[] = [
  { step: "done", field: "contact.outcome", look: "green small" }, { step: "next", field: "contact.next", look: "light small" }, { step: "note", field: "crm.text", look: "light small" },
  { step: "reopen", field: "req.reason", look: "light small" }, { step: "wrong", field: "req.reason", look: "light small" },
];

/** One contact of a shop with Klopa: who, what, the steps and how it ended. */
export function ContactItem({ lang, c, branch }: { lang: Lang; c: Contact; branch: string }) {
  const t = translator(lang), when = clock(lang), name = c.who || t("req.unknown"), or = (x: string | null) => x ?? t("req.unknown"), old = c.contactAt === null, fields = { branch, id: c.id };
  const who: ReactNode = c.known ? `${c.who}, ${t(`role.${c.role}` as TextKey)}` : c.who ? <>{c.who}<br /><small>{t("contact.unconfirmed")}</small></> : t("req.unknown");
  return (
    <details className="request-item" open={c.state === "open"}>
      <summary><span className="grow"><strong>{name}</strong><small>{t(`contact.kind.${c.kind}` as TextKey)} · <span className="num">{when.format(c.contactAt ?? c.writtenAt)}</span></small>{c.state !== "open" && <span className="wrap-text">{c.text.length > 90 ? `${c.text.slice(0, 90)}…` : c.text}</span>}</span><Pill tone={TONE[c.state ?? ""]}>{t(`contact.state.${c.state ?? "unknown"}`)}</Pill></summary>
      <Rows lang={lang} rows={[
        ["contact.text", <span key="text" className="wrap-text">{c.text}</span>],
        ["contact.who", who],
        ["contact.when", c.contactAt ? when.format(c.contactAt) : t("req.unknown")],
        ["contact.written", answerText(lang, or(c.writtenBy), c.writtenAt)],
        ["contact.takenBy", c.takenBy ?? t(old && !c.steps.length ? "req.unknown" : "contact.nobody")],
        c.state === "open" && c.next !== "" && ["contact.next", <strong key="next">{c.next}</strong>],
        c.doneAt !== null && ["contact.outcome", c.outcome],
        c.doneAt !== null && ["contact.doneBy", answerText(lang, or(c.doneBy), c.doneAt)],
      ]} />
      {c.steps.length > 0 && <><h3 className="sm">{t("contact.steps")}</h3><ol className="contact-steps">{c.steps.map((s) => <li key={s.id}><strong>{t(`contact.step.${s.step}`)}</strong>{s.text && `: ${s.text}`}<small>{or(s.by)} · <span className="num">{when.format(s.at)}</span></small></li>)}</ol></>}
      <div className="row wrap">
        {mayStep(c.state, "take") && !c.mine && <ActionButton lang={lang} action={takeContactAction} fields={fields} label="contact.do.take" about={name} look="small" said="done.saved" />}
        {ASKS.filter((a) => mayStep(c.state, a.step)).map(({ step, field, look }) => <AskText key={step} lang={lang} action={stepContactAction} fields={{ ...fields, step }} about={name} label={`contact.do.${step}`} title={`contact.do.${step}`} field={field} name="text" hint={step === "wrong" ? "contact.wrongHint" : "contact.hint"} look={look} sure={step === "wrong" ? "danger" : step === "done" ? "green" : ""} />)}
      </div>
    </details>
  );
}

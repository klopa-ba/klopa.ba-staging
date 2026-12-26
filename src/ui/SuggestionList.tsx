"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PORTALS } from "@/config/portals";
import { localTime } from "@/core/hours";
import { deviceOf, LONGEST, planText, showLink, STATUSES, type Priority, type SuggestionStatus } from "@/core/suggestions";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { timeLabel } from "@/i18n/when";
import { addSuggestionAction, changeSuggestionAction, commentSuggestionAction, deleteSuggestionAction, markSuggestionSeenAction } from "@/server/actions";
import type { Suggestion } from "@/server/suggestions";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Avatar } from "./Avatar";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { Pill, type Tone } from "./kit";
import { Modal } from "./Modal";
import { dateText, orderDate } from "./order-text";
import { Choice } from "./Segment";
import { ContentFields } from "./SuggestionFields";
import { toast } from "./toast";

const STATUS_TONE: Record<SuggestionStatus, Tone> = { new: "blue", agreed: "accent", progress: "amber", done: "green", rejected: "" };
const PRIORITY_TONE: Record<Priority, Tone> = { high: "red", medium: "amber", low: "" };

/** A version of the change log. The newest one is first. */
type Version = { number: number; title: string };
type Tab = "talk" | "info" | "history";
const never = () => () => {};
type Event = Suggestion["events"][number];
const said = (s: Suggestion) => s.events.filter((e) => e.what === "comment"), isChange = (e: Event): e is Event & { what: Exclude<Event["what"], "comment"> } => e.what !== "comment";

/** The list in Admin, with ticks to copy some of them for a plan. */
export function SuggestionList({ lang, list, versions, today, first }: { lang: Lang; list: Suggestion[]; versions: Version[]; today: string; /** The bell opens the only suggestion of the list, at this part. */ first?: Tab }) {
  const router = useRouter(), inBrowser = useSyncExternalStore(never, () => true, () => false); // a window cannot be drawn on the server
  const t = translator(lang), [ticked, setTicked] = useState<string[]>([]), [openId, setOpen] = useState(first ? list[0].id : ""), [tab, setTab] = useState<Tab>(first ?? "info"), [text, setText] = useState(""), chosen = list.filter((s) => ticked.includes(s.id)), open = list.find((s) => s.id === openId);
  const all = chosen.length === list.length, tick = (id: string) => setTicked(ticked.includes(id) ? ticked.filter((x) => x !== id) : [...ticked, id]);
  const show = (id: string, part: Tab) => { setTab(part); setOpen(id); };
  /** What was read is not new any more, and the address of the bell does not open the window again. Only now, so a row under "new comments" does not vanish during the conversation. */
  async function close(read?: string) {
    setOpen("");
    if (read && open?.unread) await markSuggestionSeenAction(read).catch(() => {}); // stays new when it fails
    if (first && open) router.replace(`/suggestions?status=all&q=%23${open.number}`, { scroll: false });
    else router.refresh();
  }
  const when = (at: number) => (localTime(new Date(at)).day === today ? `${t("venue.today")} ${timeLabel(at)}` : dateText(at));
  async function copy() {
    const plan = planText(chosen.map((s) => ({ ...s, comments: said(s).map((e) => ({ who: e.who, text: e.after })) })), {
      title: t("adm.suggestions"), portal: (x) => t(`sg.portal.${x}`), type: (x) => t(`sg.type.${x}`), priority: (x) => t(`sg.priority.${x}`), status: (x) => t(`sg.status.${x}`), device: (x) => t(`sg.device.${x}`),
      why: t("sg.whyShort"), note: t("sg.outcome"), version: t("sg.version"), comment: t("sg.comment"), by: t("sg.by"), link: t("sg.link"), code: t("sg.code"),
    });
    try { await navigator.clipboard.writeText(plan); toast(fill(t("sg.copied"), { n: chosen.length })); } catch { setText(plan); } // the browser may refuse, then the text is shown
  }
  return (
    <>
      <div className="row between wrap sg-tools">
        <label className="check"><input type="checkbox" checked={all} onChange={() => setTicked(all ? [] : list.map((s) => s.id))} />{t("sg.all")}</label>
        <button type="button" className="btn small ink" disabled={!chosen.length} onClick={copy}><Icon name="file" />{t("sg.copy")}{chosen.length > 0 && ` (${chosen.length})`}</button>
      </div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t("adm.suggestions")}><table className="sg-table">
        <thead><tr><th><span className="sr-only">{t("sg.copy")}</span></th><th>{t("sg.no")}</th><th>{t("sg.one")}</th><th>{t("sg.portal")}</th><th>{t("sg.type")}</th><th>{t("sg.priority")}</th><th>{t("admin.filter")}</th><th>{t("sg.by")}</th><th>{t("sg.talk")}</th><th><span className="sr-only">{t("orders.details")}</span></th></tr></thead>
        <tbody>{list.map((s) => {
          const last = said(s).at(-1);
          return (
            <tr key={s.id}>
              <td><input type="checkbox" checked={ticked.includes(s.id)} onChange={() => tick(s.id)} aria-label={fill(t("sg.tick"), { n: s.number })} /></td>
              <td><b className="num">#{s.number}</b></td>
              <td className="sg-what"><p>{s.text}</p><small>{s.place}</small></td>
              <td>{t(`sg.portal.${s.portal}`)}</td>
              <td>{t(`sg.type.${s.type}`)}</td>
              <td><Pill tone={PRIORITY_TONE[s.priority]}>{t(`sg.short.${s.priority}`)}</Pill></td>
              <td><Pill tone={STATUS_TONE[s.status]}>{t(`sg.status.${s.status}`)}</Pill>{s.version && <small><Link className="link" href={`/changes#v${s.version}`}>{fill(t("sg.inVersion"), { n: s.version })}</Link></small>}</td>
              <td className="sg-who">{s.author}<small className="muted">{dateText(s.at)}</small></td>
              <td className="sg-chat"><button type="button" className={s.unread ? "new" : ""} aria-label={`${fill(t("sg.openTalk"), { n: s.number, c: s.comments })}${s.unread ? `, ${fill(t("sg.unreadN"), { n: s.unread })}` : ""}`} onClick={() => show(s.id, "talk")}><span><Icon name="chat" /><b className="num">{s.comments}</b>{s.unread > 0 && <em>{fill(t("sg.unreadN"), { n: s.unread })}</em>}</span>{last && <small>{last.who}<br />{when(last.at)}</small>}</button></td>
              <td><button type="button" className="btn light small" aria-label={`${t("orders.details")}: #${s.number}`} onClick={() => show(s.id, "info")}>{t("orders.details")}</button></td>
            </tr>
          );
        })}</tbody>
      </table></div>
      {open && inBrowser && <Details key={open.id} lang={lang} s={open} versions={versions} first={tab} when={when} onClose={close} />}
      {text && <Modal lang={lang} title={t("sg.copy")} sub={t("sg.copyHand")} wide onClose={() => setText("")}><textarea className="input sg-plan" readOnly rows={16} value={text} aria-label={t("sg.copy")} onFocus={(e) => e.target.select()} /></Modal>}
    </>
  );
}

function Details({ lang, s, versions, first, when, onClose }: { lang: Lang; s: Suggestion; versions: Version[]; first: Tab; when: (at: number) => string; onClose: (/** The last comment that was seen. */ read?: string) => void }) {
  const t = translator(lang), [status, setStatus] = useState(s.status), word = (what: string, x: string) => (["type", "priority", "status"].includes(what) ? t(`sg.${what}.${x}` as TextKey) : x || "–");
  const [tab, setTab] = useState(first), talk = said(s), history = s.events.filter(isChange);
  const [read, setRead] = useState(first === "talk"), close = () => onClose(read ? talk.at(-1)?.id : undefined);
  // The newest comment is at the end, as in a conversation.
  const box = useRef<HTMLElement>(null);
  useEffect(() => { const body = box.current?.closest(".modal-body"); if (tab === "talk" && body) body.scrollTop = body.scrollHeight; }, [tab, talk.length]);
  const pick = (id: string) => { setTab(id as Tab); if (id === "talk") setRead(true); };
  const seen = [s.viewer && t(`sg.viewer.${s.viewer}` as TextKey), s.shop, s.width && `${t(`sg.device.${deviceOf(s.width)}`)} ${s.width} × ${s.height}`].filter(Boolean).join(" · ");
  return (
    <Modal lang={lang} title={`#${s.number} ${t(`sg.portal.${s.portal}`)}`} sub={s.place} wide onClose={close}>
      <div className="sg-text"><p>{s.text}</p></div>
      <div><Choice label={t("orders.details")} chosen={tab} options={[{ id: "talk", text: fill(t("sg.commentsN"), { n: talk.length }) }, { id: "info", text: t("orders.details") }, { id: "history", text: fill(t("sg.historyN"), { n: history.length }) }]} onPick={pick} /></div>
      <section ref={box} className="sg-talk" hidden={tab !== "talk"}>
        {!talk.length && <p className="muted sm">{t("sg.noComments")}</p>}
        {talk.length > 0 && <ul>{talk.map((e) => <li key={e.id}><Avatar name={e.who} /><div className={e.fresh ? "new" : ""}><p><strong>{e.who}</strong> <small>{when(e.at)}{when(e.at) === dateText(e.at) && ` ${timeLabel(e.at)}`}</small>{e.fresh && <> <Pill tone="amber">{t("feed.new")}</Pill></>}</p><span className="sg-said">{e.after}</span></div></li>)}</ul>}
        <ActionForm lang={lang} action={commentSuggestionAction} button="sg.addComment">
          <input type="hidden" name="id" value={s.id} />
          <TextField label={t("sg.comment")} name="sgComment" required minLength={2} maxLength={LONGEST.comment} rows={2} />
        </ActionForm>
      </section>
      <div className="sg-info" hidden={tab !== "info"}>
      <dl className="detail-list">
        <dt>{t("sg.by")}</dt><dd>{s.author}{!s.known && ` (${t("sg.typed")})`}, {orderDate(s.at)}</dd>
        {seen && <><dt>{t("sg.seen")}</dt><dd>{seen}</dd></>}
        {s.url && <><dt>{t("sg.link")}</dt><dd><a className="link" href={showLink(s)} target="_blank" rel="noopener">{t(s.selector ? "sg.show" : "sg.openPage")}</a></dd></>}
        {s.code && <><dt>{t("sg.code")}</dt><dd><code className="wrap-text">{s.code}</code></dd></>}
      </dl>
      <ActionForm lang={lang} action={changeSuggestionAction} button="shop.save" keep onDone={close} beside={<ActionButton lang={lang} action={deleteSuggestionAction} fields={{ id: s.id }} label="cat.delete" about={`#${s.number}`} look="danger" ask={{ title: fill(t("sg.deleteAsk"), { n: s.number }), text: t("sg.deleteText") }} said="done.deleted" />}>
        <input type="hidden" name="id" value={s.id} />
        <div className="field-row">
          <Select label={t("admin.filter")} name="sgStatus" value={status} onChange={(e) => setStatus(e.target.value as SuggestionStatus)}>{STATUSES.map((x) => <option key={x} value={x}>{t(`sg.status.${x}`)}</option>)}</Select>
          {status === "done" && <Select label={t("sg.version")} name="sgVersion" defaultValue={s.status === "done" ? s.version ?? "" : versions[0]?.number} hint={t("sg.versionHint")}><option value="">{t("sg.noVersion")}</option>{versions.map((v) => <option key={v.number} value={v.number}>{v.number}. {v.title}</option>)}</Select>}
        </div>
        <TextField label={t("sg.outcome")} name="sgOutcome" defaultValue={s.outcome} maxLength={LONGEST.outcome} rows={3} hint={t("sg.outcomeHint")} />
        <ContentFields lang={lang} is={s} />
      </ActionForm>
      </div>
      <section className="sg-past" hidden={tab !== "history"}>
        {!history.length && <p className="muted sm">{t("sg.quiet")}</p>}
        {history.map((e) => (
          <div key={e.id} className="list-line"><span className="grow">{t(`sg.did.${e.what}`)}{["type", "priority", "status", "version"].includes(e.what) ? `: ${word(e.what, e.before)} → ${word(e.what, e.after)}` : <><br />{t("sg.before")}: {e.before || "–"}</>}<br /><small>{e.who}, {orderDate(e.at)}</small></span></div>
        ))}
      </section>
    </Modal>
  );
}

export function AddSuggestion({ lang }: { lang: Lang }) {
  const t = translator(lang), [once, setOnce] = useState(""), close = () => setOnce("");
  return (
    <>
      <button type="button" className="btn" onClick={() => setOnce(crypto.randomUUID())}><Icon name="plus" />{t("sg.add")}</button>
      {once && (
        <Modal lang={lang} title={t("sg.add")} onClose={close}>
          <ActionForm lang={lang} action={addSuggestionAction} button="shop.save" onDone={close} beside={<button type="button" className="btn light" onClick={close}>{t("app.back")}</button>}>
            <input type="hidden" name="once" value={once} />
            <div className="field-row">
              <Select label={t("sg.portal")} name="portal" defaultValue="web">{PORTALS.map((p) => <option key={p} value={p}>{t(`sg.portal.${p}`)}</option>)}</Select>
              <Field label={t("sg.place")} name="sgPlace" minLength={2} maxLength={LONGEST.place} placeholder={t("sg.placePh")} />
            </div>
            <ContentFields lang={lang} />
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

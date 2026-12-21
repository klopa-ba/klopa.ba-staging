"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { freeTables, HOLDS, isBlocked, LEADS, pickTable, REASONS, SEAT_EARLY } from "@/core/bookings";
import { localTime, MIN } from "@/core/hours";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { dayLabel, timeLabel, whenLabel } from "@/i18n/when";
import { approvalAction, blockPhoneAction, blockTimeAction, bookingRulesAction, chooseTablesAction, freeTimeAction, pauseServiceAction, refuseBookingAction, reportPhoneAction, unblockPhoneAction, visitAction } from "@/server/actions";
import type { ListedBooking, Reservations as Data } from "@/server/bookings";
import { ActionButton, useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { BookForm, SeatPicker } from "./BookForm";
import { Field, Select } from "./Field";
import { FloorWork, type View, type WorkHandle } from "./FloorPlan";
import { BookingPill } from "./GuestBookings";
import { Icon } from "./Icon";
import { Count, Empty, Pill, WorkTitle } from "./kit";
import { Modal } from "./Modal";
import { Choice } from "./Segment";
import { toast } from "./toast";

type Shop = { id: string; name: string };
type Common = { lang: Lang; branch: string; data: Data; manages: boolean };
type Tab = "list" | "live" | "calendar" | "tables";
const VIEW: Record<Exclude<Tab, "list">, View> = { live: "live", calendar: "timeline", tables: "edit" };
const EVERY = 30_000;

/** The page of the shop: the list, the floor plan now, the calendar and the tables. */
export function Reservations({ lang, shop, data, manages, settings, paused }: { lang: Lang; shop: Shop; data: Data; manages: boolean; settings: string; paused: boolean }) {
  const t = translator(lang), router = useRouter(), [tab, setTab] = useState<Tab>("list"), [adding, setAdding] = useState(false);
  const plan = useRef<WorkHandle>(null), day = useRef<string | null>(null), common = { lang, branch: shop.id, data, manages };
  const waiting = data.bookings.filter((b) => b.shown === "pending").length, before = useRef(waiting);

  useEffect(() => {
    if (waiting > before.current) toast(translator(lang)("book.newAsk"));
    before.current = waiting;
  }, [waiting, lang]);
  useEffect(() => {
    if (tab !== "list") return;
    const timer = setInterval(() => { if (!document.hidden && !document.querySelector("#modal[open]")) router.refresh(); }, EVERY);
    return () => clearInterval(timer);
  }, [tab, router]);

  function open(next: string) {
    const to = next as Tab;
    if (to !== "list" && plan.current) return plan.current.show(VIEW[to]); // the plan itself says when it has changed
    if (to === "list") router.refresh();
    setTab(to);
  }
  const tabs: { id: Tab; text: TextKey; icon?: "table" | "calendar" }[] = [{ id: "list", text: "book.tabList" }, { id: "live", text: "floor.live", icon: "table" }, { id: "calendar", text: "book.calendar", icon: "calendar" }, ...(manages ? [{ id: "tables" as const, text: "book.tablesTab" as const, icon: "table" as const }] : [])];
  return (
    <div className="reservation-workspace">
      <WorkTitle title={t("service.reservations")} sub={t("book.sub")}>
        {manages && data.service && <ActionButton lang={lang} action={pauseServiceAction} fields={{ branch: shop.id, service: "reservations", on: String(paused) }} label={paused ? "book.resume" : "book.pause"} look="light" />}
        {data.service && data.shop.tables.length > 0 && <button type="button" className="btn" onClick={() => (plan.current ? plan.current.add() : setAdding(true))}><Icon name="plus" />{t("book.new")}</button>}
      </WorkTitle>
      {!data.service ? <p className="notice amber spaced">{t("book.offNote")}</p> : paused && <p className="notice amber spaced">{t("book.pausedNote")}</p>}
      {!data.shop.tables.length && <p className="notice amber spaced">{t("book.noTablesShop")}</p>}
      <div className="filter-bar"><Choice label={t("service.reservations")} chosen={tab} options={tabs.map((x) => ({ id: x.id, text: t(x.text), icon: x.icon }))} onPick={open} /></div>
      {tab === "list" ? <List {...common} /> : (
        <FloorWork lang={lang} branch={shop.id} name={shop.name} view={VIEW[tab]} settings={settings} manages={manages} handleRef={plan} dayRef={day} onView={(view) => setTab(view === "edit" ? "tables" : view === "timeline" ? "calendar" : "live")} />
      )}
      {adding && <BookForm staff lang={lang} branch={shop.id} name={shop.name} now={data.now} shop={{ ...data.shop, on: true }} onClose={() => setAdding(false)} onRefused={() => router.refresh()} />}
    </div>
  );
}

function List(props: Common) {
  const { lang, data } = props, t = translator(lang), { bookings: all, today, now } = data, [view, setView] = useState("today");
  const waiting = all.filter((b) => b.shown === "pending"), rest = all.filter((b) => b.shown !== "pending");
  const views: Record<string, ListedBooking[]> = { today: rest.filter((b) => b.day === today), next: rest.filter((b) => b.day > today), past: rest.filter((b) => b.day < today).reverse().slice(0, 60) };
  const coming = (list: ListedBooking[]) => list.filter((b) => ["confirmed", "seated", "done"].includes(b.shown)), guests = (list: ListedBooking[]) => list.reduce((n, b) => n + b.guests, 0);
  const next = all.find((b) => b.shown === "confirmed" && b.at > now), missed = all.filter((b) => b.shown === "noshow" && b.at > now - 30 * 1440 * MIN), list = views[view];
  const number = (label: TextKey, value: string | number, note: string) => <div className="kpi"><small>{t(label)}</small><strong className="num">{value}</strong><small>{note}</small></div>;
  const byDay = (rows: ListedBooking[], count: boolean) => [...Map.groupBy(rows, (b) => b.day)].map(([day, part]) => (
    <div key={day}><h3>{dayLabel(lang, day, today)} {count && <small>{plural(lang, guests(coming(part)), "guests")}</small>}</h3>{part.toSorted((a, b) => a.at - b.at).map((b) => <Row key={b.id} {...props} b={b} />)}</div>
  ));
  return (
    <>
      <div className="kpis">
        {number("book.waiting", waiting.length, plural(lang, guests(waiting), "guests"))}
        {number("floor.todayBookings", coming(views.today).length, plural(lang, guests(coming(views.today)), "guests"))}
        {number("book.nextOne", next ? timeLabel(next.at) : "–", next ? `${dayLabel(lang, next.day, today).split(" · ")[0]}, ${next.name} · ${plural(lang, next.guests, "guests")}` : t("book.noneAhead"))}
        {number("book.status.noshow", guests(missed), fill(t("floor.noShowBookings"), { n: missed.length }))}
      </div>
      <section className="panel spaced book-list"><h2>{t("floor.newRequests")} <Count n={waiting.length} /></h2>{waiting.length ? byDay(waiting, false) : <p className="sm muted">{t("floor.noRequests")}</p>}</section>
      <div className="filter-bar"><Choice label={t("book.day")} chosen={view} onPick={setView} options={[{ id: "today", text: `${t("venue.today")} (${views.today.length})` }, { id: "next", text: `${t("book.next")} (${views.next.length})` }, { id: "past", text: t("book.past") }]} /></div>
      {list.length ? <section className="panel book-list">{byDay(list, true)}</section> : !waiting.length && <Empty title={t("book.emptyTitle")} text={t("book.emptyText")} pic="coffee" />}
      {props.manages && <details className="panel spaced"><summary>{t("book.rules")}</summary><Approval {...props} /><BlockedTimes {...props} /><Rules {...props} /></details>}
      {props.manages && <details className="panel spaced"><summary>{t("book.phones")}{data.phones.length > 0 && ` (${data.phones.length})`}</summary><BlockedPhones {...props} /></details>}
    </>
  );
}

function Row(props: Common & { b: ListedBooking }) {
  const { lang, branch, data, manages, b } = props, t = translator(lang), [open, setOpen] = useState<"" | "assign" | "confirm" | "refuse" | "phone">("");
  const names = b.tableIds.flatMap((id) => data.shop.tables.find((x) => x.id === id)?.name ?? []), s = b.shown, fields = { branch, id: b.id };
  const step = (name: string, label: TextKey, look: string) => <ActionButton lang={lang} action={visitAction} fields={{ ...fields, step: name }} label={label} about={b.name} look={`${look} small`} said="done.saved" />;
  const button = (what: typeof open, label: TextKey, look: string) => <button type="button" className={`btn ${look} small`} aria-label={`${t(label)}: ${b.name}`} onClick={() => setOpen(what)}>{t(label)}</button>;
  const canBlock = manages && b.missed > 0 && b.phoneKey && !data.phones.some((p) => p.phone_key === b.phoneKey);
  return (
    <div className="book-row">
      <b className="book-time num">{timeLabel(b.at)}<small>{timeLabel(b.end)}</small></b>
      <div className="grow">
        <strong>{b.name}</strong> <span className="book-size"><Icon name="users" />{plural(lang, b.guests, "guests")}</span>
        {s === "pending" && b.tableIds.length > 1 && <> <Pill tone="amber">{t("book.groupPending")}</Pill></>}
        {b.missed > 0 && <> <Pill tone="red">{fill(t("book.missed"), { n: b.missed })}</Pill></>}
        {b.source === "staff" && <> <Pill tone="blue">{t("book.byStaff")}</Pill></>}
        <small>{b.phone && <a href={`tel:${b.phone.replace(/[^+0-9]/g, "")}`}>{b.phone}</a>}{b.area && ` · ${b.area}`}{b.note && <> <span className="mod say">„{b.note}“</span></>}{b.reason && ` ${t(`book.reason.${b.reason as "full"}`)}`}</small>
      </div>
      <div className="stack tight">
        <strong>{names.length ? fill(t(names.length > 1 ? "book.tablesN" : "book.tableN"), { n: names.join(", ") }) : t("book.unassigned")}</strong>
        {["pending", "confirmed", "seated"].includes(s) && button("assign", names.length ? "book.changeTable" : "book.assign", "light")}
      </div>
      <BookingPill lang={lang} shown={s} />
      <div className="row wrap">
        {s === "pending" && <>{button("confirm", "book.confirm", "green")}{button("refuse", "book.decline", "light")}</>}
        {s === "confirmed" && b.at - data.now <= SEAT_EARLY * MIN && b.day === data.today && step("seat", "book.arrived", "green")}
        {s === "confirmed" && b.at > data.now && button("refuse", "book.cancel", "light")}
        {(s === "confirmed" || (s === "done" && b.status === "confirmed")) && b.at <= data.now && step("noshow", "book.noshow", "light")}
        {s === "seated" && step("finish", "floor.finishVisit", "green")}
        {canBlock && button("phone", "book.phoneBlock", "light")}
      </div>
      {(open === "assign" || open === "confirm") && <Assign {...props} confirm={open === "confirm"} onClose={() => setOpen("")} />}
      {open === "refuse" && (
        <Modal lang={lang} title={t(s === "pending" ? "book.declineTitle" : "book.cancelTitle")} onClose={() => setOpen("")}>
          <ActionForm lang={lang} action={refuseBookingAction} button={s === "pending" ? "book.decline" : "book.cancelYes"} look="danger" className="stack" onDone={() => setOpen("")} beside={<button type="button" className="btn light" onClick={() => setOpen("")}>{t("app.back")}</button>}>
            <input type="hidden" name="branch" value={branch} /><input type="hidden" name="id" value={b.id} />
            <p>{b.name}, {whenLabel(lang, b.at, data.today)}, {plural(lang, b.guests, "guests")}</p>
            <Select label={t("book.reason")} name="reason">{REASONS.map((r) => <option key={r} value={r}>{t(`book.reason.${r}`)}</option>)}</Select>
            {b.phone && <p className="sm muted">{fill(t("book.tellGuest"), { n: b.phone })}</p>}
          </ActionForm>
        </Modal>
      )}
      {open === "phone" && <Modal lang={lang} title={t("book.phoneBlock")} onClose={() => setOpen("")}><PhoneForm {...props} phone={b.phone} name={b.name} onDone={() => setOpen("")} /></Modal>}
    </div>
  );
}

/** Tables for one reservation, also as the last step before saying yes. */
function Assign({ lang, branch, data, b, confirm, onClose }: Common & { b: ListedBooking; confirm: boolean; onClose: () => void }) {
  const t = translator(lang), at = b.status === "seated" ? data.now : b.at, ask = { at, guests: b.guests, duration: Math.max(1, Math.ceil((b.end - at) / MIN)), skip: b.id };
  const free = freeTables(data.shop, ask), first = b.tableIds.filter((id) => free.some((x) => x.id === id)), one = pickTable(data.shop, ask), [chosen, setChosen] = useState(first.length ? first : one ? [one] : []);
  return (
    <Modal lang={lang} title={t("book.assign")} onClose={onClose}>
      <ActionForm lang={lang} action={chooseTablesAction} button={confirm ? "book.confirm" : "shop.save"} className="stack" keep onDone={onClose}>
        <input type="hidden" name="branch" value={branch} /><input type="hidden" name="id" value={b.id} />{confirm && <input type="hidden" name="confirm" value="1" />}
        <p>{b.name} · {whenLabel(lang, b.at, data.today)} · {plural(lang, b.guests, "guests")}</p>
        {isBlocked(data.shop, at, b.end) && <p className="notice amber">{t("book.conflict")}</p>}
        {free.length ? <SeatPicker lang={lang} tables={free} chosen={chosen} onChange={setChosen} /> : <p className="notice amber">{t("book.conflict")}</p>}
        {confirm && b.phone && <p className="sm muted">{fill(t("book.tellGuest"), { n: b.phone })}</p>}
      </ActionForm>
    </Modal>
  );
}

function Approval({ lang, branch, data }: Common) {
  const t = translator(lang), [run, busy] = useAction(lang), auto = data.shop.rules.auto, chosen = auto ? "auto" : "manual";
  return (
    <section className="panel row between wrap spaced">
      <div className="grow"><h3>{t("book.approval")}</h3><p className="sm">{t(`book.how.hint.${chosen}`)} {t("book.keep")}</p></div>
      <Choice label={t("book.approval")} chosen={chosen} busy={busy} options={[{ id: "manual", text: t("book.manual") }, { id: "auto", text: t("book.auto") }]} onPick={(id) => { if (id !== chosen) run(approvalAction, { branch, auto: String(id === "auto") }, () => toast(t("done.saved"))); }} />
    </section>
  );
}

function BlockedTimes({ lang, branch, data }: Common) {
  const t = translator(lang), when = (at: number) => { const { day, time } = localTime(new Date(at)); return `${dayLabel(lang, day, data.today)}, ${time}`; };
  return (
    <section className="panel stack spaced">
      <h2>{t("book.block")}</h2><p className="sm muted">{t("book.blockHint")}</p>
      <ActionForm lang={lang} action={blockTimeAction} button="book.block" className="stack">
        <input type="hidden" name="branch" value={branch} />
        <div className="field-row"><Field label={t("book.from")} name="from" type="datetime-local" min={`${data.today}T00:00`} /><Field label={t("book.until")} name="until" type="datetime-local" min={`${data.today}T00:00`} /></div>
      </ActionForm>
      {data.blocks.map((b) => <div key={b.id} className="list-line"><span className="grow">{when(b.start)} – {when(b.end)}</span><ActionButton lang={lang} action={freeTimeAction} fields={{ branch, id: b.id }} label="book.remove" about={when(b.start)} look="light small" /></div>)}
    </section>
  );
}

function Rules({ lang, branch, data }: Common) {
  const t = translator(lang), r = data.shop.rules, seats = data.shop.tables.reduce((n, x) => n + x.seats, 0), hours = (m: number) => (m < 60 ? `${m} min` : `${String(m / 60).replace(".", lang === "en" ? "." : ",")} h`);
  return (
    <section className="panel stack book-setup">
      <h2>{t("book.rules")}</h2>
      <ActionForm key={JSON.stringify(r)} lang={lang} action={bookingRulesAction} button="shop.save" className="stack" keep>
        <input type="hidden" name="branch" value={branch} />
        <fieldset className="stack tight"><legend className="label">{t("book.how")}</legend>
          <div className="radio-cards">{(["auto", "manual"] as const).map((k) => <label key={k} className="radio-card"><input type="radio" name="auto" value={String(k === "auto")} defaultChecked={r.auto === (k === "auto")} /><span><strong>{t(`book.how.${k}`)}</strong><br /><small>{t(`book.how.hint.${k}`)}</small></span></label>)}</div>
        </fieldset>
        <div className="field-row">
          <Field label={t("book.seats")} name="seats" type="number" min={1} max={500} defaultValue={r.seats} hint={seats ? fill(t("book.seatsHint"), { n: seats }) : t("book.seatsHint0")} />
          <Field label={t("book.max")} name="max_guests" type="number" min={1} max={50} defaultValue={r.max_guests} hint={t("book.maxHint")} />
        </div>
        <div className="field-row">
          <Select label={t("book.hold")} name="hold_minutes" defaultValue={r.hold_minutes}>{HOLDS.map((m) => <option key={m} value={m}>{hours(m)}</option>)}</Select>
          <Select label={t("book.lead")} name="lead_minutes" defaultValue={r.lead_minutes}>{LEADS.map((m) => <option key={m} value={m}>{hours(m)}</option>)}</Select>
        </div>
        <p className="sm muted">{t("book.hoursHint")}</p>
      </ActionForm>
    </section>
  );
}

function PhoneForm({ lang, branch, phone, name, onDone }: Common & { phone?: string; name?: string; onDone?: () => void }) {
  const t = translator(lang);
  return (
    <ActionForm lang={lang} action={blockPhoneAction} button="book.phoneBlock" look={phone ? "danger" : ""} className="stack" onDone={onDone}>
      <input type="hidden" name="branch" value={branch} />
      <div className="field-row"><Field label={t("shop.phone")} name="phone" type="tel" defaultValue={phone} maxLength={20} autoComplete="off" /><Field label={t("book.name")} name="name" defaultValue={name} maxLength={60} required={false} autoComplete="off" /></div>
      <Field label={t("book.phoneNote")} name="blockNote" maxLength={160} required={false} />
      <label className="check"><input type="checkbox" name="report" value="1" />{t("book.report")}</label>
    </ActionForm>
  );
}

function BlockedPhones(props: Common) {
  const { lang, branch, data } = props, t = translator(lang);
  return (
    <div className="stack">
      <p className="sm muted">{t("book.phonesHint")}</p>
      {data.phones.map((p) => (
        <div key={p.id} className="list-line wrap">
          <span className="grow"><strong className="num">{p.phone_key}</strong> {p.name}{p.note && <><br /><small>{p.note}</small></>}</span>
          {p.reported_at ? <Pill tone="amber">{t("book.reported")}</Pill> : <ActionButton lang={lang} action={reportPhoneAction} fields={{ branch, id: p.id }} label="book.reportOne" about={p.phone_key} look="light small" />}
          <ActionButton lang={lang} action={unblockPhoneAction} fields={{ branch, id: p.id }} label="cust.unblock" about={p.phone_key} look="light small" />
        </div>
      ))}
      {!data.phones.length && <p className="sm muted">{t("book.noPhones")}</p>}
      <PhoneForm {...props} />
    </div>
  );
}

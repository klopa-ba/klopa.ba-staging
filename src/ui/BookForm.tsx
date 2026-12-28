"use client";
import { useRef, useState } from "react";
import { freeDays, freeTables, mostGuests, pickTable, slots, type BookShop, type Table } from "@/core/bookings";
import type { Floor } from "@/core/floor";
import { localTime } from "@/core/hours";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { dayLabel, timeLabel, whenLabel } from "@/i18n/when";
import { addBookingAction, reserveAction } from "@/server/actions";
import type { GuestBookingData } from "@/server/guest-bookings";
import { ActionForm, type Action } from "./ActionForm";
import { Field, Select } from "./Field";
import { FloorPick } from "./FloorPlan";
import { Modal } from "./Modal";
import { toast } from "./toast";

/** Staff tick one or more tables. */
export function SeatPicker({ lang, tables, chosen, onChange }: { lang: Lang; tables: Table[]; chosen: string[]; onChange: (ids: string[]) => void }) {
  const t = translator(lang);
  return (
    <fieldset className="stack tight reservation-seating">
      <legend>{t("book.pickTables")}</legend>
      <div className="reservation-table-grid">
        {tables.map((x) => (
          <label key={x.id} className="mix-option">
            <input type="checkbox" name="tables" value={x.id} checked={chosen.includes(x.id)} onChange={() => onChange(chosen.includes(x.id) ? chosen.filter((id) => id !== x.id) : [...chosen, x.id])} />
            <span><strong>{fill(t("book.tableN"), { n: x.name })}</strong><br /><small>{x.area} · {plural(lang, x.seats, "guests")}</small></span>
          </label>
        ))}
      </div>
      <p aria-live="polite">{fill(t("book.seatsN"), { n: tables.filter((x) => chosen.includes(x.id)).reduce((n, x) => n + x.seats, 0) })}</p>
    </fieldset>
  );
}

type Props = { lang: Lang; name: string; now: number; shop: BookShop; onClose: () => void; onRefused?: () => void } & (
  | { staff: true; branch: string }
  | { staff?: false; slug: string; phone: string; floors: Floor[]; old?: GuestBookingData["old"]; /** The profile of a customer who is signed in. */ me?: { name: string; phone: string; email: string } });

/** The window for a reservation: a guest on the page of the shop, or staff when somebody calls. */
export function BookForm(props: Props) {
  const { lang, name, now, shop, staff, onClose, onRefused } = props, t = translator(lang), old = staff ? undefined : props.old, me = staff ? undefined : props.me, today = localTime(new Date(now)).day;
  const how = { now, staff, duration: old?.duration }, most = mostGuests(shop, staff, old?.guests), days = freeDays(shop, how);
  const [guests, setGuests] = useState(Math.min(old?.guests ?? 2, most));
  const [day, setDay] = useState(() => (old && days.includes(old.day) ? old.day : days.find((d) => slots(shop, d, Math.min(2, most), how).some((s) => s.free)) ?? days[0]));
  const [wanted, setAt] = useState(old?.at ?? 0), [picked, setPicked] = useState<string[]>([]), [area, setArea] = useState(old?.area ?? "");
  const times = day ? slots(shop, day, guests, how) : [], at = times.some((s) => s.at === wanted && s.free) ? wanted : 0;

  // What was chosen counts only while it is still free. Staff get a suggestion.
  const ask = { at, guests, duration: old?.duration ?? shop.rules.hold_minutes }, free = at ? freeTables(shop, ask) : [], kept = picked.filter((id) => free.some((x) => x.id === id));
  const one = at ? pickTable(shop, ask) : null, tables = !kept.length && staff && one ? [one] : kept;
  const large = !staff && (at ? !one : guests > Math.max(0, ...shop.tables.map((x) => x.seats)));
  const toConfirm = !shop.rules.auto || large || tables.length > 0 || area !== "";

  const result = useRef<{ status?: string; at?: number }>({});
  const action: Action = async (before, data) => {
    const answer = staff ? { ...(await addBookingAction(before, data)), at } : await reserveAction(before, data);
    result.current = answer;
    if (answer.error) onRefused?.();
    return answer;
  };
  const done = () => {
    const { status, at: saved } = result.current;
    toast(fill(t(staff ? "book.added" : status === "confirmed" ? "book.done" : "book.sent"), { n: whenLabel(lang, saved ?? at, today) }));
    onClose();
  };

  return (
    <Modal lang={lang} title={t(old ? "book.edit" : staff ? "book.new" : "book.title")} sub={name} onClose={onClose}>
      {!days.length ? <p className="notice amber">{t("book.noDays")}</p> : (
        <ActionForm lang={lang} action={action} button={old || staff ? "book.save" : toConfirm ? "book.ask" : "book.submit"} look="block" className="stack" keep onDone={done}
          prepare={async (data) => (at ? undefined : (data.delete("at"), "book.needTime"))}>
          {staff ? <input type="hidden" name="branch" value={props.branch} /> : <input type="hidden" name="slug" value={props.slug} />}
          {old && <input type="hidden" name="id" value={old.id} />}
          <input type="hidden" name="at" value={at} />
          <div className="field-row">
            <Select label={t("book.guests")} name="guests" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>{Array.from({ length: most }, (_, i) => <option key={i} value={i + 1}>{plural(lang, i + 1, "guests")}</option>)}</Select>
            <Select label={t("book.day")} value={day} onChange={(e) => setDay(e.target.value)}>{days.map((d) => <option key={d} value={d}>{dayLabel(lang, d, today)}</option>)}</Select>
          </div>
          {!old && day > today && <small className="notice">{t("book.firstDay")}</small>}
          <fieldset className="stack tight">
            <legend className="label">{t("book.time")}</legend>
            {times.some((s) => s.free) ? (
              <div className="time-slots">{times.map((s) => <label key={s.at} className={`chip ${s.free ? "" : "full"}`}><input type="radio" name="time" value={s.at} checked={s.at === at} disabled={!s.free} onChange={() => setAt(s.at)} />{timeLabel(s.at)}</label>)}</div>
            ) : <p className="notice amber">{t("book.noTimes")}</p>}
            {times.some((s) => s.free) && times.some((s) => !s.free) && <small>{t("book.fullHint")}</small>}
          </fieldset>
          {staff ? at > 0 && <SeatPicker lang={lang} tables={free} chosen={tables} onChange={setPicked} /> : (
            <>
              <Select label={t("floor.preference")} name="area" value={area} onChange={(e) => setArea(e.target.value)}><option value="">{t("floor.any")}</option>{[...new Set(shop.tables.map((x) => x.area))].map((a) => <option key={a}>{a}</option>)}</Select>
              <section className="floor-plan stack">
                <h3>{t("floor.title")}</h3><small>{t("floor.hint")}</small>
                <FloorPick key={`${at}-${free.map((x) => x.id).join()}`} lang={lang} floors={props.floors} free={free.map((x) => x.id)} chosen={tables} onPick={(id) => setPicked(tables.includes(id) ? tables.filter((x) => x !== id) : [...tables, id])} />
                <small aria-live="polite">{tables.length > 0 && fill(t("floor.engineSelected"), { tables: shop.tables.filter((x) => tables.includes(x.id)).map((x) => x.name).join(", ") })}</small>
              </section>
              {tables.map((id) => <input key={id} type="hidden" name="tables" value={id} />)}
            </>
          )}
          <div className="field-row">
            <Field label={t("book.name")} name="name" defaultValue={old?.name ?? me?.name} minLength={2} maxLength={60} autoComplete={staff ? "off" : "name"} />
            <Field label={t("shop.phone")} name="phone" type="tel" defaultValue={old?.phone ?? me?.phone} maxLength={20} autoComplete={staff ? "off" : "tel"} />
          </div>
          {!staff && <Field label={t("book.email")} name="email" type="email" defaultValue={old?.email ?? me?.email} maxLength={120} autoComplete="email" hint={t("book.emailHint")} required={false} />}
          <Field label={t("book.note")} name="note" defaultValue={old?.note} maxLength={120} placeholder={t("book.notePh")} required={false} />
          {!staff && <div className="trap" aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off" /></div>}
          {large && <p className="notice" aria-live="polite">{t("book.group")}</p>}
          {!staff && <small>{t(shop.rules.auto ? "book.autoHint" : "book.askHint")} {fill(t("book.bigger"), { n: most, p: props.phone })}</small>}
        </ActionForm>
      )}
    </Modal>
  );
}

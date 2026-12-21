import Link from "next/link";
import type { Shown } from "@/core/bookings";
import { localTime } from "@/core/hours";
import { fill, plural, translator, type Lang } from "@/i18n/texts";
import { whenLabel } from "@/i18n/when";
import { cancelMyBookingAction } from "@/server/actions";
import type { GuestBox, MyReservation } from "@/server/guest-bookings";
import { ActionButton } from "./ActionButton";
import { BookButton } from "./BookButton";
import { CopyLink } from "./CopyLink";
import { Icon } from "./Icon";
import { Empty, Pill, VenueLogo, type Tone } from "./kit";

const TONE: Record<Shown, Tone> = { pending: "amber", confirmed: "green", seated: "blue", declined: "red", cancelled: "", noshow: "red", done: "", expired: "" };
export const BookingPill = ({ lang, shown }: { lang: Lang; shown: Shown }) => <Pill tone={TONE[shown]}>{translator(lang)(`book.status.${shown}`)}</Pill>;

const tableNames = (lang: Lang, names: string[]) => fill(translator(lang)(names.length > 1 ? "book.tablesN" : "book.tableN"), { n: names.join(", ") });
/** Guests, table and note in one line. The table may still change until the shop confirms. */
const facts = (lang: Lang, b: MyReservation) =>
  [plural(lang, b.guests, "guests"), b.ahead && b.shown === "pending" ? translator(lang)("book.unassigned") : b.tables.length ? tableNames(lang, b.tables) : "", b.note && `„${b.note}“`].filter(Boolean).join(", ");
const today = () => localTime(new Date()).day;

const Cancel = ({ lang, b, look }: { lang: Lang; b: MyReservation; look: string }) => (
  <ActionButton lang={lang} action={cancelMyBookingAction} fields={{ id: b.id }} label="book.cancel" look={look} said="book.cancelled" ask={{ title: translator(lang)("book.cancelTitle"), text: `${b.shop.name}, ${whenLabel(lang, b.at, today())}, ${plural(lang, b.guests, "guests")}` }} />
);

/** The box "Reserve a table" on the page of the shop. */
export function BookBox({ lang, shop, box }: { lang: Lang; shop: { slug: string; name: string }; box: GuestBox }) {
  const t = translator(lang), id = `profile-reserve-${shop.slug}`;
  if (!box.on && !box.mine.length) return null;
  if (box.on && !box.mine.length && (box.paused || !box.tables)) return <p id={id} className="notice">{t(box.paused ? "book.pausedGuest" : "book.noTables")}</p>;
  const open = box.on && !box.paused && box.tables;
  return (
    <section id={id} className="panel book-box">
      <span className="feed-ic green"><Icon name="calendar" /></span>
      <div className="grow">
        <h2>{t("book.title")}</h2>
        <p className="sm muted">{t(!open ? "book.pausedGuest" : box.auto ? "book.autoHint" : "book.askHint")}</p>
        {box.mine.map((b) => (
          <div key={b.id} className="book-mine row wrap"><strong>{whenLabel(lang, b.at, today())}</strong> {facts(lang, b)} <BookingPill lang={lang} shown={b.shown} />
            {b.canChange && <BookButton lang={lang} slug={shop.slug} name={shop.name} label="book.edit" look="small light" edit={b.id} />}<Cancel lang={lang} b={b} look="small light" /></div>
        ))}
        {box.mine.length > 0 && <Link className="link" href="/reservations">{t("book.mine")}</Link>}
      </div>
      {open && <BookButton lang={lang} slug={shop.slug} name={shop.name} label={box.mine.length ? "book.another" : "book.choose"} look={box.mine.length ? "light" : ""} />}
    </section>
  );
}

/** The page "My reservations". */
export function MyBookings({ lang, list }: { lang: Lang; list: MyReservation[] }) {
  const t = translator(lang), ahead = list.filter((b) => b.ahead || b.shown === "seated"), past = list.filter((b) => !ahead.includes(b)).reverse().slice(0, 10);
  if (!list.length) return <Empty title={t("book.noneAhead")} text={t("book.emptyMine")}><Link className="btn" href="/">{t("venue.all")}</Link></Empty>;
  const card = (b: MyReservation) => (
    <article key={b.id} className="panel order-card">
      <VenueLogo shop={b.shop} />
      <div className="grow" style={{ minWidth: 180 }}>
        <div className="row wrap"><h3><Link href={`/shop/${b.shop.slug}`}>{b.shop.name}</Link></h3><BookingPill lang={lang} shown={b.shown} /></div>
        <p className="sm"><strong>{whenLabel(lang, b.at, today())}</strong> <span className="muted">{facts(lang, b)}</span></p>
        {b.reason && <p className="sm muted">{t(`book.reason.${b.reason}`)}</p>}
        <p className="sm muted">{b.shop.address}, <a href={`tel:${b.shop.phone.replace(/[^+0-9]/g, "")}`}>{b.shop.phone}</a></p>
      </div>
      {b.ahead && (
        <div className="row wrap">
          <CopyLink lang={lang} link={`/reservation/${b.secret}`} text={t("book.privateLink")} look="btn small light" />
          {b.canChange && <BookButton lang={lang} slug={b.shop.slug} name={b.shop.name} label="book.edit" look="small light" edit={b.id} />}
          <Cancel lang={lang} b={b} look="light small" />
        </div>
      )}
    </article>
  );
  return (
    <section className="stack">
      {ahead.length ? ahead.map(card) : <p className="muted sm">{t("book.noneAhead")}</p>}
      <p className="sm muted">{t("book.deviceHint")}</p>
      {past.length > 0 && <details className="book-past"><summary className="link">{t("book.past")} ({past.length})</summary><div className="stack">{past.map(card)}</div></details>}
    </section>
  );
}

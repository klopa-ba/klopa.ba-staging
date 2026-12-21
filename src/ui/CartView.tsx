"use client";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { localTime } from "@/core/hours";
import { formatMoney, parseMoney } from "@/core/menu";
import { MOST, priceLine, putLine, type Line, type Named } from "@/core/orders";
import { NOTES } from "@/core/pickup";
import { fill, translator, type Lang } from "@/i18n/texts";
import { dayLabel, timeLabel } from "@/i18n/when";
import { orderFromTableAction, orderPickupAction } from "@/server/actions";
import type { PickupNow } from "@/server/customer-orders";
import type { TableState } from "@/server/guest-orders";
import type { Dish } from "@/server/menu";
import { Confirm } from "./ActionButton";
import { clearCart, setLines, useCart } from "./cart";
import { DishWindow } from "./DishWindow";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { Empty, say, Thumb } from "./kit";
import type { Seller } from "./OrderToTable";
import { type Half, SignInBox, SignInButton } from "./SignIn";
import { TableBar } from "./TableBar";
import { toast } from "./toast";

/** "Velika, Kajmak. Bez: luk. „bez soli“" */
export function Extras({ lang, options, without, note }: { lang: Lang; options: Named[]; without: Named[]; note: string }) {
  const t = translator(lang), names = (list: Named[]) => list.map((x) => say(lang, x)).join(", ");
  return <>{[names(options), without.length > 0 && `${t("dish.no")} ${names(without)}`, note && `„${note}“`].filter(Boolean).join(" · ")}</>;
}

/** The shop of the cart as it is now. With `table` the guest sits there, otherwise the order is picked up. */
export type CartShop = { shop: Seller; dishes: Dish[]; place: string; table: TableState | null; pickup: PickupNow };
type Props = { lang: Lang; /** The shop that the page was read for. */ asked: string; here: CartShop | null; me: { name: string; phone: string } | null; half?: Half };
type Details = { later: boolean; slot: string; note: string; change: boolean; from: string };

/** The whole order on one page. Dishes that are gone leave the cart as soon as it opens. */
export function CartView({ lang, asked, here: found, me, half }: Props) {
  const t = translator(lang), router = useRouter(), cart = useCart(), [edit, setEdit] = useState<number>(), [asking, setAsking] = useState(false), [busy, start] = useTransition(), [wrong, setWrong] = useState("");
  const [d, setD] = useState<Details>({ later: false, slot: "", note: "", change: false, from: "" }), set = (next: Partial<Details>) => setD({ ...d, ...next });
  const here = found && cart?.slug === found.shop.slug ? found : null, wanted = cart?.slug, given = found?.shop.slug;
  const lines = !here || !cart ? [] : cart.lines.map((line) => { const dish = here.dishes.find((x) => x.id === line.dish); return { line, dish, priced: priceLine(line, dish, here.shop.groups) }; });
  const gone = lines.some((l) => !l.priced);
  // The cart lives in this browser, so only the browser knows its shop.
  useEffect(() => { if (wanted && wanted !== given && wanted !== asked) router.replace(`/cart?shop=${wanted}`); }, [wanted, given, asked, router]);
  useEffect(() => {
    if (!gone || !here || !cart) return;
    setLines(cart.slug, cart.shop, cart.lines.filter((l) => priceLine(l, here.dishes.find((x) => x.id === l.dish), here.shop.groups)));
    toast(t("cart.dropped"), true);
  }, [gone, here, cart, t]);

  if (!cart) return <div className="page narrow"><h1 className="page-title">{t("cart.title")}</h1>{found?.table && <TableBar lang={lang} state={found.table} />}<Empty title={t("cart.emptyTitle")} text={t(found?.table ? "cart.emptyHere" : "cart.emptyText")} pic="wrap"><Link className="btn" href={found?.table ? `/shop/${found.shop.slug}` : "/"}>{found?.table ? fill(t("cart.backTo"), { n: found.shop.name }) : t("cart.browse")}</Link></Empty></div>;
  const back = <Link className="back" href={`/shop/${cart.slug}`}><Icon name="back" />{fill(t("cart.backTo"), { n: cart.shop })}</Link>;
  const clear = asking && <Confirm lang={lang} title={t("cart.clearTitle")} text={t("cart.clearText")} yes={t("cart.clear")} onYes={() => { clearCart(); setAsking(false); }} onClose={() => setAsking(false)} />;
  const emptyIt = <button type="button" className="link" style={{ justifySelf: "start" }} onClick={() => setAsking(true)}>{t("cart.clear")}</button>;
  if (!here && wanted !== asked) return <p className="page muted" role="status">{t("app.loading")}</p>; // the page is just being read for the right shop
  if (!here || (!here.table && !here.pickup.on)) return <div className="page narrow">{back}<h1 className="page-title">{t("cart.title")}</h1><div className="panel stack"><p className="notice amber">{!here ? t("venue.goneTitle") : t(here.pickup.tables ? "cart.noTable" : "checkout.off")}</p>{emptyIt}</div>{clear}</div>;

  const { table, pickup, shop } = here, total = lines.reduce((n, l) => n + (l.priced?.unit ?? 0) * l.line.qty, 0), save = (next: Line[]) => { setWrong(""); setLines(cart.slug, cart.shop, next); };
  const step = (i: number, by: number) => save(cart.lines.flatMap((l, n) => (n !== i ? l : l.qty + by < 1 ? [] : { ...l, qty: Math.min(MOST.guest, l.qty + by) })));
  const later = d.later || !pickup.open, slot = pickup.times.includes(Number(d.slot)) ? Number(d.slot) : pickup.times[0];
  const stopped = table ? table.stopped && t(table.stopped) : pickup.stopped && t(pickup.stopped);
  const send = () => start(async () => {
    setWrong("");
    if (!table && later && !slot) { setWrong(t("error.slot")); return; }
    if (!table && d.change && (parseMoney(d.from) ?? 0) < total) { setWrong(t(parseMoney(d.from) === null ? "error.changeFrom" : "error.change")); return; }
    const data = new FormData();
    for (const [key, value] of Object.entries({ slug: shop.slug, once: cart.once, lines: JSON.stringify(cart.lines), note: d.note, total: String(total), ...(table ? {} : { at: later ? String(slot) : "", change: d.change ? d.from : "" }) })) data.set(key, value);
    const { error, wait, order } = table ? { order: undefined, ...(await orderFromTableAction({}, data)) } : { wait: undefined, ...(await orderPickupAction({}, data)) };
    if (error) { setWrong(t(error)); router.refresh(); return; } // the page then has the new prices
    if (wait) { setWrong(fill(t("table.wait"), { n: wait })); return; }
    router.push(order ? `/order/${order}` : `/shop/${shop.slug}`);
    clearCart();
    toast(t(order ? "checkout.done" : "table.ordered"));
  });
  const editing = edit === undefined ? undefined : lines[edit];
  return (
    <div className="page">
      {back}<h1 className="page-title">{t(table ? "cart.title" : "checkout.title")}</h1>
      {!table && stopped && <p className="notice red" style={{ marginBottom: 16 }}>{stopped}</p>}
      <div className="two-col">
        <div className="stack">
          <section className="panel">
            {lines.map(({ line, dish, priced }, i) => dish && priced && (
              <div key={i} className="cart-line">
                <Thumb dish={dish} />
                <div className="grow"><h3>{say(lang, dish)}</h3><small><Extras lang={lang} options={priced.options} without={priced.without} note={line.note} /></small><div className="row"><strong className="num">{formatMoney(priced.unit * line.qty)}</strong><button type="button" className="link" aria-label={`${t("cart.edit")}: ${say(lang, dish)}`} onClick={() => setEdit(i)}>{t("cart.edit")}</button></div></div>
                <div className="stepper">
                  <button type="button" aria-label={`${t(line.qty === 1 ? "cart.remove" : "dish.less")}: ${say(lang, dish)}`} onClick={() => step(i, -1)}>{line.qty === 1 ? "×" : "−"}</button><b>{line.qty}</b><button type="button" aria-label={`${t("dish.more")}: ${say(lang, dish)}`} onClick={() => step(i, 1)}>+</button>
                </div>
              </div>
            ))}
            <div className="row between" style={{ paddingTop: 12 }}><Link className="link" href={`/shop/${shop.slug}`}>{t("cart.addMore")}</Link>{emptyIt}</div>
          </section>
          {table ? <TableBar lang={lang} state={table} /> : (
            <>
              <section className="panel stack">
                <h2>{t("cart.how")}</h2>
                <div className="segment block" role="group" aria-label={t("cart.how")}><button type="button" className="active" aria-pressed><Icon name="bag" />{t("type.pickup")}</button>{pickup.delivery && <button type="button" disabled title={t("checkout.soon")}><Icon name="bike" />{t("type.delivery")}</button>}</div>
                <p className="notice">{t("checkout.pickupAt")} <strong>{here.place}</strong></p>
                {pickup.delivery && <p className="sm muted">{t("checkout.soon")}</p>}
              </section>
              {me ? <When lang={lang} pickup={pickup} d={d} set={set} later={later} slot={slot} total={total} /> : (
                <>
                  <section className="panel stack"><h2>{t("guest.firstTitle")}</h2><p>{t("guest.firstText")}</p><SignInBox lang={lang} half={half} /><p className="sm muted">{t("guest.cartStays")}</p></section>
                  {pickup.tables && <section className="panel"><h2>{t("guest.insideTitle")}</h2><p className="sm muted">{t("guest.insideText")}</p></section>}
                </>
              )}
            </>
          )}
        </div>
        <aside className="stack">
          {table ? (
            <>
              <section className="panel stack"><div className="row between"><strong>{t("cart.total")}</strong><strong className="num price">{formatMoney(total)}</strong></div><p className="sm muted">{t("table.payText")}</p></section>
              {stopped && <p className="notice red">{stopped}</p>}
              <div className="field"><label htmlFor="table-note">{t("cart.note")}</label><input id="table-note" value={d.note} onChange={(e) => set({ note: e.target.value })} maxLength={300} placeholder={t("cart.notePh")} /></div>
            </>
          ) : (
            <div className="receipt">
              <div className="receipt-head"><strong>{shop.name}</strong></div>
              {lines.map(({ line, dish, priced }, i) => dish && priced && <div key={i} className="receipt-line"><span>{line.qty} × {say(lang, dish)}</span><span className="num">{formatMoney(priced.unit * line.qty)}</span></div>)}
              <div className="receipt-total"><span>{t("cart.cashTotal")}</span><span className="num">{formatMoney(total)}</span></div>
            </div>
          )}
          {!table && !me ? <SignInButton lang={lang} label="guest.firstTitle" look="block" half={half} /> : (
            <>
              {wrong && <p className="form-error" role="alert">{wrong}</p>}
              <button type="button" className="btn block" disabled={busy || gone || Boolean(stopped) || (!table && later && !slot)} onClick={send}>{t(table ? "table.place" : "checkout.place")}</button>
              {me && !table && <small style={{ textAlign: "center" }}>{t("checkout.legal")}<br />{fill(t("checkout.for"), { n: `${me.name}, ${me.phone}` })} <Link className="link" href="/profile">{t("cart.edit")}</Link></small>}
            </>
          )}
        </aside>
      </div>
      {editing?.dish && <DishWindow lang={lang} dish={editing.dish} groups={shop.groups} color={shop.color} onClose={() => setEdit(undefined)} order={{ line: editing.line, onPut: (line) => { save(putLine(cart.lines, line, MOST.guest, edit)); setEdit(undefined); } }} />}
      {clear}
    </div>
  );
}

/** When the food is wanted, a note and the change. */
function When({ lang, pickup, d, set, later, slot, total }: { lang: Lang; pickup: PickupNow; d: Details; set: (next: Partial<Details>) => void; later: boolean; slot?: number; total: number }) {
  const t = translator(lang), days = [...new Set(pickup.times.map((at) => localTime(new Date(at)).day))], fits = NOTES.filter((n) => n >= total).slice(0, 3);
  const card = (value: boolean, title: string, hint: ReactNode, off = false) => <label className="radio-card"><input type="radio" name="when" checked={later === value} disabled={off} onChange={() => set({ later: value })} /><span><strong>{title}</strong><br /><small>{hint}</small></span></label>;
  return (
    <>
      <section className="panel stack">
        <h2>{t("checkout.when")}</h2>
        <div className="radio-cards">{card(false, t("checkout.asap"), pickup.open ? fill(t("checkout.about"), { n: pickup.prep }) : t("checkout.closedNow"), !pickup.open)}{card(true, t("checkout.later"), t("checkout.laterHint"))}</div>
        {later && (slot ? <Select label={t("checkout.slot")} value={slot} onChange={(e) => set({ slot: e.target.value })}>{days.map((day) => <optgroup key={day} label={dayLabel(lang, day, pickup.today)}>{pickup.times.filter((at) => localTime(new Date(at)).day === day).map((at) => <option key={at} value={at}>{dayLabel(lang, day, pickup.today).split(" · ")[0].split(",")[0]} {timeLabel(at)}</option>)}</optgroup>)}</Select> : <p className="notice amber">{t("checkout.closedNow")}</p>)}
      </section>
      <section className="panel stack">
        <TextField label={t("checkout.note")} value={d.note} onChange={(e) => set({ note: e.target.value })} maxLength={200} placeholder={t("checkout.notePh")} />
        <label className="check"><input type="checkbox" checked={d.change} onChange={(e) => set({ change: e.target.checked })} />{t("checkout.needChange")}</label>
        {d.change && <div className="stack tight"><Field label={t("checkout.changeFrom")} inputMode="decimal" maxLength={7} value={d.from} onChange={(e) => set({ from: e.target.value })} />{fits.length > 0 && <div className="chips">{fits.map((n) => <button key={n} type="button" className={`chip ${parseMoney(d.from) === n ? "active" : ""}`} onClick={() => set({ from: String(n / 100) })}>{formatMoney(n)}</button>)}</div>}</div>}
      </section>
    </>
  );
}

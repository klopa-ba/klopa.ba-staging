"use client";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cutOf, feeWith } from "@/core/codes";
import { localTime, MIN } from "@/core/hours";
import { earns, isFull, uses, worth, type Program } from "@/core/loyalty";
import { formatMoney, parseMoney } from "@/core/menu";
import { MOST, priceLine, putLine, type Line, type Named } from "@/core/orders";
import { NOTES, SPARE } from "@/core/pickup";
import { fill, translator, type Lang } from "@/i18n/texts";
import { dayLabel, timeLabel } from "@/i18n/when";
import { orderFromTableAction, orderOnlineAction } from "@/server/actions";
import type { OrderingNow } from "@/server/customer-orders";
import type { TableState } from "@/server/guest-orders";
import type { MyCard } from "@/server/loyalty";
import type { Dish } from "@/server/menu";
import { Confirm } from "./ActionButton";
import { AddressPicker } from "./Addresses";
import { clearCart, setLines, setWay, useCart, useWay } from "./cart";
import { DishWindow } from "./DishWindow";
import { Field, Select, TextField } from "./Field";
import { Icon } from "./Icon";
import { Empty, say, Thumb } from "./kit";
import { rewardText } from "./loyalty-text";
import { CodeBox, useDeal } from "./Promos";
import { Choice } from "./Segment";
import { RideFacts } from "./Zones";
import type { Seller } from "./OrderToTable";
import { type Half, SignInBox, SignInButton } from "./SignIn";
import { TableBar } from "./TableBar";
import { toast } from "./toast";
import { viaOf } from "./via";

/** "Velika, Kajmak. Bez: luk. „bez soli“" */
export function Extras({ lang, options, without, note }: { lang: Lang; options: Named[]; without: Named[]; note: string }) {
  const t = translator(lang), names = (list: Named[]) => list.map((x) => say(lang, x)).join(", ");
  return <>{[names(options), without.length > 0 && `${t("dish.no")} ${names(without)}`, note && `„${note}“`].filter(Boolean).join(" · ")}</>;
}

/** The shop of the cart as it is now. With `table` the guest sits there, otherwise the order is delivered or picked up. */
export type CartShop = { shop: Seller; dishes: Dish[]; place: string; table: TableState | null; online: OrderingNow; /** The shop uses promo codes. */ codes: boolean; /** The loyalty programme and my card there. */ loyalty: { program: Program; card: MyCard | null } | null };
type Props = { lang: Lang; /** The shop that the page was read for. */ asked: string; here: CartShop | null; me: { name: string; phone: string } | null; half?: Half };
type Details = { later: boolean; slot: string; note: string; change: boolean; from: string };

/** The whole order on one page. Dishes that are gone leave the cart as soon as it opens. */
export function CartView({ lang, asked, here: found, me, half }: Props) {
  const t = translator(lang), router = useRouter(), cart = useCart(), [edit, setEdit] = useState<number>(), [asking, setAsking] = useState(false), [busy, start] = useTransition(), [wrong, setWrong] = useState(""), [picked, setPicked] = useState(""), [reward, setReward] = useState(false), way = useWay(found?.online.ways ?? []);
  const [d, setD] = useState<Details>({ later: false, slot: "", note: "", change: false, from: "" }), set = (next: Partial<Details>) => setD({ ...d, ...next });
  const here = found && cart?.slug === found.shop.slug ? found : null, wanted = cart?.slug, given = found?.shop.slug;
  const lines = !here || !cart ? [] : cart.lines.map((line) => { const dish = here.dishes.find((x) => x.id === line.dish); return { line, dish, priced: priceLine(line, dish, here.shop.groups) }; });
  const gone = lines.some((l) => !l.priced), food = lines.reduce((n, l) => n + (l.priced?.unit ?? 0) * l.line.qty, 0);
  const promo = useDeal(lang, here?.shop.slug, here?.codes ?? false, food, here?.table ? "tables" : way ?? "");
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
  if (!here || (!here.table && !way)) return <div className="page narrow">{back}<h1 className="page-title">{t("cart.title")}</h1><div className="panel stack"><p className="notice amber">{!here ? t("venue.goneTitle") : t(here.online.tables ? "cart.noTable" : "checkout.off")}</p>{emptyIt}</div>{clear}</div>;

  const { table, online, shop } = here, save = (next: Line[]) => { setWrong(""); setLines(cart.slug, cart.shop, next); };
  const step = (i: number, by: number) => save(cart.lines.flatMap((l, n) => (n !== i ? l : l.qty + by < 1 ? [] : { ...l, qty: Math.min(MOST.guest, l.qty + by) })));
  // A delivery: the address decides the zone, and the zone the price, the minimum and the time.
  const delivery = !table && way === "delivery", to = delivery ? online.addresses.find((a) => a.id === picked) ?? online.addresses[0] : undefined, zone = to?.zone ?? null, outside = Boolean(to) && !zone;
  const cut = cutOf(promo.deal, food), fee = zone ? feeWith(promo.deal, zone, food) : 0, missing = zone ? Math.max(0, zone.min - food) : 0, prep = online.prep + (zone?.minutes ?? 0), pickupToo = online.ways.includes("pickup");
  // A full card: the customer decides in which order to use it.
  const loyal = !table && me ? here.loyalty : null, ready = Boolean(loyal && isFull(loyal.card, loyal.program.goal) && uses(loyal.program, [way!], way!)), rewardWorth = ready ? worth(loyal!.program, food - cut, lines.map((l) => ({ dish: l.line.dish, unit: l.priced?.unit ?? 0 }))) : 0, rewardCut = reward ? rewardWorth : 0, total = food + fee - cut - rewardCut;
  const times = delivery ? online.times.filter((at) => at > online.now + (prep + SPARE) * MIN) : online.times, later = d.later || !online.open, slot = times.includes(Number(d.slot)) ? Number(d.slot) : times[0];
  const stopped = table ? table.stopped && t(table.stopped) : online.stopped[way!] && t(online.stopped[way!]!);
  const send = () => start(async () => {
    setWrong("");
    if (promo.problem) { setWrong(promo.problem); return; }
    if (delivery && !to) { setWrong(t("error.noAddress")); return; }
    if (!table && later && !slot) { setWrong(t("error.slot")); return; }
    if (!table && d.change && (parseMoney(d.from) ?? 0) < total) { setWrong(t(parseMoney(d.from) === null ? "error.changeFrom" : "error.change")); return; }
    const data = new FormData();
    for (const [key, value] of Object.entries({ slug: shop.slug, once: cart.once, lines: JSON.stringify(cart.lines), note: d.note, total: String(food), code: promo.deal?.code ?? "", cut: String(cut), ...(table ? {} : { type: way!, address: to?.id ?? "", fee: String(fee), reward: String(rewardCut > 0), rewardCut: String(rewardCut), at: later ? String(slot) : "", via: viaOf(shop.slug), change: d.change ? d.from : "" }) })) data.set(key, value);
    const { error, wait, order } = table ? { order: undefined, ...(await orderFromTableAction({}, data)) } : { wait: undefined, ...(await orderOnlineAction({}, data)) };
    if (error) { setWrong(t(error)); promo.again(); router.refresh(); return; } // the page then has the new prices
    if (wait) { setWrong(fill(t("table.wait"), { n: wait })); return; }
    router.push(order ? `/order/${order}` : `/shop/${shop.slug}`);
    clearCart();
    toast(t(order ? "checkout.done" : "table.ordered"));
  });
  const subtotal = <div className="receipt-line"><span>{t("cart.subtotal")}</span><span className="num">{formatMoney(food)}</span></div>, codeLine = promo.deal && <div className="receipt-line"><span>{t("promo.one")} {promo.deal.code}</span><span className="num">{cut ? `−${formatMoney(cut)}` : t("promo.freeRide")}</span></div>;
  const rewardLine = rewardCut > 0 && <div className="receipt-line"><span>{t("loy.receipt")}</span><span className="num">−{formatMoney(rewardCut)}</span></div>;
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
                <Choice label={t("cart.how")} chosen={way!} look="block" options={online.ways.map((w) => ({ id: w, text: t(`type.${w}`), icon: w === "delivery" ? "bike" : "bag" }))} onPick={(id) => { setWrong(""); setWay(id as "delivery"); }} />
                {!delivery ? <p className="notice">{t("checkout.pickupAt")} <strong>{here.place}</strong></p> : !me ? <p className="sm muted">{t("addr.guest")}</p> : (
                  <>
                    <AddressPicker lang={lang} shop={{ town: { id: online.city, name: online.town }, name: shop.name, area: online.area }} list={online.addresses} chosen={to} any={online.elsewhere} onPick={(id) => { setWrong(""); setPicked(id); }} />
                    {zone && <RideFacts lang={lang} zone={zone} food={food} fee={fee} prep={online.prep} />}
                    {outside && <p className="notice red">{fill(t("map.outside"), { n: shop.name })}{pickupToo && ` ${t("map.pickupInstead")}`}</p>}
                  </>
                )}
              </section>
              {me ? <When lang={lang} open={online.open} prep={prep} times={times} today={online.today} d={d} set={set} later={later} slot={slot} total={total} /> : (
                <>
                  <section className="panel stack"><h2>{t("guest.firstTitle")}</h2><p>{t("guest.firstText")}</p><SignInBox lang={lang} half={half} /><p className="sm muted">{t("guest.cartStays")}</p></section>
                  {online.tables && <section className="panel"><h2>{t("guest.insideTitle")}</h2><p className="sm muted">{t("guest.insideText")}</p></section>}
                </>
              )}
            </>
          )}
        </div>
        <aside className="stack">
          {table ? (
            <>
              <section className="panel stack">{codeLine && <div>{subtotal}{codeLine}</div>}<div className="row between"><strong>{t("cart.total")}</strong><strong className="num price">{formatMoney(total)}</strong></div><p className="sm muted">{t("table.payText")}</p></section>
              {stopped && <p className="notice red">{stopped}</p>}
              <div className="field"><label htmlFor="table-note">{t("cart.note")}</label><input id="table-note" value={d.note} onChange={(e) => set({ note: e.target.value })} maxLength={300} placeholder={t("cart.notePh")} /></div>
            </>
          ) : (
            <div className="receipt">
              <div className="receipt-head"><strong>{shop.name}</strong></div>
              {lines.map(({ line, dish, priced }, i) => dish && priced && <div key={i} className="receipt-line"><span>{line.qty} × {say(lang, dish)}</span><span className="num">{formatMoney(priced.unit * line.qty)}</span></div>)}
              {(delivery || codeLine || rewardLine) && <><div className="receipt-sep" />{subtotal}</>}
              {delivery && <><div className="receipt-line"><span>{t("cart.delivery")}{zone && ` (${fill(t("zone.n"), { n: zone.n })})`}</span><span className="num">{!zone ? "–" : fee ? formatMoney(fee) : t("free.free")}</span></div></>}
              {codeLine}{rewardLine}
              <div className="receipt-total"><span>{t("cart.cashTotal")}</span><span className="num">{formatMoney(total)}</span></div>
            </div>
          )}
          {here.codes && <CodeBox lang={lang} promo={promo} />}
          {loyal && <RewardBox lang={lang} program={loyal.program} card={loyal.card} way={way!} ready={ready} worth={rewardWorth} enough={food - cut >= loyal.program.minSpend} on={rewardCut > 0} set={(on) => { setWrong(""); setReward(on); }} />}
          {zone && missing > 0 && <div className="notice amber">{fill(t("cart.missing"), { n: formatMoney(missing), min: formatMoney(zone.min) })}<div className="min-track"><i style={{ width: `${(food / zone.min) * 100}%` }} /></div></div>}
          {zone && !missing && (zone.free !== null || fee === 0) && (fee === 0 ? <div className="notice green row"><Icon name="check" /><strong>{t("free.have")}</strong></div> : <div className="notice free-ride">{fill(t("free.left"), { n: formatMoney(zone.free! - food) })}<div className="min-track"><i style={{ width: `${(food / zone.free!) * 100}%` }} /></div></div>)}
          {!table && !me ? <SignInButton lang={lang} label="guest.firstTitle" look="block" half={half} /> : (
            <>
              {wrong && <p className="form-error" role="alert">{wrong}</p>}
              <button type="button" className="btn block" disabled={busy || gone || promo.waiting || Boolean(stopped) || outside || missing > 0 || (!table && later && !slot)} onClick={send}>{t(table ? "table.place" : "checkout.place")}</button>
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

/** A full card can pay a part of this order. Below it, whether the order earns a stamp. */
function RewardBox({ lang, program: p, card, way, ready, worth: value, enough, on, set }: { lang: Lang; program: Program; card: MyCard | null; way: string; ready: boolean; worth: number; enough: boolean; on: boolean; set: (on: boolean) => void }) {
  const t = translator(lang), reward = rewardText(lang, p), line = (text: ReactNode) => <p className="loyalty-line"><Icon name="gift" /><span>{text}</span></p>;
  return (
    <>
      {ready ? <label className="radio-card reward-line"><input type="checkbox" checked={on} disabled={!value} onChange={(e) => set(e.target.checked)} /><Icon name="gift" /><span className="grow"><strong>{t("loy.useNow")}</strong><br /><small>{value ? reward : fill(t("loy.addDish"), { n: reward })}</small></span>{value > 0 && <b className="num">−{formatMoney(value)}</b>}</label>
        : isFull(card, p.goal) && p.useIn !== "online" && line(<>{t("loy.ready")} <strong>{reward}</strong>. {t("loy.readyHow.venue")}</>)}
      {card?.status !== "blocked" && earns(p, [way], way) && line(enough ? t("loy.willStamp") : fill(t("loy.minStamp"), { n: formatMoney(p.minSpend) }))}
    </>
  );
}

/** When the food is wanted, a note and the change. */
function When({ lang, open, prep, times, today, d, set, later, slot, total }: { lang: Lang; open: boolean; prep: number; times: number[]; today: string; d: Details; set: (next: Partial<Details>) => void; later: boolean; slot?: number; total: number }) {
  const t = translator(lang), days = [...new Set(times.map((at) => localTime(new Date(at)).day))], fits = NOTES.filter((n) => n >= total).slice(0, 3);
  const card = (value: boolean, title: string, hint: ReactNode, off = false) => <label className="radio-card"><input type="radio" name="when" checked={later === value} disabled={off} onChange={() => set({ later: value })} /><span><strong>{title}</strong><br /><small>{hint}</small></span></label>;
  return (
    <>
      <section className="panel stack">
        <h2>{t("checkout.when")}</h2>
        <div className="radio-cards">{card(false, t("checkout.asap"), open ? fill(t("checkout.about"), { n: prep }) : t("checkout.closedNow"), !open)}{card(true, t("checkout.later"), t("checkout.laterHint"))}</div>
        {later && (slot ? <Select label={t("checkout.slot")} value={slot} onChange={(e) => set({ slot: e.target.value })}>{days.map((day) => <optgroup key={day} label={dayLabel(lang, day, today)}>{times.filter((at) => localTime(new Date(at)).day === day).map((at) => <option key={at} value={at}>{dayLabel(lang, day, today).split(" · ")[0].split(",")[0]} {timeLabel(at)}</option>)}</optgroup>)}</Select> : <p className="notice amber">{t("checkout.closedNow")}</p>)}
      </section>
      <section className="panel stack">
        <TextField label={t("checkout.note")} value={d.note} onChange={(e) => set({ note: e.target.value })} maxLength={200} placeholder={t("checkout.notePh")} />
        <label className="check"><input type="checkbox" checked={d.change} onChange={(e) => set({ change: e.target.checked })} />{t("checkout.needChange")}</label>
        {d.change && <div className="stack tight"><Field label={t("checkout.changeFrom")} inputMode="decimal" maxLength={7} value={d.from} onChange={(e) => set({ from: e.target.value })} />{fits.length > 0 && <div className="chips">{fits.map((n) => <button key={n} type="button" className={`chip ${parseMoney(d.from) === n ? "active" : ""}`} onClick={() => set({ from: String(n / 100) })}>{formatMoney(n)}</button>)}</div>}</div>}
      </section>
    </>
  );
}

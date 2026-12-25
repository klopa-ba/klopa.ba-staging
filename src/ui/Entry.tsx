"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cutOf, dealProblem, feeWith, worksFor, type Deal } from "@/core/codes";
import { driveTo, openRings, zoneAt, type Area, type Point } from "@/core/delivery";
import { formatMoney, plain } from "@/core/menu";
import { MOST, orderNo, priceLine, putLine, type Channel, type Group, type Line } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import { staffOrderAction } from "@/server/actions";
import type { Dish, Menu } from "@/server/menu";
import { newId } from "./cart";
import { DishWindow } from "./DishWindow";
import { Icon } from "./Icon";
import { say, WorkTitle } from "./kit";
import { Modal } from "./Modal";
import { Changes } from "./OrderParts";
import { dealText } from "./promo-text";
import { Choice } from "./Segment";
import { StreetMap } from "./StreetMap";
import { toast } from "./toast";
import { RideFacts, ZoneKey } from "./Zones";

type Props = { lang: Lang; branch: string; menu: Menu; daily: Dish[]; groups: Group[]; tables: { id: string; name: string; area: string }[]; orders: string; services: Channel[]; codes: Deal[]; area: Area; shop: { name: string; city: string }; prep: number };
const WAYS = { tables: ["entry.dinein", "table"], pickup: ["entry.pickup", "bag"], delivery: ["entry.delivery", "bike"] } as const;

/** The staff enters the order of a guest without a phone. It goes straight to the kitchen. */
export function Entry({ lang, branch, menu, daily, groups, tables, orders, services, codes, area, shop, prep }: Props) {
  const t = translator(lang), router = useRouter(), [lines, setLines] = useState<Line[]>([]), [once, setOnce] = useState<string>(), [table, setTable] = useState(tables[0]?.id ?? ""), [type, setType] = useState(services[0]), [phone, setPhone] = useState(""), [name, setName] = useState(""), [note, setNote] = useState(""), [text, setText] = useState(""), [open, setOpen] = useState<{ dish: Dish; at?: number }>(), [wrong, setWrong] = useState(""), [busy, start] = useTransition();
  const [drop, setDrop] = useState<{ street: string; note: string; pin: Point | null }>({ street: "", note: "", pin: null }), [map, setMap] = useState(false), [chosen, setChosen] = useState("");
  const all = [...daily, ...menu.flatMap((c) => c.dishes)], find = plain(text.trim()), fits = (d: Dish) => d.available && (!find || plain(`${d.name_bs} ${d.name_en}`).includes(find));
  const shown = [...(daily.length ? [{ id: "daily", name_bs: t("daily.title"), name_en: t("daily.title"), dishes: daily }] : []), ...menu].map((c) => ({ ...c, dishes: c.dishes.filter(fits) })).filter((c) => c.dishes.length);
  const priced = lines.map((line) => { const dish = all.find((d) => d.id === line.dish); return { line, dish, price: priceLine(line, dish, groups) }; }), total = priced.reduce((n, l) => n + (l.price?.unit ?? 0) * l.line.qty, 0);
  const ride = type === "delivery", zone = ride ? zoneAt(area, drop.pin) : null, usable = codes.filter((c) => worksFor(c.place, type) && (c.kind !== "delivery" || ride)), picked = usable.find((c) => c.code === chosen), problem = picked ? dealProblem(picked, total, type) : null, deal = picked && !problem ? picked : null, cut = cutOf(deal, total), fee = zone ? feeWith(deal, zone, total) : 0;
  const said = problem ? fill(t(problem), { n: formatMoney(picked!.min) }) : "";
  const put = (next: Line[]) => { setWrong(""); setLines(next); setOnce(newId()); };
  const step = (i: number, by: number) => put(lines.flatMap((l, n) => (n !== i ? l : l.qty + by < 1 ? [] : { ...l, qty: Math.min(MOST.staff, l.qty + by) })));
  const send = () => start(async () => {
    if (said) { setWrong(said); return; }
    const data = new FormData();
    for (const [key, value] of Object.entries({ branch, once: once!, type, table: type === "tables" ? table : "", phone: type === "tables" ? "" : phone, name, note, lines: JSON.stringify(lines), total: String(total), code: deal?.code ?? "", cut: String(cut), ...(ride ? { street: drop.street, addressNote: drop.note, pin: drop.pin ? JSON.stringify(drop.pin) : "", fee: String(fee) } : {}) })) data.set(key, value);
    const { error, number } = await staffOrderAction({}, data);
    if (error) { setWrong(t(error)); router.refresh(); return; }
    toast(fill(t("entry.done"), { id: orderNo(number ?? null) }));
    router.push(orders);
  });
  return (
    <>
      <WorkTitle title={t("entry.title")} sub={t("entry.sub")} />
      <form method="post" className="entry" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <div className="stack">
          <section className="panel stack">{services.length > 1 && <Choice label={t("order.type")} chosen={type} options={services.map((s) => ({ id: s, text: t(WAYS[s][0]), icon: WAYS[s][1] }))} onPick={(id) => { setType(id as Channel); setWrong(""); }} />}<div className="field-row">
            {type === "tables" && <div className="field"><label htmlFor="entry-table">{t("table.one")}</label><select id="entry-table" value={table} onChange={(e) => setTable(e.target.value)}>{tables.map((x) => <option key={x.id} value={x.id}>{fill(t("table.n"), { n: x.name })}{x.area && `, ${x.area}`}</option>)}</select></div>}
            <div className="field"><label htmlFor="entry-name">{t(type === "tables" ? "entry.name" : "entry.guestName")}</label><input id="entry-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="off" /></div>
            {type !== "tables" && <div className="field"><label htmlFor="entry-phone">{t("entry.guestPhone")}</label><input id="entry-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} autoComplete="off" /></div>}
          </div>
            {ride && (
              <>
                <div className="field-row">
                  <div className="field"><label htmlFor="entry-street">{t("checkout.address")}</label><input id="entry-street" value={drop.street} onChange={(e) => setDrop({ ...drop, street: e.target.value })} maxLength={100} autoComplete="off" /></div>
                  <div className="field"><label htmlFor="entry-door">{t("checkout.addressNote")}</label><input id="entry-door" value={drop.note} onChange={(e) => setDrop({ ...drop, note: e.target.value })} maxLength={160} autoComplete="off" /></div>
                </div>
                <div><button type="button" className="btn light" onClick={() => setMap(true)}><Icon name="pin" />{t("geo.pickPin")}</button></div>
                {zone ? <RideFacts lang={lang} zone={zone} food={total} fee={fee} prep={prep} drive={driveTo(area.shop, drop.pin)} /> : drop.pin && <p className="notice red">{fill(t("map.outside"), { n: shop.name })}</p>}
              </>
            )}
          </section>
          <section className="panel stack">
            <input className="input" style={{ width: "100%" }} type="search" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} placeholder={t("entry.search")} aria-label={t("entry.search")} />
            {shown.map((c) => <div key={c.id}><h3 className="entry-cat">{say(lang, c)}</h3><div className="entry-items">{c.dishes.map((d) => <button key={d.id} type="button" onClick={() => setOpen({ dish: d })}><span>{say(lang, d)}</span><span className="num">{formatMoney(d.price)}</span></button>)}</div></div>)}
            {!shown.length && <p className="muted sm">{t("menu.nothing")}</p>}
          </section>
        </div>
        <aside className="stack">
          <section className="panel">
            <h2>{t("entry.order")}</h2>
            {priced.map(({ line, dish, price }, i) => (
              <div key={i} className="entry-line">
                <div className="grow">{dish ? <button type="button" className="link" onClick={() => setOpen({ dish, at: i })}>{say(lang, dish)}</button> : "?"}{price ? <Changes lang={lang} item={{ ...price, note: line.note }} /> : <small className="notice red">{t("menu.sold")}</small>}</div>
                <div className="stepper"><button type="button" aria-label={`${t("dish.less")}: ${dish ? say(lang, dish) : ""}`} onClick={() => step(i, -1)}>−</button><b>{line.qty}</b><button type="button" aria-label={`${t("dish.more")}: ${dish ? say(lang, dish) : ""}`} onClick={() => step(i, 1)}>+</button></div>
                <span className="num">{formatMoney((price?.unit ?? 0) * line.qty)}</span>
              </div>
            ))}
            {!lines.length && <p className="muted sm" style={{ marginTop: 8 }}>{t("entry.empty")}</p>}
            {ride && lines.length > 0 && <div className="entry-line"><span className="grow">{t("cart.delivery")} {zone && <ZoneKey n={zone.n} />}</span><span className="num">{!zone ? "–" : fee ? formatMoney(fee) : t("free.free")}</span></div>}
            {deal && <div className="entry-line"><span className="grow">{t("promo.one")} {deal.code}</span><span className="num">{cut ? `−${formatMoney(cut)}` : t("promo.freeRide")}</span></div>}
            <div className="receipt-total"><span>{t("cart.total")}</span><span className="num">{formatMoney(total + fee - cut)}</span></div>
          </section>
          {zone && lines.length > 0 && total < zone.min && <p className="notice amber">{fill(t("entry.belowMin"), { n: formatMoney(zone.min) })}</p>}
          {usable.length > 0 && <div className="field"><label htmlFor="entry-code">{t("promo.one")}</label><select id="entry-code" value={picked?.code ?? ""} onChange={(e) => { setChosen(e.target.value); setWrong(""); setOnce(newId()); }}><option value="">{t("promo.noCode")}</option>{usable.map((c) => <option key={c.code} value={c.code}>{c.code}: {dealText(lang, c)}</option>)}</select>{said && <small className="form-error">{said}</small>}</div>}
          <div className="field"><label htmlFor="entry-note">{t("entry.note")}</label><textarea id="entry-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} /></div>
          {wrong && <p className="form-error" role="alert">{wrong}</p>}
          <button type="submit" className="btn green block" disabled={busy || !lines.length}>{t("entry.send")}</button>
        </aside>
      </form>
      {map && <Modal lang={lang} title={t("geo.pickPin")} wide onClose={() => setMap(false)}><StreetMap lang={lang} label={t("geo.pickPin")} city={shop.city} shop={area.shop} rings={openRings(area)} pin={drop.pin} message={t("geo.pinHint")} onPick={(pin) => { setDrop({ ...drop, pin }); setWrong(""); setMap(false); }} /></Modal>}
      {open && <DishWindow lang={lang} dish={open.dish} groups={groups} color="" onClose={() => setOpen(undefined)} order={{ staff: true, line: open.at === undefined ? undefined : lines[open.at], onPut: (line) => { put(putLine(lines, line, MOST.staff, open.at)); setOpen(undefined); } }} />}
    </>
  );
}

"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/core/menu";
import { MOST, priceLine, putLine, type Line, type Named } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import { orderFromTableAction } from "@/server/actions";
import type { TableState } from "@/server/guest-orders";
import type { Dish } from "@/server/menu";
import { Confirm } from "./ActionButton";
import { clearCart, setLines, useCart } from "./cart";
import { DishWindow } from "./DishWindow";
import { Icon } from "./Icon";
import { Empty, say, Thumb } from "./kit";
import type { Seller } from "./OrderToTable";
import { TableBar } from "./TableBar";
import { toast } from "./toast";

/** "Velika, Kajmak. Bez: luk. „bez soli“" */
export function Extras({ lang, options, without, note }: { lang: Lang; options: Named[]; without: Named[]; note: string }) {
  const t = translator(lang), names = (list: Named[]) => list.map((x) => say(lang, x)).join(", ");
  return <>{[names(options), without.length > 0 && `${t("dish.no")} ${names(without)}`, note && `„${note}“`].filter(Boolean).join(" · ")}</>;
}

type Props = { lang: Lang; table: { state: TableState; shop: Seller; dishes: Dish[] } | null };

/** The whole order on one page. Dishes that are gone leave the cart as soon as it opens. */
export function CartView({ lang, table }: Props) {
  const t = translator(lang), router = useRouter(), cart = useCart(), [edit, setEdit] = useState<number>(), [asking, setAsking] = useState(false), [note, setNote] = useState(""), [busy, start] = useTransition(), [wrong, setWrong] = useState("");
  const here = table && cart?.slug === table.shop.slug ? table : null;
  const lines = !here || !cart ? [] : cart.lines.map((line) => { const dish = here.dishes.find((d) => d.id === line.dish); return { line, dish, priced: priceLine(line, dish, here.shop.groups) }; });
  const gone = lines.some((l) => !l.priced);
  useEffect(() => {
    if (!gone || !here || !cart) return;
    setLines(cart.slug, cart.shop, cart.lines.filter((l) => priceLine(l, here.dishes.find((d) => d.id === l.dish), here.shop.groups)));
    toast(t("cart.dropped"), true);
  }, [gone, here, cart, t]);

  if (!cart) return <div className="page narrow"><h1 className="page-title">{t("cart.title")}</h1>{table && <TableBar lang={lang} state={table.state} />}<Empty title={t("cart.emptyTitle")} text={t(table ? "menu.noneText" : "cart.emptyText")} pic="wrap"><Link className="btn" href={table ? `/shop/${table.shop.slug}` : "/"}>{table ? fill(t("cart.backTo"), { n: table.shop.name }) : t("cart.browse")}</Link></Empty></div>;
  const back = <Link className="back" href={`/shop/${cart.slug}`}><Icon name="back" />{fill(t("cart.backTo"), { n: cart.shop })}</Link>;
  const clear = asking && <Confirm lang={lang} title={t("cart.clearTitle")} text={t("cart.clearText")} yes={t("cart.clear")} onYes={() => { clearCart(); setAsking(false); }} onClose={() => setAsking(false)} />;
  if (!here) return <div className="page narrow">{back}<h1 className="page-title">{t("cart.title")}</h1><div className="panel stack"><p className="notice amber">{t("cart.noTable")}</p><button type="button" className="link" style={{ justifySelf: "start" }} onClick={() => setAsking(true)}>{t("cart.clear")}</button></div>{clear}</div>;

  const { state, shop } = here, total = lines.reduce((n, l) => n + (l.priced?.unit ?? 0) * l.line.qty, 0), save = (next: Line[]) => { setWrong(""); setLines(cart.slug, cart.shop, next); };
  const step = (i: number, by: number) => save(cart.lines.flatMap((l, n) => (n !== i ? l : l.qty + by < 1 ? [] : { ...l, qty: Math.min(MOST.guest, l.qty + by) })));
  const send = () => start(async () => {
    setWrong("");
    const data = new FormData();
    for (const [key, value] of Object.entries({ slug: shop.slug, once: cart.once, lines: JSON.stringify(cart.lines), note, total: String(total) })) data.set(key, value);
    const { error, wait } = await orderFromTableAction({}, data);
    if (error) { setWrong(t(error)); router.refresh(); return; } // the page then has the new prices
    if (wait) { setWrong(fill(t("table.wait"), { n: wait })); return; }
    clearCart();
    toast(t("table.ordered"));
    router.push(`/shop/${shop.slug}`);
  });
  const editing = edit === undefined ? undefined : lines[edit];
  return (
    <div className="page">
      {back}<h1 className="page-title">{t("cart.title")}</h1>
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
            <div className="row between" style={{ paddingTop: 12 }}><Link className="link" href={`/shop/${shop.slug}`}>{t("cart.addMore")}</Link><button type="button" className="link" onClick={() => setAsking(true)}>{t("cart.clear")}</button></div>
          </section>
          <TableBar lang={lang} state={state} />
        </div>
        <aside className="stack">
          <section className="panel stack">
            <div className="row between"><strong>{t("cart.total")}</strong><strong className="num price">{formatMoney(total)}</strong></div>
            <p className="sm muted">{t("table.payText")}</p>
          </section>
          {state.stopped && <p className="notice red">{t(state.stopped)}</p>}
          <div className="field"><label htmlFor="table-note">{t("cart.note")}</label><input id="table-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t("cart.notePh")} /></div>
          {wrong && <p className="form-error" role="alert">{wrong}</p>}
          <button type="button" className="btn block" disabled={busy || gone || Boolean(state.stopped)} onClick={send}>{t("table.place")}</button>
        </aside>
      </div>
      {editing?.dish && <DishWindow lang={lang} dish={editing.dish} groups={shop.groups} color={shop.color} onClose={() => setEdit(undefined)} order={{ line: editing.line, onPut: (line) => { save(putLine(cart.lines, line, MOST.guest, edit)); setEdit(undefined); } }} />}
      {clear}
    </div>
  );
}

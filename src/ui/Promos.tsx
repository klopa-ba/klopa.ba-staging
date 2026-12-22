"use client";
import { useEffect, useState, useTransition } from "react";
import { codeName, dealProblem, worksFor, type Deal } from "@/core/codes";
import { formatMoney } from "@/core/menu";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { checkPromoAction } from "@/server/actions";
import { keepCode, useCart, useKeptCode } from "./cart";
import { Icon } from "./Icon";
import { dealRules, dealText } from "./promo-text";
import { toast } from "./toast";

type StripProps = { lang: Lang; shop: { slug: string; name: string }; /** The guest sits at a table. */ table: boolean; /** What the guest can order without a table. */ ways: string[]; /** The shop takes orders from tables. */ tables: boolean; free: number | null; codes: Deal[]; notice: string };

/** The message of the shop, free delivery and codes. Codes that work only in the shop are shown online too, to bring people in. */
export function OfferStrip({ lang, shop, table, ways, tables, free, codes, notice }: StripProps) {
  const t = translator(lang), cart = useCart();
  const works = (d: Deal) => (table ? worksFor(d.place, "tables") : ways.some((w) => worksFor(d.place, w) && (d.kind !== "delivery" || w === "delivery"))), inside = (d: Deal) => !table && tables && worksFor(d.place, "tables");
  const shown = codes.filter((d) => works(d) || inside(d));
  if (!notice && free === null && !shown.length) return null;
  const take = (code: string) => {
    if (cart?.lines.length && cart.slug !== shop.slug) { toast(fill(t("promo.otherCart"), { n: cart.shop }), true); return; }
    keepCode(shop.slug, code);
    toast(fill(t("promo.saved"), { n: code }));
  };
  return (
    <section className="offer-strip" aria-label={t("offer.title")}>
      {notice && <div className="offer note"><Icon name="megaphone" /><span>{notice}</span></div>}
      {free !== null && <div className="offer ride"><Icon name="bike" /><span><strong>{t("free.title")}</strong><small>{fill(t("free.over"), { n: formatMoney(free) })}</small></span></div>}
      {shown.map((d) => works(d)
        ? <button key={d.code} type="button" className="offer code" onClick={() => take(d.code)}><Icon name="percent" /><span><strong>{dealText(lang, d)}: <code>{d.code}</code></strong><small>{dealRules(lang, d)}</small></span></button>
        : <div key={d.code} className="offer inside"><Icon name="table" /><span><strong>{t("place.only")}: {dealText(lang, d)}, <code>{d.code}</code></strong><small>{[dealRules(lang, d).replace(/\.$/, ""), t("place.come")].filter(Boolean).join(". ")}</small></span></div>)}
    </section>
  );
}

type Checked = { code: string; deal?: Deal; error?: TextKey };
/** The code that waits for this order. The server says what it gives, and this page whether it fits the cart. `on`: the shop uses codes. */
export function useDeal(lang: Lang, slug: string | undefined, on: boolean, food: number, channel: string) {
  const t = translator(lang), kept = useKeptCode(slug), code = on ? kept : "", [checked, setChecked] = useState<Checked>(), known = checked?.code === code ? checked : undefined, ask = Boolean(slug && code && !known);
  useEffect(() => {
    if (!ask) return;
    let current = true;
    checkPromoAction(slug!, code).then((r) => { if (current) setChecked({ code, ...r }); }, () => { if (current) setChecked({ code, error: "app.error" }); });
    return () => { current = false; };
  }, [ask, slug, code]);
  const found = code ? known?.deal : undefined, problem = found ? dealProblem(found, food, channel) : (code && known?.error) || null;
  return {
    code, /** The code that counts now. */ deal: found && !problem ? found : null, /** The answer of the server is still missing. */ waiting: ask,
    problem: problem ? fill(t(problem), { n: formatMoney(found?.min ?? 0) }) : "",
    /** Asks the server again, for example after it refused the order. */ again: () => setChecked(undefined),
    take: async (text: string) => {
      const next = codeName(text);
      if (next) { const r = await checkPromoAction(slug!, next); setChecked({ code: next, ...r }); if (r.deal && !dealProblem(r.deal, food, channel)) toast(t("promo.applied")); }
      keepCode(slug!, next);
    },
  };
}

/** One code for each order. */
export function CodeBox({ lang, promo }: { lang: Lang; promo: ReturnType<typeof useDeal> }) {
  const t = translator(lang), [busy, start] = useTransition(), [typed, setTyped] = useState<string>(), text = typed ?? promo.code;
  const use = (code: string) => start(async () => { await promo.take(code); setTyped(undefined); });
  if (promo.deal) return <div className="code-box"><div className="row between"><span className="row"><Icon name="percent" /><strong>{promo.deal.code}</strong> <span className="sm">{dealText(lang, promo.deal)}</span></span><button type="button" className="link" onClick={() => use("")}>{t("cart.remove")}</button></div></div>;
  return (
    <div className="code-box">
      <label htmlFor="promo-code" className="label">{t("promo.have")}</label>
      <div className="row"><input className="input grow" id="promo-code" value={text} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); use(text); } }} maxLength={20} autoComplete="off" autoCapitalize="characters" /><button type="button" className="btn light" disabled={busy || promo.waiting} onClick={() => use(text)}>{t("promo.use")}</button></div>
      {promo.problem && typed === undefined && <p className="form-error" role="alert">{promo.problem}</p>}
    </div>
  );
}

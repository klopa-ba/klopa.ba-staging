"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { sameAgainAction } from "@/server/actions";
import { Confirm } from "./ActionButton";
import { setLines, useCart } from "./cart";
import { toast } from "./toast";

/** Puts the same dishes into the cart, at the prices of today. */
export function OrderAgain({ lang, order, shop, label = "orders.again", look = "" }: { lang: Lang; order: string; shop: { slug: string; name: string }; label?: TextKey; look?: string }) {
  const t = translator(lang), router = useRouter(), cart = useCart(), [asking, setAsking] = useState(false), [busy, start] = useTransition();
  const go = () => start(async () => {
    setAsking(false);
    const data = new FormData();
    data.set("id", order);
    const { error, cart: same } = await sameAgainAction({}, data);
    if (error || !same) { toast(t(error ?? "app.error"), true); return; }
    toast(t(same.dropped ? "cart.dropped" : "orders.filled"), same.dropped);
    if (same.lines.length) setLines(same.slug, same.shop, same.lines);
    router.push(same.lines.length ? `/cart?shop=${same.slug}` : `/shop/${same.slug}`);
  });
  return (
    <>
      <button type="button" className={`btn ${look}`} disabled={busy} onClick={() => (cart && cart.slug !== shop.slug ? setAsking(true) : go())}>{t(label)}</button>
      {asking && cart && <Confirm lang={lang} title={t("cart.switchTitle")} text={fill(t("cart.switchText"), { a: cart.shop, b: shop.name })} yes={t("cart.switchYes")} look="" onYes={go} onClose={() => setAsking(false)} />}
    </>
  );
}

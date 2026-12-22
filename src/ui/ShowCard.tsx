"use client";
import { useEffect, useState } from "react";
import { fill, translator, type Lang } from "@/i18n/texts";
import { showCardAction } from "@/server/actions";
import { Icon } from "./Icon";
import { Modal } from "./Modal";

type Shown = Awaited<ReturnType<typeof showCardAction>>;

/** The card as the guest shows it to the waiter. The server makes the code, a new one every minute, so a photo of it is useless. */
export function ShowCard({ lang, id, shop, no, count }: { lang: Lang; id: string; shop: string; no: string; count: string }) {
  const t = translator(lang), [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="card-show" onClick={() => setOpen(true)}><Icon name="qr" /><span className="grow">{t("card.showMine")}</span><b className="num">{no}</b></button>
      {open && <Modal lang={lang} title={shop} sub={count} onClose={() => setOpen(false)}><Live lang={lang} id={id} no={no} /></Modal>}
    </>
  );
}
function Live({ lang, id, no }: { lang: Lang; id: string; no: string }) {
  const t = translator(lang), [card, setCard] = useState<Shown & { until: number }>(), [now, setNow] = useState(0), left = card?.code ? Math.max(0, Math.ceil((card.until - now) / 1000)) : 0;
  useEffect(() => {
    let current = true, until = 0, asking = false;
    const ask = async () => {
      asking = true;
      const r: Shown = await showCardAction(id).catch(() => ({ error: "app.error" as const }));
      if (!current) return;
      const at = Date.now();
      until = at + (r.left ?? 15) * 1000; // after a mistake it asks again a little later
      setNow(at);
      setCard({ ...r, until });
      asking = false;
    };
    const tick = () => { const at = Date.now(); setNow(at); if (at >= until && !asking) void ask(); };
    void ask();
    const timer = setInterval(tick, 1000);
    return () => { current = false; clearInterval(timer); };
  }, [id]);
  return (
    <div className="my-card">
      {/* eslint-disable-next-line @next/next/no-img-element -- made by the server, needs no optimisation */}
      <div className="card-qr big">{card?.picture && <img src={card.picture} alt={t("card.no")} width={192} height={192} />}</div>
      <p className="num"><strong>{card?.no ?? no}</strong></p>
      {card?.error ? <p className="form-error" role="alert">{t(card.error)}</p> : <><p className="label">{t("card.codeNow")}</p><output className="card-code num">{card?.code ?? "····"}</output><small>{card?.code ? fill(t("card.codeLeft"), { n: left }) : t("app.loading")}</small></>}
      <p className="sm muted">{t("card.codeText")}</p>
    </div>
  );
}

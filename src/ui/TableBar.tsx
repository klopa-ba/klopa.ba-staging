"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { timeLabel } from "@/i18n/when";
import { callFromTableAction, leaveTableAction } from "@/server/actions";
import type { TableState } from "@/server/guest-orders";
import { useAction } from "./ActionButton";
import { Icon } from "./Icon";
import { toast } from "./toast";

const EVERY = 8000;

/** The blue bar for a guest at a table: the answer of the staff, a waiter, the bill. It looks for a new answer by itself. */
export function TableBar({ lang, state: first }: { lang: Lang; state: TableState }) {
  const t = translator(lang), router = useRouter(), [state, setState] = useState(first), [from, setFrom] = useState(first), [busy, start] = useTransition(), [run, leaving] = useAction(lang);
  if (from !== first) { setFrom(first); setState(first); }
  const open = state.answer !== null;
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const answer = await fetch(`/api/v1/table?shop=${encodeURIComponent(first.slug)}`, { cache: "no-store" }).catch(() => null);
      if (!answer?.ok) return;
      const next = (await answer.json()) as TableState | null;
      if (next) setState(next);
      else router.refresh(); // the time at the table is over
    }, EVERY);
    return () => clearInterval(timer);
  }, [open, first.slug, router]);
  const call = (kind: "waiter" | "bill") => start(async () => {
    const data = new FormData();
    data.set("slug", first.slug);
    data.set("kind", kind);
    const { error, wait } = await callFromTableAction({}, data);
    if (error) { toast(t(error), true); router.refresh(); }
    else toast(wait ? fill(t("table.wait"), { n: wait }) : t(`table.sent.${kind}`), Boolean(wait));
  });
  const says = !state.answer ? t("table.how") : state.answer === "accepted" && state.ready ? fill(t("table.state.acceptedAt"), { n: timeLabel(state.ready) }) : t(`table.state.${state.answer}` as TextKey);
  return (
    <section className="table-bar">
      <span className="table-no"><small>{t("table.one")}</small><b>{state.table}</b></span>
      <div className="grow"><strong>{t("table.youAre")}</strong><p className="sm" role="status">{state.stopped ? t(state.stopped) : says}</p></div>
      <div className="row wrap">
        <button type="button" className="btn light small" disabled={busy || Boolean(state.stopped)} onClick={() => call("waiter")}><Icon name="bell" />{t("table.call.waiter")}</button>
        <button type="button" className="btn light small" disabled={busy || Boolean(state.stopped)} onClick={() => call("bill")}><Icon name="receipt" />{t("table.call.bill")}</button>
        <button type="button" className="link" disabled={leaving} onClick={() => run(leaveTableAction, {}, () => toast(t("table.left")))}>{t("table.leave")}</button>
      </div>
    </section>
  );
}

"use client";
import { useState } from "react";
import { fill, translator, type Lang } from "@/i18n/texts";
import { addTablesAction, changeTableAction, deleteTableAction, newCodeAction, qrRulesAction } from "@/server/actions";
import type { OrderRules } from "@/core/orders";
import type { ShopTable } from "@/server/tables";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Logo } from "./kit";
import { Modal } from "./Modal";

type Table = Omit<ShopTable, "code"> & { link: string; picture: string };
type Props = { lang: Lang; shop: { id: string; name: string; color: string }; tables: Table[]; rules: OrderRules; /** The loyalty programme in one line, when guests earn stamps in the venue. */ loyalty?: string };

/** The card for a table: the shop, the number and one instruction. */
function Card({ lang, shop, table, loyalty }: { lang: Lang; shop: Props["shop"]; table: Table; loyalty?: string }) {
  const t = translator(lang);
  return (
    <div className="qr-card" style={{ "--card": shop.color } as React.CSSProperties}>
      <header><strong>{shop.name}</strong></header>
      {/* eslint-disable-next-line @next/next/no-img-element -- made here, needs no optimisation */}
      <img className="qr" src={table.picture} alt={fill(t("table.codeFor"), { n: table.name })} width={260} height={260} />
      <b>{fill(t("table.n"), { n: table.name })}</b><p>{t("table.cardText")}</p>{loyalty && <small>{loyalty}</small>}<Logo />
    </div>
  );
}

/** Tables with their QR codes, adding new ones, and the rules for requests from tables. */
export function Tables({ lang, shop, tables, rules, loyalty }: Props) {
  const t = translator(lang), [open, setOpen] = useState<string>(), table = tables.find((x) => x.id === open), close = () => setOpen(undefined), areas = [...new Set(tables.map((x) => x.area))].filter(Boolean), branch = <input type="hidden" name="branch" value={shop.id} />;
  const next = Math.min(999, Math.max(0, ...tables.map((x) => Number(x.name) || 0)) + 1);
  return (
    <>
      <div className="grid-2 wide-left">
        <section className="panel">
          <div className="panel-head"><div><h2>{t("table.codes")}</h2><p>{t("table.codesSub")}</p></div>{tables.length > 0 && <button type="button" className="btn ink" onClick={() => window.print()}><Icon name="printer" />{t("table.printAll")}</button>}</div>
          {!tables.length && <p className="muted">{t("table.none")}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element -- made here, needs no optimisation */}
          <div className="qr-grid">{tables.map((x) => <button key={x.id} type="button" className="qr-tile" aria-label={fill(t("table.codeFor"), { n: x.name })} onClick={() => setOpen(x.id)}><img src={x.picture} alt="" width={96} height={96} /><b>{x.name}</b><small>{x.area}</small></button>)}</div>
        </section>
        <div className="stack">
          <section className="panel stack">
            <div><h2>{t("table.add")}</h2><p className="sm muted">{t("table.addSub")}</p></div>
            <ActionForm key={next} lang={lang} action={addTablesAction} button="table.addBtn">
              {branch}
              <div className="field-row"><Field label={t("table.from")} name="first" type="number" min={1} max={999} defaultValue={next} /><Field label={t("table.count")} name="count" type="number" min={1} max={60} defaultValue={tables.length ? 1 : 10} /><Field label={t("table.seatsEach")} name="seats" type="number" min={1} max={30} defaultValue={4} /></div>
              <Field label={t("table.area")} hint={t("table.areaHint")} name="area" maxLength={30} list="areas" defaultValue={areas.at(-1) ?? t("table.areaDefault")} />
              <datalist id="areas">{areas.map((a) => <option key={a} value={a} />)}</datalist>
            </ActionForm>
            <p className="sm muted">{t("table.same")}</p>
          </section>
          <section className="panel"><h2>{t("table.stepsTitle")}</h2><ol className="steps">{([1, 2, 3] as const).map((n) => <li key={n}>{t(`table.step${n}`)}</li>)}</ol></section>
          <section className="panel stack">
            <h2>{t("qrset.title")}</h2>
            <ActionForm lang={lang} action={qrRulesAction} button="shop.save" keep>
              {branch}
              <Field label={t("qrset.session")} hint={t("qrset.sessionHint")} name="session_minutes" type="number" min={5} max={720} defaultValue={rules.session_minutes} />
              <div className="field-row"><Field label={t("qrset.call")} name="call_pause" type="number" min={0} max={600} defaultValue={rules.call_pause} /><Field label={t("qrset.order")} name="order_pause" type="number" min={0} max={600} defaultValue={rules.order_pause} /></div>
              <div className="field-row"><Field label={t("qrset.remind")} name="remind_minutes" type="number" min={1} max={120} defaultValue={rules.remind_minutes} /><Field label={t("qrset.escalate")} name="escalate_minutes" type="number" min={1} max={120} defaultValue={rules.escalate_minutes} /></div>
              <Field label={t("qrset.close")} name="close_minutes" type="number" min={1} max={240} defaultValue={rules.close_minutes} />
            </ActionForm>
          </section>
        </div>
      </div>
      <div className="qr-print printable" aria-hidden="true">{tables.map((x) => <Card key={x.id} lang={lang} shop={shop} table={x} />)}</div>
      {table && (
        <Modal lang={lang} title={fill(t("table.n"), { n: table.name })} wide onClose={close}>
          <div className="code-view">
            <Card loyalty={loyalty} lang={lang} shop={shop} table={table} />
            <ActionForm key={table.id} lang={lang} action={changeTableAction} button="shop.save" keep onDone={close}>
              {branch}<input type="hidden" name="id" value={table.id} />
              <Field label={t("table.number")} name="number" maxLength={8} defaultValue={table.name} /><Field label={t("table.area")} name="area" maxLength={30} defaultValue={table.area} /><Field label={t("table.seatsEach")} name="seats" type="number" min={1} max={30} defaultValue={table.seats} />
            </ActionForm>
          </div>
          <a className="link" href={table.link} target="_blank" rel="noopener">{t("table.openMenu")}</a>
          <p className="sm muted" style={{ overflowWrap: "anywhere" }}>{table.link}</p>
          <div className="modal-foot">
            <ActionButton lang={lang} action={deleteTableAction} fields={{ branch: shop.id, id: table.id }} label="table.delete" look="danger" ask={{ title: `${t("table.delete")}?`, text: t("table.deleteText") }} said="done.deleted" />
            <ActionButton lang={lang} action={newCodeAction} fields={{ branch: shop.id, id: table.id }} label="table.newCode" look="light" ask={{ title: t("table.newCode"), text: t("table.newCodeText"), look: "" }} said="table.newCodeDone" />
          </div>
        </Modal>
      )}
    </>
  );
}

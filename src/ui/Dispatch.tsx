"use client";
import { useState } from "react";
import { directions, driveTo, type Point } from "@/core/delivery";
import { orderNo } from "@/core/orders";
import { fill, translator, type Lang } from "@/i18n/texts";
import { driverAction, failDeliveryAction, retryDeliveryAction } from "@/server/actions";
import type { OrderView } from "@/server/orders";
import { ActionButton } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ZoneKey, driveText } from "./Zones";

/* Parts of a delivery that the board, the order window and the driver's screen share. */

export const Directions = ({ lang, at }: { lang: Lang; at: Point | null }) => at && <a className="link sm" target="_blank" rel="noopener noreferrer" href={directions(at)}>{translator(lang)("mix.googleDirections")} ↗</a>;

/** Where it goes, with the zone and an estimate of the drive. */
export function DropPlace({ lang, order: o, place, links = true }: { lang: Lang; order: OrderView; /** Where the shop is. */ place?: Point | null; links?: boolean }) {
  const drive = place ? driveTo(place, o.at) : null;
  return (
    <>
      <span>{o.zone && <ZoneKey n={o.zone} />} {o.address}{o.addressNote && <small> · {o.addressNote}</small>}</span>
      {drive && <span className="drive"><Icon name="bike" />{driveText(lang, drive)}</span>}
      {links && <Directions lang={lang} at={o.at} />}
    </>
  );
}

/** The driver of a delivery, and what to do when nobody took it. */
export function Dispatch({ lang, branch, order: o, assign }: { lang: Lang; branch: string; order: OrderView; /** The shop uses the driver's screen. */ assign: boolean }) {
  const t = translator(lang), [open, setOpen] = useState<"driver" | "failed">(), close = () => setOpen(undefined);
  if (o.channel !== "delivery" || (o.status !== "ready" && o.status !== "delivering")) return null;
  const ids = <><input type="hidden" name="branch" value={branch} /><input type="hidden" name="id" value={o.id} /></>, back = <button type="button" className="btn light" onClick={close}>{t("app.back")}</button>;
  return (
    <>
      {o.failed && <p className="notice red">{t("mix.failed")}: {o.failed}</p>}
      <div className="row wrap">
        {assign && <button type="button" className="btn light small" onClick={() => setOpen("driver")}><Icon name="bike" />{o.driver || t("mix.assign")}</button>}
        {o.status === "delivering" && (o.failed ? <ActionButton lang={lang} action={retryDeliveryAction} fields={{ branch, id: o.id }} label="mix.retry" look="light small" /> : <button type="button" className="btn light small" onClick={() => setOpen("failed")}>{t("mix.failed")}</button>)}
      </div>
      {open === "driver" && <Modal lang={lang} title={fill(`${t("mix.assign")} · {n}`, { n: orderNo(o.number) })} onClose={close}><ActionForm lang={lang} action={driverAction} button="shop.save" keep onDone={close} beside={back}>{ids}<Field label={t("mix.driverName")} name="driver" defaultValue={o.driver} minLength={2} maxLength={60} autoComplete="off" /></ActionForm></Modal>}
      {open === "failed" && <Modal lang={lang} title={fill(`${t("mix.failed")} · {n}`, { n: orderNo(o.number) })} onClose={close}><ActionForm lang={lang} action={failDeliveryAction} button="shop.save" look="danger" keep onDone={close} beside={back}>{ids}<Field label={t("mix.failedWhy")} name="failed" placeholder={t("mix.failedPh")} minLength={3} maxLength={200} autoComplete="off" /></ActionForm></Modal>}
    </>
  );
}

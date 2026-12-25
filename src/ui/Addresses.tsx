"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ADDRESS_KINDS, openRings, zoneAt, type Address, type AddressKind, type Area, type Point, type Zone } from "@/core/delivery";
import { fill, translator, type Lang } from "@/i18n/texts";
import { chooseAddressAction, deleteAddressAction, saveAddressAction } from "@/server/actions";
import { ActionButton, useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field, Select } from "./Field";
import { Icon, type IconName } from "./Icon";
import { Pill } from "./kit";
import { Modal } from "./Modal";
import { StreetMap } from "./StreetMap";
import { toast } from "./toast";

/* Saved addresses: home, work and others. A customer writes an address and marks it on the map once; later orders only choose one. */

export type Town = { id: string; name: string };
const ICON: Record<AddressKind, IconName> = { home: "home", work: "store", other: "pin" };
const nameOf = (lang: Lang, a: Pick<Address, "kind" | "label">) => a.label || translator(lang)(`addr.${a.kind}`);
const AddressText = ({ lang, address: a }: { lang: Lang; address: Address }) => <><strong>{nameOf(lang, a)}</strong><br /><small>{a.address}{a.note && `, ${a.note}`}</small></>;

type FormProps = { lang: Lang; /** The address to change. Without it a new one is made. */ address?: Address; /** What the customer has already, to suggest the next kind. */ list: Address[];
  /** In the cart the town is the one of the shop, and the map shows where the shop delivers. */
  shop?: { town: Town; name: string; area: Area }; towns?: Town[]; onClose: () => void; onSaved?: () => void };

export function AddressWindow({ lang, address: a, list, shop, towns = [], onClose, onSaved }: FormProps) {
  const t = translator(lang), router = useRouter(), [city, setCity] = useState(shop?.town.id ?? a?.city ?? list[0]?.city ?? towns[0]?.id ?? ""), [pin, setPin] = useState<Point | null>(a?.at ?? null);
  const kind = a?.kind ?? ADDRESS_KINDS.find((k) => k === "other" || !list.some((x) => x.kind === k)), zone = shop && pin ? zoneAt(shop.area, pin) : null;
  // The town of an old address stays in the list also when Admin switched it off.
  const choices = a && !towns.some((x) => x.id === a.city) ? [...towns, { id: a.city, name: a.town }] : towns;
  return (
    <Modal lang={lang} title={t(a ? "addr.edit" : "addr.add")} sub={shop?.town.name} onClose={onClose}>
      <ActionForm lang={lang} action={saveAddressAction} button="addr.save" keep prepare={async () => (pin ? undefined : "error.pin")} onDone={() => { onClose(); onSaved?.(); router.refresh(); }} beside={<button type="button" className="btn light" onClick={onClose}>{t("app.back")}</button>}>
        <input type="hidden" name="id" value={a?.id ?? ""} /><input type="hidden" name="pin" value={pin ? JSON.stringify(pin) : ""} />
        <fieldset className="address-kinds"><legend className="sr-only">{t("addr.kind")}</legend>{ADDRESS_KINDS.map((k) => <label key={k} className="chip"><input type="radio" name="kind" value={k} defaultChecked={k === kind} /><Icon name={ICON[k]} />{t(`addr.${k}`)}</label>)}</fieldset>
        <div className="label-box"><Field label={t("addr.label")} name="label" defaultValue={a?.label} maxLength={24} placeholder={t("addr.labelPh")} required={false} /></div>
        {shop ? <input type="hidden" name="city" value={city} /> : <Select label={t("admin.city")} name="city" value={city} onChange={(e) => { setCity(e.target.value); setPin(null); }}>{choices.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>}
        <Field label={t("checkout.address")} name="address" defaultValue={a?.address} minLength={4} maxLength={100} autoComplete="street-address" />
        <Field label={t("checkout.addressNote")} name="note" defaultValue={a?.note} maxLength={160} placeholder={t("checkout.addressNotePh")} required={false} />
        <div><p className="label">{t("map.home")}</p><p className="sm muted">{t("map.homeHint")}</p></div>
        <StreetMap key={city} lang={lang} label={t("map.home")} city={city} shop={shop?.area.shop} rings={shop && openRings(shop.area)} pin={pin} onPick={setPin} message={pin ? (zone ? fill(t("zone.n"), { n: zone.n }) : shop ? "" : t("addr.pinned")) : t("geo.pinHint")} />
        {shop && pin && !zone && <p className="notice amber">{fill(t("map.outside"), { n: shop.name })}</p>}
      </ActionForm>
    </Modal>
  );
}

/** Where this order goes. Only addresses in the town of the shop are offered. */
export function AddressPicker({ lang, shop, list, chosen, any, onPick }: { lang: Lang; shop: NonNullable<FormProps["shop"]>; list: (Address & { zone: Zone | null })[]; chosen?: Address; /** The customer has an address in another town. */ any: boolean; onPick: (id: string) => void }) {
  const t = translator(lang), [run, busy] = useAction(lang), [open, setOpen] = useState<{ address?: Address }>();
  const add = (look: string) => <button type="button" className={`btn ${look}`} onClick={() => setOpen({})}><Icon name="plus" />{t("addr.add")}</button>;
  return (
    <>
      {!chosen ? <div className="notice stack tight"><strong>{fill(t(any ? "addr.noneCity" : "addr.none"), { n: shop.town.name })}</strong><span>{t("addr.once")}</span><div>{add("")}</div></div> : (
        <div className="stack tight">
          <div className="radio-cards">{list.map((a) => <label key={a.id} className="radio-card"><input type="radio" name="address" value={a.id} checked={a.id === chosen.id} disabled={busy} onChange={() => { onPick(a.id); run(chooseAddressAction, { id: a.id }); }} /><Icon name={ICON[a.kind]} /><span className="grow"><AddressText lang={lang} address={a} /></span></label>)}</div>
          <div className="row wrap">{add("light small")}<button type="button" className="link" onClick={() => setOpen({ address: chosen })}>{t("addr.edit")}</button></div>
        </div>
      )}
      {open && <AddressWindow lang={lang} address={open.address} list={list} shop={shop} onClose={() => setOpen(undefined)} onSaved={() => { onPick(open.address?.id ?? ""); toast(t("addr.saved")); }} />}
    </>
  );
}

/** All addresses, on the profile page. */
export function MyAddresses({ lang, list, towns }: { lang: Lang; list: Address[]; towns: Town[] }) {
  const t = translator(lang), router = useRouter(), [open, setOpen] = useState<{ address?: Address }>();
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>{t("addr.title")}</h2><p>{t("addr.once")}</p></div><button type="button" className="btn light" onClick={() => setOpen({})}><Icon name="plus" />{t("addr.add")}</button></div>
      {list.map((a) => (
        <div key={a.id} className="list-line">
          <Icon name={ICON[a.kind]} /><span className="grow"><AddressText lang={lang} address={a} /><br /><small>{a.town}</small></span>
          <button type="button" className="icon-btn" aria-label={`${t("cart.edit")}: ${nameOf(lang, a)}`} title={t("cart.edit")} onClick={() => setOpen({ address: a })}><Icon name="edit" /></button>
          <ActionButton lang={lang} action={async (before, data) => { const done = await deleteAddressAction(before, data); if (!done.error) router.refresh(); return done; }} fields={{ id: a.id }} label="addr.delete" about={nameOf(lang, a)} icon="trash" small said="addr.deleted" ask={{ title: t("addr.deleteTitle"), text: `${nameOf(lang, a)}: ${a.address}. ${t("addr.deleteText")}` }} />
        </div>
      ))}
      {!list.length && <p className="muted sm">{t("addr.none")}</p>}
      {open && <AddressWindow lang={lang} address={open.address} list={list} towns={towns} onClose={() => setOpen(undefined)} onSaved={() => toast(t("addr.saved"))} />}
    </section>
  );
}

/** On the home page: the address in use, and a window to choose another one. Its town decides which shops are shown. */
export function TownButton({ lang, list, towns }: { lang: Lang; list: Address[]; towns: Town[] }) {
  const t = translator(lang), router = useRouter(), [run, busy] = useAction(lang), [open, setOpen] = useState<"pick" | "add">(), now = list[0];
  const pick = (a: Address) => run(chooseAddressAction, { id: a.id }, () => { setOpen(undefined); router.refresh(); toast(a.city === now.city ? t("addr.saved") : fill(t("town.showing"), { n: a.town })); });
  return (
    <>
      <button type="button" className="town-btn" aria-label={`${t("town.change")}: ${now.town}, ${now.address}`} onClick={() => setOpen("pick")}><Icon name="pin" /><span><strong>{now.town}</strong><small>{now.address}</small></span></button>
      {open === "pick" && (
        <Modal lang={lang} title={t("town.title")} onClose={() => setOpen(undefined)}>
          <p className="sm muted">{t("town.text")}</p>
          <div className="stack tight town-list">{list.map((a) => <button key={a.id} type="button" className={`account-row ${a === now ? "on" : ""}`} aria-current={a === now || undefined} disabled={busy} onClick={() => pick(a)}><Icon name={ICON[a.kind]} /><span><AddressText lang={lang} address={a} /></span><Pill tone={a === now ? "green" : ""}>{a.town}</Pill></button>)}</div>
          <div className="modal-foot"><button type="button" className="btn light" onClick={() => setOpen(undefined)}>{t("app.back")}</button><button type="button" className="btn" onClick={() => setOpen("add")}><Icon name="plus" />{t("addr.add")}</button></div>
        </Modal>
      )}
      {open === "add" && <AddressWindow lang={lang} list={list} towns={towns} onClose={() => setOpen(undefined)} onSaved={() => toast(t("addr.saved"))} />}
    </>
  );
}
/** For a signed-in customer without an address. */
export function NeedAddress({ lang, towns }: { lang: Lang; towns: Town[] }) {
  const t = translator(lang), [open, setOpen] = useState(false);
  return <div className="notice row between wrap town-note"><span>{t("town.needAddress")}</span><button type="button" className="btn light small" onClick={() => setOpen(true)}><Icon name="plus" />{t("addr.add")}</button>{open && <AddressWindow lang={lang} list={[]} towns={towns} onClose={() => setOpen(false)} onSaved={() => toast(t("addr.saved"))} />}</div>;
}

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isBorder, MOST_POINTS, tooFar, zoneAt, ZONES, type Area, type Point, type Rings, type Zone, type ZoneNo } from "@/core/delivery";
import { formatAmount, formatMoney } from "@/core/menu";
import { fill, translator, type Lang, type TextKey } from "@/i18n/texts";
import { publishMapAction, zonePricesAction } from "@/server/actions";
import { useAction } from "./ActionButton";
import { ActionForm } from "./ActionForm";
import { Field, Select } from "./Field";
import { StreetMap } from "./StreetMap";
import { toast } from "./toast";
import { ZoneKey } from "./Zones";

type Shop = { id: string; address: string; city: string; town: string };
type Mode = "" | "shop" | "draw" | "test";

/** The owner marks the shop and draws up to three zones. Everything is only a draft in this browser until it is published. */
export function ZoneEditor({ lang, shop, area }: { lang: Lang; shop: Shop; area: Area & { version: number } }) {
  const t = translator(lang), router = useRouter(), [run, busy] = useAction(lang);
  const [place, setPlace] = useState(area.shop), [rings, setRings] = useState<Rings>(area.rings), [n, setN] = useState<ZoneNo>(1), [mode, setMode] = useState<Mode>(""), [points, setPoints] = useState<Point[]>([]), [spot, setSpot] = useState<Point | null>(null), [text, setText] = useState<string>(t("geo.ready")), [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [dirty]);

  function choose(next: Mode) { setMode(next); setPoints([]); setText(t(`geo.${next}Hint` as TextKey)); }
  function pick(p: Point) {
    if (mode === "shop") { setPlace(p); setMode(""); setDirty(true); setText(t("geo.shopSet")); }
    if (mode === "draw") {
      if (points.length >= MOST_POINTS) return setText(t("geo.maxPoints"));
      setPoints([...points, p]); setDirty(true); setText(t("geo.drawHint"));
    }
    if (mode === "test") {
      const zone = zoneAt({ ...area, shop: place, rings }, p);
      setSpot(p);
      setText(zone ? `${fill(t("zone.n"), { n: zone.n })} · ${t("geo.fee")} ${formatMoney(zone.fee)} · ${fill(t("venue.min"), { n: formatMoney(zone.min) })}` : t("zone.notHere"));
    }
  }
  function finish() {
    if (!isBorder(points)) return setText(t("geo.invalid"));
    setRings({ ...rings, [n]: points }); setPoints([]); setMode(""); setText(t("geo.staged"));
  }
  function remove() {
    const rest = { ...rings };
    delete rest[n];
    setRings(rest); setPoints([]); setMode(""); setDirty(true); setText(t("geo.staged"));
  }
  function publish() {
    if (!place) return;
    if (tooFar(place, rings, area.radius)) return setText(fill(t("zone.tooFar"), { n: area.radius }));
    run(publishMapAction, { branch: shop.id, version: String(area.version), shop: JSON.stringify(place), rings: JSON.stringify(rings) }, () => { setDirty(false); toast(t("done.saved")); router.refresh(); });
  }
  const tool = (label: TextKey, onClick: () => void, off = false, on?: boolean) => <button type="button" className={`btn small ${on ? "ink" : "light"}`} aria-pressed={on} disabled={off || busy} onClick={onClick}>{t(label)}</button>;
  return (
    <section className="panel stack">
      <div><h2>{t("geo.title")} · {shop.town}</h2><p>{shop.address} · <a className="link" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${shop.address}, ${shop.town}, Bosnia and Herzegovina`)}`}>{t("mix.findStreet")} ↗</a></p></div>
      <p className="sm muted">{t(area.version ? "geo.active" : "geo.intro")}</p>
      <Select label={t("geo.zone")} value={n} onChange={(e) => { setN(Number(e.target.value) as ZoneNo); setPoints([]); setMode(""); setText(t("geo.ready")); }}>{ZONES.map((x) => <option key={x} value={x}>{fill(t("zone.n"), { n: x })}</option>)}</Select>
      <div className="row wrap">{tool("geo.shop", () => choose("shop"), false, mode === "shop")}{tool("geo.draw", () => choose("draw"), false, mode === "draw")}{tool("zone.undo", () => { setPoints(points.slice(0, -1)); setText(t("geo.drawHint")); }, !points.length)}{tool("geo.finish", finish, points.length < 3)}{tool("geo.remove", remove, !rings[n])}{tool("geo.test", () => choose("test"), false, mode === "test")}</div>
      <StreetMap lang={lang} label={t("geo.title")} city={shop.city} shop={place} rings={rings} pin={spot} sketch={{ n, points }} message={text} onPick={pick} />
      <div className="row between wrap"><small>{t("geo.priority")}</small><button type="button" className="btn small green" disabled={busy || !place || mode === "draw"} onClick={publish}>{t("geo.publish")}</button></div>
    </section>
  );
}

/** The prices of the three zones. */
export function ZonePrices({ lang, branch, zones, rings }: { lang: Lang; branch: string; zones: Zone[]; rings: Rings }) {
  const t = translator(lang), money = (label: TextKey, name: string, value: number | null, more = {}) => <Field label={t(label)} name={name} inputMode="decimal" maxLength={8} autoComplete="off" defaultValue={value === null ? "" : formatAmount(value)} {...more} />;
  return (
    <section className="panel stack">
      <div><h2>{t("zone.prices")}</h2><p className="sm muted">{t("zone.pricesSub")}</p></div>
      <ActionForm lang={lang} action={zonePricesAction} button="shop.save" keep>
        <input type="hidden" name="branch" value={branch} />
        {zones.map((z) => (
          <fieldset key={z.n} className="zone-price">
            <legend><ZoneKey n={z.n} />{fill(t("zone.n"), { n: z.n })} <small>{t(rings[z.n] ? "geo.published" : "zone.notDrawn")}</small></legend>
            {money("zone.fee", `fee${z.n}`, z.fee)}{money("zone.min", `min${z.n}`, z.min)}<Field label={t("set.zoneMins")} name={`mins${z.n}`} type="number" min={0} max={120} defaultValue={z.minutes} />{money("zone.free", `free${z.n}`, z.free, { required: false, placeholder: t("zone.never") })}
          </fieldset>
        ))}
      </ActionForm>
    </section>
  );
}

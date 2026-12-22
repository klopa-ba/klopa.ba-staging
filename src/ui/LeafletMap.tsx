"use client";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { centerOf, ZONE_COLORS, ZONES, type Point } from "@/core/delivery";
import { translator } from "@/i18n/texts";
import { ICONS } from "./prototype/art";
import type { MapProps } from "./StreetMap";

/** The pictures of the map. OpenStreetMap allows light use like ours on the test site; see docs/INTEGRATIONS.md before the real launch. */
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png", MOST_ZOOM = 19;
const round = (n: number) => Math.round(n * 1e6) / 1e6;

export default function LeafletMap({ lang, label, city, shop, rings, pin, sketch, message, onPick }: MapProps) {
  const t = translator(lang), box = useRef<HTMLDivElement>(null), map = useRef<L.Map>(null), layer = useRef<L.LayerGroup>(null), [state, setState] = useState<"loading" | "ready" | "broken">("loading");
  const pick = useRef(onPick), first = useRef({ city, shop, rings, pin });
  useEffect(() => { pick.current = onPick; });

  useEffect(() => {
    const start = first.current, { at, zoom } = centerOf(start.city, start.shop), m = L.map(box.current!, { scrollWheelZoom: false, zoomControl: false }).setView(at, zoom);
    const words = translator(lang);
    L.control.zoom({ zoomInTitle: words("map.zoomIn"), zoomOutTitle: words("map.zoomOut") }).addTo(m);
    L.tileLayer(TILES, { maxZoom: MOST_ZOOM, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>', referrerPolicy: "strict-origin-when-cross-origin" })
      .on("load", () => setState("ready")).on("tileerror", () => setState((s) => (s === "ready" ? s : "broken"))).addTo(m);
    m.attributionControl.setPrefix(false);
    // Everything that matters is visible at the beginning.
    const points = [...(start.shop ? [start.shop] : []), ...Object.values(start.rings ?? {}).flat(), ...(start.pin ? [start.pin] : [])];
    const show = () => { m.invalidateSize(); if (points.length > 1) m.fitBounds(L.latLngBounds(points), { padding: [24, 24], maxZoom: 15, animate: false }); else if (points.length) m.setView(points[0], 15, { animate: false }); };
    show();
    m.on("click", (e) => pick.current?.([round(e.latlng.lat), round(e.latlng.lng)]));
    // A window opens with an animation, so the size is known only a moment later.
    let shown = false;
    const size = new ResizeObserver(() => { if (shown) m.invalidateSize(); else { shown = true; show(); } });
    size.observe(box.current!);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { size.disconnect(); m.remove(); map.current = null; };
  }, [lang]);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    for (const n of [...ZONES].reverse()) if (rings?.[n]?.length) L.polygon(rings[n], { color: ZONE_COLORS[n], fillOpacity: 0.2, interactive: false }).addTo(g);
    if (shop) L.marker(shop, { interactive: false, keyboard: false, icon: L.divIcon({ className: "map-shop", html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${ICONS.store}</svg>`, iconSize: [34, 34] }) }).addTo(g);
    if (sketch?.points.length) {
      const color = ZONE_COLORS[sketch.n];
      L.polyline(sketch.points, { color, dashArray: "6 5", interactive: false }).addTo(g);
      for (const p of sketch.points) L.circleMarker(p, { radius: 4, color, interactive: false }).addTo(g);
    }
    if (pin) L.circleMarker(pin, { radius: 7, color: "#fff", weight: 2, fillColor: "#1b5483", fillOpacity: 1, interactive: false }).addTo(g);
  }, [shop, rings, pin, sketch, lang]);

  const middle = (): Point => { const c = map.current!.getCenter(); return [round(c.lat), round(c.lng)]; };
  return (
    <div className="stack tight">
      <div ref={box} className={`live-street-map ${onPick ? "picks" : ""}`} role="application" aria-label={label} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget && onPick) { e.preventDefault(); onPick(middle()); } }} />
      <p className="sm muted" role="status">{state === "broken" ? t("geo.unavailable") : state === "loading" ? t("geo.loading") : message}</p>
    </div>
  );
}

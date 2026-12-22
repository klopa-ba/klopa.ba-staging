"use client";
import dynamic from "next/dynamic";
import type { Point, Rings, ZoneNo } from "@/core/delivery";
import type { Lang } from "@/i18n/texts";

export type MapProps = { lang: Lang; /** What the map is for, for people who hear the page. */ label: string; city: string; shop?: Point | null; rings?: Rings; pin?: Point | null;
  /** The border that is being drawn. */
  sketch?: { n: ZoneNo; points: Point[] };
  /** The line below the map. While the map loads, it says so there. */
  message?: string;
  /** A click on the map, or Enter for its middle. Without it the map is only for looking. */
  onPick?: (at: Point) => void };

/** The street map. Its library is large, so a page loads it only when somebody opens a map. */
export const StreetMap = dynamic(() => import("./LeafletMap"), { ssr: false, loading: () => <div className="live-street-map" aria-busy /> });

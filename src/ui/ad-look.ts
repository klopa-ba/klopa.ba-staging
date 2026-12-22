import type { AdKind, CampaignState } from "@/core/marketing";
import type { IconName } from "./Icon";
import type { Tone } from "./kit";

/* Icons and colours of the paid places. Not in a "use client" file, because pages that are made on the server use them too. */
export const AD_ICON = { banner: "image", brand: "store", featured: "star", delivery: "bike", deals: "percent" } as const satisfies Record<AdKind, IconName>;
export const CAMP_TONE: Record<CampaignState, Tone> = { active: "green", scheduled: "blue", paused: "amber", ended: "", stopped: "red" };

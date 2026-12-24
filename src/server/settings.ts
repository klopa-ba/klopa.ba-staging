import "server-only";
import { cache } from "react";
import type { z } from "zod";
import { FILTER_TEXT, type filterSwitch, type platformRules, type platformSwitch } from "@/core/admin-input";
import { asMember, asVisitor } from "@/db";
import type { TextKey } from "@/i18n/texts";
import { NotAllowed, writeLog } from "./accounts";
import type { Tx } from "./menu";

/** The switches that every page needs, asked once for each page. */
const readSwitches = cache(() => asVisitor((db) => db.selectFrom("platform_settings").select(["english", "suggestions"]).executeTakeFirstOrThrow()));
/** Is the choice BS/EN shown? */
export const englishIsOn = async () => (await readSwitches()).english;
/** Is the light bulb for change suggestions shown? */
export const suggestionsAreOn = async () => (await readSwitches()).suggestions;

export const readSettings = (me: string) =>
  asMember(me, (db) => db.selectFrom("platform_settings").select(["radius_km", "late_minutes", "no_show_limit", "approve_new", "english", "suggestions", "filters_off"]).executeTakeFirstOrThrow());
type Settings = Awaited<ReturnType<typeof readSettings>>;

/** The activity gets keys of texts, so everybody reads it in their own language. */
async function change(tx: Tx, me: string, values: Partial<Settings>, log: { key: TextKey; to?: TextKey; about?: string }) {
  const done = await tx.updateTable("platform_settings").set(values).executeTakeFirst();
  if (!done.numUpdatedRows) throw new NotAllowed();
  await writeLog(tx, me, null, "settings_changed", log);
}
export const saveRules = (me: string, rules: z.output<typeof platformRules>) => asMember(me, (tx) => change(tx, me, rules, { key: "plat.rules", about: `${rules.radius_km} km · ${rules.late_minutes} min · ${rules.no_show_limit}` }));
export const switchSetting = (me: string, s: z.output<typeof platformSwitch>) => asMember(me, (tx) => change(tx, me, { [s.name]: s.on }, { key: `plat.${s.name}`, to: s.on ? "plat.on" : "plat.off" }));
export const switchFilter = (me: string, f: z.output<typeof filterSwitch>) =>
  asMember(me, async (tx) => {
    const { filters_off } = await tx.selectFrom("platform_settings").select("filters_off").executeTakeFirstOrThrow();
    await change(tx, me, { filters_off: [...filters_off.filter((x) => x !== f.id), ...(f.on ? [] : [f.id])] }, { key: FILTER_TEXT[f.id], to: f.on ? "cat.visible" : "cat.hidden" });
  });

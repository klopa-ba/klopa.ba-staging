import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

/* `npm run look` copies the style files, the drawings and the floor plan from the prototype, which lies beside this folder.
   So both look and work the same. A new style file in the prototype also needs a line in src/ui/look.ts. */
const FROM = "../klopa.ba-prototype", TO = "src/ui/prototype";
const NOTE = "/* Copied from the prototype by `npm run look`. Change it there. */\n";

if (!existsSync(FROM)) throw new Error(`The prototype is not here: ${FROM}`);
const read = (file: string) => readFileSync(`${FROM}/${file}`, "utf8").replaceAll("\r\n", "\n");
for (const file of readdirSync(`${FROM}/css`)) writeFileSync(`${TO}/${file}`, NOTE + read(`css/${file}`));
writeFileSync(`${TO}/art.js`, `${NOTE}${read("js/core/art.js").trimEnd()}\n\nexport { art, ICONS };\n`);

/* The floor plan: its files become one module. src/ui/FloorPlan.tsx takes the place of the prototype around it. */
const box: { TEXTS?: Record<string, [string, string]> } = {};
vm.runInNewContext(`${read("js/data/texts.js")}\n;this.TEXTS = TEXTS;`, box);
const texts = Object.fromEntries(Object.entries(box.TEXTS!).filter(([key]) => key.startsWith("fe.")));

/** Replaces a part that must be there exactly once. If the prototype changed it, this stops and says so. */
const swap = (code: string, from: string | RegExp, to: string) => {
  if (code.split(from).length !== 2) throw new Error(`Not found exactly once in js/floor: ${from}`);
  return code.replace(from, () => to);
};
let code = ["state", "logic", "render", "editor", "live", "timeline", "dialogs", "app", "bridge"].map((name) => read(`js/floor/${name}.js`)).join("\n");
// Drawn again in a new window, the plan keeps its zoom and must also use it.
code = swap(code, "this.bg = svg.querySelector('.fe-bg');", "this.bg = svg.querySelector('.fe-bg'); this.applyView();");
code = code.replace(/^window\.FE = window\.FE \|\| \{\};\n|^'use strict';\n/gm, "");
code = swap(code, /  new MutationObserver\(\(\) => \{\n[\s\S]*?\}\)\.observe\(document\.body, \{ childList: true, subtree: true \}\);\n/, ""); // React says when to begin
code = swap(code, "#business/settings", "${around.settings}");
writeFileSync(`${TO}/floor.js`, `${NOTE}import { toast } from "../toast";

const TEXTS = ${JSON.stringify(texts)};
const around = { lang: "bs", settings: "", host: (_root, _message) => {} };
/** Who answers the plan now: src/ui/FloorPlan.tsx. */
export const connect = (values) => Object.assign(around, values);
const t = (key, vars = {}) => Object.entries(vars).reduce((text, [name, value]) => text.replaceAll(\`{\${name}}\`, value), TEXTS[key]?.[around.lang === "en" ? 1 : 0] ?? key);
const UI = { toast: (text) => toast(text, true) };
const floorHost = (root, message) => around.host(root, message);

/** @type {any} */
export const FE = {};
${code}
/* The clock of the shop, not of the tablet. */
const clock = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sarajevo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const shown = () => Object.fromEntries(clock.formatToParts(new Date()).map((part) => [part.type, part.value]));
FE.todayStr = () => { const now = shown(); return \`\${now.year}-\${now.month}-\${now.day}\`; };
FE.nowMin = () => { const now = shown(); return Number(now.hour) * 60 + Number(now.minute); };
`);
console.log(`Copied to ${TO}. Compare the pages, then publish.`);

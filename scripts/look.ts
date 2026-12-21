import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

/* `npm run look` copies the style files and the drawings from the prototype, which lies beside this folder.
   So both look the same. A new style file in the prototype also needs a line in src/ui/look.ts. */
const FROM = "../klopa.ba-prototype", TO = "src/ui/prototype";
const NOTE = "/* Copied from the prototype by `npm run look`. Change it there. */\n";

if (!existsSync(FROM)) throw new Error(`The prototype is not here: ${FROM}`);
for (const file of [...readdirSync(`${FROM}/css`), "art.js"]) {
  const css = file.endsWith(".css"), text = readFileSync(css ? `${FROM}/css/${file}` : `${FROM}/js/core/${file}`, "utf8").replaceAll("\r\n", "\n");
  writeFileSync(`${TO}/${file}`, NOTE + (css ? text : `${text.trimEnd()}\n\nexport { art, ICONS };\n`));
}
console.log(`Copied to ${TO}. Compare the pages, then publish.`);

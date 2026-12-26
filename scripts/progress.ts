/* Writes docs/PROGRESS.md, docs/CHANGELOG.md and "What is new" in README.md. Run it with: npm run progress */
import { readFileSync, writeFileSync } from "node:fs";
import { progressPage } from "../src/config/progress";
import { changelogPage, withNews } from "../src/i18n/changes";

writeFileSync("docs/PROGRESS.md", progressPage());
writeFileSync("docs/CHANGELOG.md", changelogPage());
writeFileSync("README.md", withNews(readFileSync("README.md", "utf8").replaceAll("\r\n", "\n")));
console.log("Written: docs/PROGRESS.md, docs/CHANGELOG.md, README.md");

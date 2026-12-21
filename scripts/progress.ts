/* Writes docs/PROGRESS.md and docs/CHANGELOG.md. Run it with: npm run progress */
import { writeFileSync } from "node:fs";
import { progressPage } from "../src/config/progress";
import { changelogPage } from "../src/i18n/changes";

writeFileSync("docs/PROGRESS.md", progressPage());
writeFileSync("docs/CHANGELOG.md", changelogPage());
console.log("Written: docs/PROGRESS.md, docs/CHANGELOG.md");

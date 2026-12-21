/* Writes docs/PROGRESS.md from src/config/progress.ts. Run it with: npm run progress */
import { writeFileSync } from "node:fs";
import { progressPage } from "../src/config/progress";

writeFileSync("docs/PROGRESS.md", progressPage());
console.log("Written: docs/PROGRESS.md");

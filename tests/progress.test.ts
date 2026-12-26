import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { changelogPage, CHANGES, withNews } from "@/i18n/changes";
import { FUNCTIONS, progressPage } from "@/config/progress";

test("the checklist has every function of the prototype, with the same name and phase", () => {
  const files = readdirSync("docs/functions").filter((f) => /^\d/.test(f));
  const listed = files.flatMap((f) => [...readFileSync(`docs/functions/${f}`, "utf8").matchAll(/^\| ([CBAS]-[A-Z]+-\d+) \| (.+?) \|.*\| (\d|–) \|/gm)].map((m) => `${m[1]} ${m[2]} ${m[3] === "–" ? 0 : m[3]}`));
  expect(listed.length).toBeGreaterThan(200);
  expect(FUNCTIONS.map((f) => `${f.id} ${f.name[1]} ${f.phase}`)).toEqual(listed);
});

test("a function that is not finished says what is missing", () => {
  expect(FUNCTIONS.filter((f) => (f.works === "part" || f.look === "part" || f.works === "skip") && !f.note).map((f) => f.id)).toEqual([]);
});

test("the written lists are up to date (npm run progress)", () => {
  const file = (name: string) => readFileSync(`docs/${name}.md`, "utf8").replaceAll("\r\n", "\n");
  expect(file("PROGRESS")).toBe(progressPage());
  expect(file("CHANGELOG")).toBe(changelogPage());
  const readme = readFileSync("README.md", "utf8").replaceAll("\r\n", "\n");
  expect(readme).toContain(`[${CHANGES[0].title[1]}](docs/CHANGELOG.md#${CHANGES.length}-`);
  expect(readme).toBe(withNews(readme));
});

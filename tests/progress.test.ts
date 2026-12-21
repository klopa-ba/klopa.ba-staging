import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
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

test("docs/PROGRESS.md is up to date (npm run progress)", () => expect(readFileSync("docs/PROGRESS.md", "utf8").replaceAll("\r\n", "\n")).toBe(progressPage()));

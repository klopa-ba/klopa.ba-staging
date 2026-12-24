import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// A button can be pressed before the page has loaded. The browser then sends the form by itself, and without "post" everything typed, also a password, lands in the web address.
it("no form can put what was typed into the web address, except a search", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
  const forms = files.flatMap((file) => [...readFileSync(join("src", file), "utf8").matchAll(/<form\b[\s\S]*?(?=onSubmit|>)/g)].map(([tag]) => ({ file, tag })));
  expect(forms.length).toBeGreaterThan(8);
  // A form with a server action is always sent with "post" by React.
  expect(forms.filter(({ tag }) => !/method="post"|action=\{|role="search"/.test(tag))).toEqual([]);
});

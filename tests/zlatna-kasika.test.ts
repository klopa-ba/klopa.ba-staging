import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, test } from "vitest";
import { findProblem } from "@/core/guard";
import { shopDetails } from "@/core/shop";
import { DRAWINGS } from "@/ui/drawings";
import { art } from "@/ui/prototype/art";
import { migrate, seed, seedKasika } from "../scripts/local-db";

/* The menu that the owners sent. */
let db: PGlite;
type Dish = { name: string; category: string; price: number; about: string; art: string; choices: Record<string, number>[] };
let dishes: Dish[];
beforeAll(async () => {
  db = await PGlite.create();
  await migrate(db);
  await seed(db);
  await seedKasika(db);
  dishes = (await db.query<Dish>(`select d.name_bs as name, c.name_bs as category, d.price, d.description_bs as about, d.art,
    (select coalesce(json_agg((select json_object_agg(x->>'name_bs', (x->>'price')::int) from jsonb_array_elements(g.choices) x) order by g.position), '[]') from option_groups g where g.id = any (d.groups) and g.branch_id = d.branch_id) as choices
    from dishes d join menu_categories c on c.id = d.category_id join branches b on b.id = d.branch_id where b.slug = 'zlatna-kasika' order by d.position`)).rows;
}, 60_000);
const one = (name: string, category?: string) => dishes.find((d) => d.name === name && (!category || d.category === category))!;

describe("the menu", () => {
  test("everything is there once, and a second run adds nothing", async () => {
    expect([dishes.length, new Set(dishes.map((d) => d.category)).size]).toEqual([277, 25]);
    expect(await seedKasika(db)).toBe(false);
    expect(new Set(dishes.map((d) => `${d.category}/${d.name}/${d.about}`)).size).toBe(277);
  });
  test("sizes give the prices of the list", () => {
    const prices = (d: Dish) => Object.values(d.choices[0]).map((x) => (d.price + x) / 100);
    expect(["Capricciosa", "Margherita", "Vegetarijana", "Funghi", "4 vrste sira", "Napolitana", "Zlatna Kasika"].map((x) => prices(one(x, "Pizza")))).toEqual([[10, 15], [9, 13], [9, 13], [9, 13], [10, 15], [9, 14], [11, 16]]);
    for (const x of ["Ćevapi sa žara", "Ćevapi u kajmaku"]) expect(prices(one(x))).toEqual([9, 12, 16]);
    expect(["Chicken nuggets", "Prirodna voda", "Mineralna voda", "Mineralna voda Olimpija", "Točeno Carlsberg"].map((x) => prices(one(x)))).toEqual([[8, 16], [3, 7], [3, 7.5], [3, 7], [4.5, 5.5]]);
  });
  test("flavours and fillings", () => {
    expect(["Palačinci", "Cappuccino", "Čaj", "Schweppes", "Jupi", "Limonata", "Somersby"].map((x) => Object.keys(one(x).choices[0]).length)).toEqual([10, 8, 15, 3, 2, 5, 6]);
  });
  test("sauces cost the same alone and as an extra", () => {
    const alone = Object.fromEntries(dishes.filter((d) => d.category === "Sosevi").map((d) => [d.name, d.price]));
    expect(one("Hamburger").choices[0]).toEqual(alone);
  });
  test("every drawing exists, and no text breaks the rules for shops", () => {
    for (const d of dishes) expect(art(d.art), d.name).toContain("<svg");
    expect(DRAWINGS.length).toBeGreaterThan(0);
    expect(findProblem(dishes.flatMap((d) => [d.name, d.about]), [], true)).toBeNull();
  });
});

test("it belongs to Test Roma, has the digital menu and pays for it", async () => {
  const { rows } = await db.query(`select o.name, b.status, b.listed, b.instagram, (select array_agg(service) from branch_services s where s.branch_id = b.id) as services, (select array_agg(service) from subscription_lines l where l.branch_id = b.id) as paid from branches b join businesses o on o.id = b.business_id where slug = 'zlatna-kasika'`);
  expect(rows).toEqual([{ name: "Test Roma d.o.o.", status: "active", listed: true, instagram: "Zlatna.Kasika75", services: ["menu"], paid: ["menu"] }]);
});

test("Instagram and Facebook: a name or a copied link, never another site", () => {
  const read = (instagram: string) => shopDetails.safeParse({ branch: "00000000-0000-4000-8000-000000000106", name: "Test", address: "Ulica 1", phone: "035 555 101", description_bs: "", description_en: "", instagram });
  for (const x of ["Test.Objekat", "@Test.Objekat", "https://www.instagram.com/Test.Objekat/?hl=bs"]) expect(read(x).data?.instagram).toBe("Test.Objekat");
  expect(read("").data?.instagram).toBe("");
  for (const x of ["https://example.com/x", "javascript:alert(1)", "dva imena"]) expect(read(x).success).toBe(false);
});

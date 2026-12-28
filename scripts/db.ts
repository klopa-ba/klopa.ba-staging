/* The database on our own computer. It lives in the folder .local-db and never touches the online one.
   npm run db           adds new migrations (also runs by itself before `npm run dev`)
   npm run db:reset     deletes the local data and starts again with the test shops
   npm run db:generate  writes src/db/types.ts and docs/SCHEMA.md from the migrations */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { migrate, seed, seedBilling, seedCodes, seedDelivery, seedKasika, seedLoyalty, seedMarketing, seedMenus, seedMessages, seedOrders, seedReports, seedReviews, seedTables } from "./local-db";
import { seedAccounts } from "./seed-accounts";

const FOLDER = ".local-db";
const command = process.argv[2] ?? "setup";

if (command === "generate") await generate();
else {
  if (command === "reset")
    try {
      rmSync(FOLDER, { recursive: true, force: true });
    } catch {
      console.error("The app is still running. Stop it first, then run this again.");
      process.exit(1);
    }
  const isNew = !existsSync(FOLDER);
  const db = await PGlite.create(FOLDER);
  const added = await migrate(db);
  if (isNew) await seed(db);
  else if (!(await db.query("select 1 from menu_categories limit 1")).rows.length) await seedMenus(db); // a database from phase 1
  await seedTables(db);
  await seedOrders(db);
  await seedDelivery(db);
  await seedBilling(db);
  await seedReviews(db);
  await seedCodes(db);
  await seedLoyalty(db);
  await seedMessages(db);
  await seedMarketing(db);
  if (!(await db.query("select 1 from users limit 1")).rows.length) await seedAccounts(db);
  await seedReports(db); // after the accounts, because their bell must not ring for old orders
  await seedKasika(db);
  await db.close();
  console.log(added.length ? `Database ready. New migrations: ${added.join(", ")}` : "Database ready.");
}

async function generate() {
  const db = await PGlite.create();
  await migrate(db);
  type Column = { table: string; column: string; type: string; nullable: boolean; has_default: boolean; note: string | null; key: string | null };
  const { rows } = await db.query<Column>(`
    select c.relname as "table", a.attname as "column", format_type(a.atttypid, a.atttypmod) as type, not a.attnotnull as nullable,
      (a.atthasdef or a.attidentity <> '') as has_default, col_description(c.oid, a.attnum) as note,
      (select string_agg(pg_get_constraintdef(k.oid), '; ' order by k.contype desc, k.conname) from pg_constraint k
        where k.conrelid = c.oid and a.attnum = any(k.conkey) and k.contype in ('p', 'f', 'u', 'c')) as key
    from pg_class c join pg_attribute a on a.attrelid = c.oid
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
    order by c.relname, a.attnum`);
  const policies = (await db.query<{ table: string; name: string; command: string; roles: string }>(
    `select tablename as "table", policyname as name, cmd as command, array_to_string(roles, ', ') as roles from pg_policies where schemaname = 'public' order by 1, 2`,
  )).rows;
  await db.close();

  const TYPES: Record<string, string> = {
    text: "string", uuid: "string", integer: "number", smallint: "number", boolean: "boolean", date: "string", "time without time zone": "string", "text[]": "string[]", "uuid[]": "string[]", bigint: "string", bytea: "Uint8Array", "integer[]": "number[]",
    "timestamp with time zone": "Timestamp", "double precision": "number", jsonb: "unknown",
  };
  const tables = [...new Set(rows.map((r) => r.table))];
  const pascal = (s: string) => s.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  const tsType = (r: Column) => {
    const base = TYPES[r.type];
    if (!base) throw new Error(`Add the type "${r.type}" to TYPES in scripts/db.ts (${r.table}.${r.column})`);
    const type = r.nullable ? `${base} | null` : base;
    if (!r.has_default) return type;
    return type === "Timestamp" ? "GeneratedTimestamp" : `Generated<${type}>`;
  };
  const body = tables.map((t) => `export interface ${pascal(t)} {\n${rows.filter((r) => r.table === t).map((r) => `  ${r.column}: ${tsType(r)};`).join("\n")}\n}`).join("\n\n");
  const uses = ["ColumnType", "Generated"].filter((n) => n === "ColumnType" ? body.includes("Timestamp") : body.includes("Generated<"));
  writeFileSync("src/db/types.ts", `// Written by \`npm run db:generate\`. Do not change by hand.\nimport type { ${uses.join(", ")} } from "kysely";\n\n${body.includes("Timestamp") ? "type Timestamp = ColumnType<Date, Date | string, Date | string>;\ntype GeneratedTimestamp = ColumnType<Date, Date | string | undefined, Date | string>;\n\n" : ""}${body}\n\nexport interface Database {\n${tables.map((t) => `  ${t}: ${pascal(t)};`).join("\n")}\n}\n`);

  const cell = (s: string | null) => (s ?? "").replaceAll("|", "\\|");
  writeFileSync("docs/SCHEMA.md", `# Tables and columns\n\nWritten by \`npm run db:generate\` from the migrations. Do not change by hand.\n\n${tables.map((t) => `## ${t}\n\n| Column | Type | Can be empty | Rules and links | Note |\n|---|---|---|---|---|\n${rows.filter((r) => r.table === t).map((r) => `| \`${r.column}\` | ${r.type} | ${r.nullable ? "yes" : "no"} | ${cell(r.key)} | ${cell(r.note)} |`).join("\n")}\n\nWho may do what: ${policies.filter((p) => p.table === t).map((p) => `${p.name} (${p.command}, ${p.roles})`).join("; ") || "closed for everybody except the server"}.`).join("\n\n")}\n`);
  console.log("Written: src/db/types.ts, docs/SCHEMA.md");
}

# How the parts fit together

```
phone / tablet ─► src/proxy.ts ─► pages of one portal ─► src/server ─► PostgreSQL
                  test password    src/app/[lang]/…       rules and      checks again
                  chooses portal                          permissions    who may see what
```

One Next.js app serves three portals. The web address decides which one opens, and the language is a cookie. An unknown address always gets the marketplace, never Business or Admin.

| Part | Own computer | Online staging |
|---|---|---|
| App | `npm run dev` | Vercel, free plan |
| Database | PGlite: real PostgreSQL inside the project | Supabase, Frankfurt |
| Choice between them | No settings | `DATABASE_URL` is set |

Why it is built like this: [DECISIONS.md](DECISIONS.md).

## The way of one page

1. `src/proxy.ts` looks at the address and the language cookie, and opens `src/app/[lang]/web`, `business` or `admin`. People never see these folder names in the address.
2. A private page starts with `export const instant = false` and calls `requireMember`, `requireOwner`, `requireAdmin`, or `openShop` for a page of one shop.
3. It reads with a function from `src/server`, which uses `asMember(me, …)`. A guest page uses `asVisitor(…)`. PostgreSQL then hides what this person may not see.
4. Pages are server components. Only parts that react to a tap are client components, in `src/ui`.

## The way of one change

1. A form (`ActionForm`) or a button (`ActionButton`) calls an action in `src/server/actions.ts`.
2. The action uses `run(guard, schema, data, work)`: who asks, is the input right (Zod schemas in `src/core`), do the work, turn known errors into a sentence.
3. The work is a function in `src/server` with `asMember`. It writes to the activity with `logForShop` or `writeLog`.
4. The answer is `{ done: true }`, `{ error: "a text key" }` or `{ go: "/page" }`. After `done` the page reads its data again by itself.

## Things that surprise people

| Thing | What to do |
|---|---|
| `redirect()` in an action opens the wrong portal | Return `{ go: "/page" }` |
| `cacheComponents` is on: a page may not read the time or the database while it is built | Guest pages call `await connection()` inside `<Suspense>`. Private pages have `instant = false` |
| The browser keeps the page before this one in the document | Do not use the same `id` on two pages. Add the name of the shop, as in the shop page |
| The React compiler's lint rules are on | Do not read a ref or change something outside while rendering. Put such work in a function outside the component |
| `notFound()` does not know the language | The page shows both languages |
| PGlite has one connection and one program | Stop the app before `npm run db:reset`. A second program cannot open `.local-db` |
| An empty menu translation | Guests see the Bosnian text. Use `say(lang, x)` |

PGlite is one program with one connection. It cannot show problems that appear only when many people write at the same moment. Rules such as "one table, one reservation" are therefore tested on GitHub with a real PostgreSQL (`tests/two-guests.test.ts`).

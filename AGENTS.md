# Rules for AI tools

The owners are two people without development experience. Explain in simple words, work in small steps and say honestly what was not tested.

## Start here

1. Read `docs/CURRENT_STATUS.md`: what works, what is open, what comes next.
2. Read `docs/ARCHITECTURE.md` (how the code works, and what surprises people), `docs/DATABASE.md` and `docs/DESIGN.md`.
3. `docs/DECISIONS.md` says why. Do not change a decision of the owners without asking them.

The owners publish by themselves with GitHub Desktop. Do not commit or push unless they ask. Every push to `main` goes online at once.

## Before you write code

- This Next.js version may differ from what you know. Read the guide in `node_modules/next/dist/docs/` first.
- Find the function in `docs/functions`. The prototype in `../klopa.ba-prototype` shows how it must look and behave. **Copy its functions, arrangement and look**, and read `docs/DESIGN.md`. Do not copy its rules without checking them: there, the browser decides everything.
- Work only on the current phase in `docs/ROADMAP.md`.

## Where things go

| Folder | Contents |
|---|---|
| `src/app/[lang]/web`, `business`, `admin` | Pages of the three portals. `src/proxy.ts` chooses the portal by address |
| `src/app/api/v1` | Addresses for programs |
| `src/core` | Pure rules without database and screen: prices, steps, times. Always with tests |
| `src/server` | Reading and changing data, permission checks |
| `src/db` | Connection and generated types |
| `src/ui` | Shared components and styles |
| `src/i18n/texts.ts` | All texts, in Bosnian and English |
| `src/ui/prototype` | Styles and drawings copied from the prototype with `npm run look`. Never change them here |
| `src/ui/design` | The new look, on top of the copies. Change the look here, see [docs/DESIGN.md](docs/DESIGN.md) |
| `src/config` | Name and addresses, and the list of progress. The name Klopa may change |
| `supabase/migrations` | Changes of the database |

## Rules that must not be broken

1. The server checks every permission, price and step. Never trust the browser.
2. Read data with the rights of the person who asks (`asVisitor` or `asMember` in `src/db`), so PostgreSQL also checks.
3. Every new table: row-level security on, explicit grants, and a permission test, all in the same change.
4. Every private page calls `requireMember`, `requireOwner` or `requireAdmin` itself, and every action calls `getMember` or `getAdmin`. The layout does not protect anything.
5. In an action return `{ go: "/page" }`. `redirect()` there opens the wrong portal.
6. A migration that is already in `main` is never changed. Add a new one. See `docs/MIGRATIONS.md`.
7. Money is in whole feninga (12,50 KM = 1250). Times are stored in UTC and shown in Sarajevo time.
8. No real people, shops, phone numbers, passwords or keys in the code, tests or seed.
9. Do not use Vercel's own database, storage or timed jobs, so that we can move.

## Finishing a task

1. Write the permission or rule test first, then the feature.
2. After a migration run `npm run db:generate`.
3. Run `npm run check` and `npm run build`. Then open the page and try it, also at phone width.
4. Add what people can see or use to `src/i18n/changes.ts`, for colleagues who do not read code.
5. In the same change, update the documents that became wrong and the state of each function in `src/config/progress.ts` (then `npm run progress`). Say honestly what is missing. `npm run progress` also writes `docs/CHANGELOG.md`. Update `docs/CURRENT_STATUS.md`, and add new decisions to `docs/DECISIONS.md`.

## When something fails

Read the whole error, repeat it, find the cause, then fix it. Do not switch off a test or a check to make it pass. If the local data is broken: stop the app, then `npm run db:reset`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

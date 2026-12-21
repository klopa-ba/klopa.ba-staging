# Klopa staging

The test version of Klopa: digital menus, reservations and orders for restaurants. All data is invented.

## Start on your computer

1. Install [Node.js](https://nodejs.org), the LTS version. You need nothing else.
2. Double-click **Start Klopa.cmd**. The first start takes a few minutes.

| Portal | Address on your computer |
|---|---|
| Marketplace | http://localhost:3000 |
| Business | http://business.localhost:3000 |
| Admin | http://admin.localhost:3000 |

Close the black window to stop the app.

## Online staging

| Portal | Address |
|---|---|
| Marketplace | https://klopa-ba-staging.vercel.app |
| Business | https://klopa-ba-staging-business.vercel.app |
| Admin | https://klopa-ba-staging-admin.vercel.app |

First comes the shared site password (any user name), unless it is turned off, then your own account. The test password below does not work online. Every push to `main` updates the site.

## Test accounts

All have the same password. It is in `scripts/seed-accounts.ts` (`LOCAL_PASSWORD`), together with all 10 staff accounts and Admin. They exist only on your computer.

| Try | Username | Portal |
|---|---|---|
| Owner with two shops | `roma.vlasnik` | Business |
| Waiter in one shop | `roma.konobar` | Business |
| Shared tablet | `panonika.tablet` | Business |
| Klopa | `klopa.admin` | Admin |

A new shop: Admin → **Dodaj objekat**, then set the status to **Aktivan**. The new owner signs in to Business and opens **Meni**.

Everyone has their own database, in the folder `.local-db`. You cannot break anything online.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app |
| `npm run check` | Runs all checks. Do this before every publish |
| `npm run db:reset` | Puts the test shops and accounts back. Stop the app first |
| `npm run look` | Copies the styles and drawings from the prototype |
| `npm run progress` | Writes `PROGRESS.md` and `CHANGELOG.md` after a change |
| `npm run db:generate` | Updates the list of tables after a new migration |

## Documents

| File | Contents |
|---|---|
| [AGENTS.md](AGENTS.md) | Rules for Claude and other AI tools |
| [docs/CURRENT_STATUS.md](docs/CURRENT_STATUS.md) | **Start here.** What works, what is open, next steps |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phases |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Decisions and their reasons, open questions |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | What people can see or use after each update. Written automatically |
| [docs/PROGRESS.md](docs/PROGRESS.md) | Every function: done, partly or not started, and what is missing |
| [docs/PRD.md](docs/PRD.md) | What we build, for whom, and what not |
| [docs/functions](docs/functions/README.md) | What every function of the prototype does |
| [docs/DESIGN.md](docs/DESIGN.md) | How it should look |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the parts fit together |
| [docs/DATABASE.md](docs/DATABASE.md) | What we store and the rules for it |
| [docs/SCHEMA.md](docs/SCHEMA.md) | All tables. Written automatically |
| [docs/MIGRATIONS.md](docs/MIGRATIONS.md) | How to change the database |
| [docs/SECURITY.md](docs/SECURITY.md) | Accounts, permissions, personal data |
| [docs/API.md](docs/API.md) | How programs talk to Klopa |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | Outside services and going online |
| [docs/GOING-ONLINE.md](docs/GOING-ONLINE.md) | Step by step: Supabase, Vercel, first Admin |
| [docs/TESTING.md](docs/TESTING.md) | What is tested |

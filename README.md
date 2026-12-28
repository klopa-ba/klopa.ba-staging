# Klopa staging

**[What is new](#what-is-new)** · **[Change log](docs/CHANGELOG.md)** · **[Progress](docs/PROGRESS.md)** · **[Where we are](docs/CURRENT_STATUS.md)** · **[How to contribute](CONTRIBUTING.md)** · **[Security](docs/SECURITY.md)** · **[All documents](#documents)**

Klopa is a platform for restaurants, cafés and similar shops in Bosnia and Herzegovina. A shop gets a digital menu, reservations and orders, and chooses only the services it needs.

This is the **test version**. It works like a real product, with accounts and a database, but all shops, people and orders are invented.

**New here?** Read "How it works" and "Try it online". To run or change the code, continue with "Start on your computer".

## What is new

<!-- news:start. Written by "npm run progress" from src/i18n/changes.ts. Do not edit it here. -->

| Update | Date | What changed |
|---|---|---|
| 50 | 2026-12-28 | [Forgotten password](docs/CHANGELOG.md#50-forgotten-password-2026-12-28) |
| 49 | 2026-12-28 | [Emails about orders and reservations](docs/CHANGELOG.md#49-emails-about-orders-and-reservations-2026-12-28) |
| 48 | 2026-12-28 | [The first real emails](docs/CHANGELOG.md#48-the-first-real-emails-2026-12-28) |
| 47 | 2026-12-28 | [Live orders on a phone](docs/CHANGELOG.md#47-live-orders-on-a-phone-2026-12-28) |
| 46 | 2026-12-26 | [Comments and notifications on suggestions](docs/CHANGELOG.md#46-comments-and-notifications-on-suggestions-2026-12-26) |

All updates: [change log](docs/CHANGELOG.md).

<!-- news:end -->

## How it works

There is one project with three websites, called portals:

| Portal | For whom | What they do there |
|---|---|---|
| **Guests** | People who eat | Find a shop, read the menu, reserve, order, follow the order, collect loyalty stamps |
| **Business** | Owners and staff of a shop | Take orders and reservations, change the menu, see reports and reviews |
| **Admin** | The Klopa team | Open shops, agree on services and prices, send invoices, answer complaints, plan changes |

A shop can use one or more of these services:

- **Digital menu**, opened by link or QR code
- **Reservations**, also without an account
- **Orders at the table**: the guest scans the QR code of the table, the staff see the order at once
- **Pickup** and **delivery**, with zones and prices on a map

One example from start to end: a guest orders for pickup → the order appears in Business under **Narudžbe uživo** → the staff accept it and mark it ready → the guest sees every step → Admin sees the order in the report of all shops.

### Who sees what in Business

| Role | Sees |
|---|---|
| Owner | Everything in the own shops, also accounts, activity, and what the shop pays to Klopa |
| Manager | Runs the shop: orders, menu, tables, reports, settings. Not accounts or Klopa's invoices |
| Waiter | Orders, reservations and loyalty stamps. Can mark a dish as sold out |
| Kitchen | Orders. No reservations. Can mark a dish as sold out |
| Driver | Only the deliveries, with name, phone and address |

### What it does not do

- No card payment, and no fiscal receipts. Klopa only sends the order. Guests pay in cash or at the cash register of the shop.
- No SMS. Emails (receipts and answers) go only to one shared test inbox. Sign-in codes of guests are on the screen.
- The invoices are only a test.
- No drivers from Klopa and no commission per order.

## Where we are

All 8 planned phases are built. Now we test, collect suggestions and improve.

- What works and what is still open: [docs/CURRENT_STATUS.md](docs/CURRENT_STATUS.md)
- Every function and its state: [docs/PROGRESS.md](docs/PROGRESS.md)
- What changed in each update: [docs/CHANGELOG.md](docs/CHANGELOG.md)

Admin shows the last two as well, under **Napredak** and **Promjene**.

## Try it online

| Portal | Address |
|---|---|
| Guests | https://klopa-ba-staging.vercel.app |
| Business | https://klopa-ba-staging-business.vercel.app |
| Admin | https://klopa-ba-staging-admin.vercel.app |

1. If the browser asks for a password first, ask the owners for the shared one. The user name can be anything.
2. **As a guest** you need no account to look around, reserve or order at a table. For pickup and delivery, sign in with an **invented** email. The code appears on the screen.
3. **For Business and Admin** you need your own account. An owner of a shop makes accounts for staff under **Nalozi**, and an Admin makes accounts for Admins. Please do not share one account: then nobody knows who did what, and notifications do not work.

**Use only invented names, emails and phone numbers.** Anybody who knows a test email can open that account, unless it has a password or uses Google.

## Suggest a change

Every page has a yellow **light bulb** in the corner. Click it, choose what you mean (a button, a section or the whole page) and write what should change.

All suggestions are in Admin under **Prijedlozi**. There the team comments, decides and marks what is done. The bell tells the Admins about new suggestions and comments.

## Start on your computer

You need Windows and [Node.js](https://nodejs.org), the LTS version (22 or newer). You do not need a database, passwords or settings.

1. Get the code: in [GitHub Desktop](https://desktop.github.com) choose **File → Clone repository** and pick `klopa-ba/klopa.ba-staging`.
2. Double-click **Start Klopa.cmd** in that folder. The first start takes a few minutes.
3. Open one of the portals:

| Portal | Address on your computer |
|---|---|
| Guests | http://localhost:3000 |
| Business | http://business.localhost:3000 |
| Admin | http://admin.localhost:3000 |

Close the black window to stop the app. On a Mac or Linux, run `npm ci` once and then `npm run dev`.

Everyone has their own database, in the folder `.local-db`. You cannot break anything online.

### Test accounts

They work only on your computer. All have the same password: `LOCAL_PASSWORD` in [scripts/seed-accounts.ts](scripts/seed-accounts.ts), where the other accounts are too.

| Try | Username | Portal |
|---|---|---|
| Owner with two shops | `roma.vlasnik` | Business |
| Manager | `roma.menadzer` | Business |
| Waiter in one shop | `roma.konobar` | Business |
| Kitchen | `roma.kuhinja` | Business |
| Driver | `sonihan.vozac` | Business |
| Klopa | `klopa.admin` | Admin |

### When something does not work

| Problem | Try this |
|---|---|
| "Node.js is missing" | Install the LTS version and start the file again |
| The page does not open | Wait until the black window says **Ready**, then reload |
| Port 3000 is in use | Klopa is probably already running in another window. Close that one |
| The test data is broken | Stop the app, then run `npm run db:reset`. This deletes what you entered on your computer |

## Change something

How to work on the code, step by step, with the most important rules and all commands: **[CONTRIBUTING.md](CONTRIBUTING.md)**.

In short: make your own branch, run `npm run check`, open a pull request. Everything that reaches `main` goes online at once.

## How it is built

| Part | What we use |
|---|---|
| Pages and server | Next.js, React and TypeScript |
| Database | PostgreSQL: Supabase online, PGlite on your computer |
| Sign-in | Better Auth |
| Online | Vercel. GitHub keeps the code and runs the checks |
| Tests | Vitest |

| Folder | Contents |
|---|---|
| `src/app` | The pages of the three portals |
| `src/core` | Rules, such as prices, times and steps of an order |
| `src/server` | Reads and changes data, checks permissions |
| `src/ui` | Shared parts of the pages, and the styles |
| `src/i18n` | All texts, and the list of changes |
| `supabase/migrations` | Changes of the database |
| `tests` | Automatic tests |
| `docs` | Documents |

There is also **`klopa.ba-prototype`**, a clickable model without a database. It showed first how everything should work and look. This project is the real version of it.

## Documents

| File | Contents |
|---|---|
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to change something: steps, rules and commands |
| [AGENTS.md](AGENTS.md) | Rules for Claude, Codex, Grok and other AI tools |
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

# Where we are

Start here when you continue this project, as a person or as an AI agent. It says what works, what does not, and what to do next. Update it at the end of every task.

**Last update: 21 December 2026.** Phases 2 (digital menu) and 3 (reservations) are built. The owners have not tried phase 3 yet.

## In short

Klopa is a platform for restaurants in Bosnia and Herzegovina: digital menu, reservations, orders from the table, pickup and delivery. There are two folders beside each other:

- `klopa.ba-prototype`: the finished model, without a database. It shows how everything should work and look.
- `klopa.ba-staging`: this project, the real one with a database. We copy functions, design and texts of the prototype, one phase at a time.

The owners are two people without experience in programming. Explain in simple words. They do the commits and pushes themselves in GitHub Desktop, so **do not commit or push** unless they ask.

## What is online

| | |
|---|---|
| Guests | https://klopa-ba-staging.vercel.app |
| Shops | https://klopa-ba-staging-business.vercel.app |
| Admin | https://klopa-ba-staging-admin.vercel.app |
| Code | https://github.com/klopa-ba/klopa.ba-staging (public, so never put a secret in it) |
| Database | Supabase, Frankfurt, free plan |

Every push to `main` runs the checks on GitHub, applies new migrations and publishes. A failed migration changes nothing and the old version stays online.

## What works

Every function of the prototype, with its state, is in [PROGRESS.md](PROGRESS.md). What was finished in each update is in [CHANGELOG.md](CHANGELOG.md).

- **Guests:** home page with search, types, food, towns and filters. Shop page with menu, daily offer, opening hours, allergens. Registration of a new shop. Reservation without an account, "My reservations". Pages in Bosnian and English, menus also in German and Turkish.
- **Shops:** menu with photos, drawings, old prices and drafts. German and Turkish translations. Types, food, cuisines and halal of the shop. Daily offer, services and QR codes, request for other services, opening hours, accounts, activity. Reservations: requests, list, live view, calendar, table editor, rules, blocked times and phone numbers.
- **Admin:** overview, notifications, shops, requests, customers and blocked numbers, one shop with services, details, notes, reminder and history, opening as the shop, lists, filters, settings, activity, changes, progress.

Table orders, pickup and delivery can already be chosen as services of a shop, but **guests cannot use them yet**. The pages say so.

## Outstanding

| What | Why it matters | When |
|---|---|---|
| Functions of phase 2 marked "partly" | Each needs something of a later phase, such as ratings, delivery or the PIN. The note in [PROGRESS.md](PROGRESS.md) says what | With that phase |
| "Translate automatically" only knows a list of about 180 names | Other names and all descriptions are written by hand. A translation service costs money and needs a key | If shops ask for it |
| Not tested on a real phone, and no QR card printed on paper | Only a browser in phone size was used | Before showing it to a shop |
| `FIRST_ADMIN_PASSWORD` and reset settings on Vercel | They are not needed after the first sign-in. Delete them, see [GOING-ONLINE.md](GOING-ONLINE.md) | Owners, now |
| The certificate of the online database is not checked | Somebody in between could pretend to be the database. See [SECURITY.md](SECURITY.md) | Before real guests |
| Photos are in the database | The free plan has 500 MB, about 500 photos | Before about 500 photos |
| Changes of categories, sold-out dishes and closed days are not in the activity | An owner cannot see who did it | With the worker PINs |
| Guests get no message about their reservation, and the shop hears no sound | The answer is only under "My reservations", so staff should call the guest about a refusal. The list of the shop asks for news every 30 seconds | Messages are phase 8. A sound could come earlier |
| Anybody can reserve with an invented phone number | We cannot check numbers without SMS. Limits, manual confirmation and the block list help | If it becomes a problem |
| Several people using one tablet have no PIN (B-LOYALTY-7) | We do not know who did what | The next small task, before phase 4 |
| No automatic click tests | Pages are tried by hand in a browser | When pages change often |
| The name and domain `klopa.ba` are not ours | The name is only in `src/config/brand.ts` | Before real shops |
| Real shops, real data and charging | Needs a paid Vercel plan, a developer's review and legal advice | After staging |

## Next steps

1. The owners try the new pages online, on a real phone too, and say what is different from the prototype.
2. **Worker PINs** (B-LOYALTY-7) for a shared tablet, so the activity shows the person.
3. **Phase 4, table orders.** First the owners decide whether Klopa keeps the table bill ([DECISIONS.md](DECISIONS.md)). Tables already exist in `shop_tables`, each with a `code` for its QR code.

## How to work

1. Read [AGENTS.md](../AGENTS.md), then [ARCHITECTURE.md](ARCHITECTURE.md) and [DECISIONS.md](DECISIONS.md).
2. Look at the same page in the prototype. Copy its functions, look and texts (`js/data/texts.js` there). A difference needs a reason in the note of `src/config/progress.ts`.
3. The database changes only with a **new** file in `supabase/migrations`. Never edit one that is on `main`. The old version of the app must still work with it for a minute. Then run `npm run db:generate`.
4. Every new table gets row-level security, grants, and tests with a visitor, a waiter, an owner of another shop and Admin.
5. Run `npm run check`. Look at the page on a computer and in phone width, in both languages.
6. Update `src/config/progress.ts` and `src/i18n/changes.ts`, run `npm run progress`, and update this file.

## Trying it out

`Start Klopa.cmd` starts the app and applies new migrations. Addresses, accounts and the password for our computers are in [README.md](../README.md) and `scripts/seed-accounts.ts`. `npm run db:reset` makes the test data new, only while the app is stopped.

## Traps

- Everything that takes or moves a table goes through `oneAtATime` in `src/server/bookings.ts`. Without it two guests can win. `tests/two-guests.test.ts` checks this on GitHub with a real PostgreSQL. At home it is skipped.
- The floor plan (`src/ui/prototype/floor.js`) is copied from the prototype by `npm run look`. It talks with messages, and `src/ui/FloorPlan.tsx` answers.
- Replacing many files while the app runs can give a 404 or 500 once. Restart the app.
- "Turbopack panic" at the start (exit code 127): start it again.
- Right after the first start, the terminal may show one "unstable value `Date.now()`" for a private page when the browser has an old sign-in. The page still works.
- A folder of the web address is changed by `src/proxy.ts`, so `usePathname()` is not reliable. Use the layout segments, as in `src/ui/Workspace.tsx`.
- German and Turkish are only languages of menus. The page around them is in English, and the translation takes the place of the English text (`src/core/languages.ts`). There are two cookies: `lang` and `menu_lang`.
- Dates are formatted on the server, or with `src/i18n/when.ts`. The browser does not know the Bosnian names of months.
- `src/ui/prototype`, `src/db/types.ts`, `docs/SCHEMA.md`, `docs/PROGRESS.md` and `docs/CHANGELOG.md` are written by scripts. Do not change them by hand.
- Server actions return `{ go }`, `{ done }` or `{ error }`. They never call `redirect()`.
- The page "not found" is in Bosnian and English together, because it cannot know the language.

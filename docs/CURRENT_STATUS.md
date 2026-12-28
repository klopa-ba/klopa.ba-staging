# Where we are

Start here when you continue this project, as a person or as an AI agent. It says what works, what does not, and what to do next. Update it at the end of every task.

**Last update: 28 December 2026.** Phases 2 (digital menu), 3 (reservations), 4 (table orders), 5 (pickup), 6 (delivery) and 7 (Klopa billing) are built. Phase 8 (growth) is built too: reviews and complaints, promo codes, loyalty, reports, messages to customers, and marketing. With it all planned phases are built. We have not heard yet how the owners found phases 3 to 7.

**Change suggestions:** since 24 December 2026 a light bulb on every page collects what the owners want to change. The list is in Admin under "Prijedlozi" (Change Suggestions). When they paste a plan from there, the line "Za programiranje" names the element in the code. A suggestion marked as done keeps its version and shows on the page "Promjene". Admins talk about a suggestion in its comments: unread ones are marked for each Admin (`suggestion_seen`), and the bell tells about new suggestions, comments and statuses of others (`readNews` in `src/server/overview.ts`). An open Admin page asks `/api/v1/news` once a minute.

**Customer shop page:** the delivery/pickup choice is in the cart; the shop page shows its published delivery zones directly on the map instead of behind a button. This follows change suggestions #1 and #3.

**Live orders on a phone** (up to 760 px): the statuses are one below the other, each with a row of small cards that slides sideways (`Tile` in `src/ui/PhoneOrders.tsx`). A tap opens the whole order (`OrderSheet`), and only there it is accepted, declined or moved on. The newest card is on the left. A call of a table keeps its button on the card and is finished with that one tap, on every screen; the guest still reads "Konobar dolazi" for 5 minutes. "Completed" shows the last 10 pickups and deliveries, the last 10 of the tables and everything unpaid (`forPhone`). "Nedavne narudžbe" (`/recent`) shows today and yesterday. On a wider screen the columns with full cards stay as they were. This is newer than the prototype.

**Changes from the meeting:** done one step at a time. The owners removed the file with their plan, so do not look for it. Finished: A3, A8, B6, A2 (requests keep their history), A7 (one page for all requests), A1 (contacts with a shop), A4 (shops by company), B1 (numbers of several shops on "Moji objekti"), A6 (report of all shops), B5 (use of promo codes), B3 (complaints of customers in the shop), A9 (their overview for Admin), A10 (reports to Klopa), B2 (no "Decline" after accepting, exact outcomes), B4 (each delivery zone on or off) and A5 (one invoice for all shops of a company, switched on by Admin for each company). All steps are built.

**The redesign:** since 23 December 2026 a fresher look lies on top of the look of the prototype. All five parts are done: shared parts, home page and overview of a shop, then ordering and QR, then reservations and the floor plan, then the other pages of a shop, then Admin. See [DESIGN.md](DESIGN.md).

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

- **Guests:** home page with banners, sliding rows of paid places, search, types, food, towns and filters. Filters and sorting by delivery price, time and distance. Shop page with delivery zones, menu, daily offer, opening hours, allergens. Registration of a new shop. Reservation without an account, "My reservations". At a table: scan the code, choose size and extras, send the order, call the waiter, ask for the bill. With a profile (email and code, or Google when it is switched on): order for delivery or pickup now or at a chosen time, saved addresses on a street map, follow and cancel the order, order again, favourites, notifications, profile. A review or a complaint for an order, promo codes in the cart and on the page of a shop, ratings in the search, and the page "How was it?" with the Google link and a private message to the owner. Loyalty cards with stamps, a card to show the waiter, and the reward in the cart. Pages in Bosnian and English, menus also in German and Turkish.
- **Shops:** asking for places on the home page with their results, menu with photos, drawings, old prices and drafts. German and Turkish translations. Types, food, cuisines and halal of the shop. Daily offer, services and QR codes, request for other services, opening hours, accounts, activity. Reservations: requests, list, live view, calendar, table editor, rules, blocked times and phone numbers. Table orders: live board with sounds, waiter and kitchen screens, new order by staff, all orders, tables with QR codes, options and extras, notifications. Pickup: on the same board with a filter, money received, did not come, corrections, completion by time, and the cash page with closing the day. Delivery: zones and prices on a map, address and route on the board, driver screen, failed delivery, delivery by phone. The owner also has "Plan and invoices": what the shop pays, requests to Klopa, and invoices to print. Reviews with one reply, and the Google page with a QR card. Promo codes, the message on the page of the shop, and codes in a new order by staff. Loyalty: rules and reward, cards in the app and on paper, stamps by hand, corrections, a log with warnings, and the workers.
- **Admin:** marketing (results, requests, positions, campaigns, newsletter, protection, prices), overview, notifications, all accounts with new passwords and more Admins, shops, requests, customers and blocked numbers, orders of all shops, one shop with services, details, notes, reminder and history, opening as the shop, lists, filters, settings, activity, changes, progress. Billing: price list, subscription and agreed prices of each shop, free months, functions on or off, invoices of each month with drafts, sending, payment, printing and a file for Excel, VAT and the details of Klopa. Complaints of customers with an answer.

Delivery works as soon as the shop has the service **and** at least one zone under "Zone dostave" is drawn, published and switched on. Distance and driving time are estimates from a straight line, not from real roads.

**The sign-in code of customers is shown on the screen**, for every address (`src/config/sign-in.ts`). So anybody who knows a test email address can open that test account. Use only invented data. An account that has used Google or has a password is protected: it does not open with the code. Emails are receipts and answers (`src/server/guest-mail.ts`) and codes for a forgotten password (`src/server/password.ts`).

Klopa only sends a table order to the staff. Guests pay at the cash register of the shop, and nothing here is a fiscal receipt.

## Outstanding

| What | Why it matters | When |
|---|---|---|
| **Invoices are only a test and no email is sent** | "Send" gives the number, freezes the invoice and shows it in the shop's portal. An accountant has to say what a real invoice needs here, such as the fiscal rules, VAT and numbering, and who the buyer is on a shared invoice of several shops | Before the first real invoice |
| Everybody who opens staging can send a change suggestion under any name | The owners chose this for the test. There is a limit for each address, and only Admin reads them | Switch the light bulb off in Admin before real guests |
| Shops cannot follow their own reports | The owners want a simple version for shops later: report a problem, see only the own reports and their status, without our comments | When the owners ask for it |
| Payments are marked by hand | Klopa does not see its bank account | If there are many shops |
| No test shop has "Akcije i kodovi", "Vjernost" or "Izvještaji" in its subscription | The invented codes and loyalty cards and the reports appear only after Admin adds the service, or approves the request of the owner | Owners, when they try it |
| A dish on sale counts online and at the table | The prototype lets the shop choose one of them for each dish (B-PROMO-1) | If shops ask for it |
| A loyalty card on paper goes to whoever opens a profile with that phone number | We cannot check numbers without SMS. The owner sees every change in the log and can block a card | With SMS, or if it becomes a problem |
| The row "Deals" on the home page is empty in the test data | No test shop has a reduced dish or a public promo code. It appears when a shop with one gets this place | Owners, when they try it |
| Results of paid places count visits, not people | A visitor who closes the browser and comes back is counted again. We keep nothing that could recognise a person | If shops ask for exact numbers |
| Marketing in Admin reads all campaigns, counts and orders at once | Fine for some hundred campaigns | When the page opens slowly |
| A bought message cannot be returned by the shop | Admin changes the number by hand and adds a line with a minus to the draft of the invoice | If shops ask for it |
| Messages of shops arrive only inside the app | Whoever does not open Klopa does not see them. Email and push messages need a service | With emails |
| Reports read all orders of two periods each time | Fast enough for a few thousand orders. A big shop would need daily sums | When a report opens slowly |
| Functions of phase 2 marked "partly" | Each needs something of a later phase, such as ratings, codes or the PIN. The note in [PROGRESS.md](PROGRESS.md) says what | With that phase |
| "Translate automatically" only knows a list of about 180 names | Other names and all descriptions are written by hand. A translation service costs money and needs a key | If shops ask for it |
| Not tested on a real phone, and no QR card printed on paper | Only a browser in phone size was used | Before showing it to a shop |
| `FIRST_ADMIN_PASSWORD` and reset settings on Vercel | They are not needed after the first sign-in. Delete them, see [GOING-ONLINE.md](GOING-ONLINE.md) | Owners, now |
| The certificate of the online database is not checked | Somebody in between could pretend to be the database. See [SECURITY.md](SECURITY.md) | Before real guests |
| Photos are in the database | The free plan has 500 MB, about 500 photos | Before about 500 photos |
| Changes of categories, sold-out dishes and closed days are not in the activity | An owner cannot see who did it | With the worker PINs |
| **Customers see their sign-in code on the screen** | It proves nothing about the email. Set `CODE_ON_SCREEN` to false only after `src/server/mail.ts` can send to everybody | Before real customers. Needs our own domain |
| Sign-in with Google was not tried with a real Google account (C-ACCOUNT-1) | It is built and tested with an imitated Google. The button is hidden until `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are in Vercel, see [GOING-ONLINE.md](GOING-ONLINE.md) | Owners, after the next upload |
| With Google, real names and emails of testers are in the database | Everything else in staging is invented. Only the owners and invited testers should use it | Before real customers: privacy text and legal advice |
| Zlatna Kasika has no opening hours and no allergens, so guests see it as closed | They were not in the list of the owners. The owner enters them in the settings and the menu | When the owners have them |
| The newsletter reaches only the shared test inbox | Before real customers it needs three things: our own domain, a confirmed email for everybody who agrees (a code on the screen proves nothing), and a privacy text with the name and address of the company, checked by a lawyer | Before real customers |
| A forgotten password works only for accounts whose email belongs to the shared test inbox | Everybody else needs a new password from the owner or Admin. A customer with an invented email and a password has no way back | Needs our own domain |
| Customers cannot delete their account or change their email themselves | The law asks for a way to do it | Before real customers |
| Guests get the answer to an order or reservation by email only in the shared test inbox. No SMS, no reminder before a reservation, and no email when the shop moves one | Others see the answer only in the app, so staff should call the guest about a refusal | Needs our own domain |
| Sound works only while a page of the shop is open, and after one tap on it | Browsers do not allow more. A sleeping tablet hears nothing. The order board asks for news every 8 seconds, other pages every 30 | An app or push messages, if shops need it |
| Nobody tried many shops with open boards on the free plan | Each open board asks about 450 times an hour. Enough for 5 shops, but watch the limits of Vercel | Before more shops |
| Anybody can reserve with an invented phone number | We cannot check numbers without SMS. Limits, manual confirmation and the block list help | If it becomes a problem |
| Several people using one tablet have no PIN (B-LOYALTY-7) | We do not know who did what | When a shop asks for it. The owners said it can wait |
| The street map comes from the free servers of OpenStreetMap | Fine for a test. They may slow down or refuse a busy site. See [INTEGRATIONS.md](INTEGRATIONS.md) | Before real shops |
| No automatic click tests | Pages are tried by hand in a browser | When pages change often |
| The name and domain `klopa.ba` are not ours | The name is only in `src/config/brand.ts` | Before real shops |
| Real shops, real data and charging | Needs a paid Vercel plan, a developer's review and legal advice | After staging |

## Next steps

1. The owners try the new pages online, on a real phone too, and say what is different from the prototype.
2. What is marked "partly" in [PROGRESS.md](PROGRESS.md), and what the owners find.
3. Later: worker PINs (B-LOYALTY-7) for a shared tablet, so the activity shows the person.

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

- `service_requests` keeps all requests. Whoever wants the open one filters by `status = 'pending'`. Asking, publishing and refusing go through `oneRequestAtATime` in `src/server/admin-shops.ts`.
- The page **Zahtjevi** (`/applications`) only reads: `readRequests` in `src/server/requests.ts` joins four tables, the filters are in `src/core/requests.ts`. Every kind keeps its own action and page for the answer. It reads the newest 1000 of each kind.
- Contacts of a shop with Klopa are rows of `shop_notes` with another `kind` than `note`. They go through `src/server/contacts.ts`: every change adds a row to `shop_note_steps`. The rules of the steps are in `src/core/contacts.ts`.
- The dashboard on "Moji objekti" (`src/server/together.ts`, sums in `src/core/together.ts`) must count like `readToday` in `orders.ts` and `readReport` in `reports.ts`. A test compares them. Its combined report reads the orders with `readRows` from `reports.ts`, the same as the report of one shop. The web address only chooses among shops the person owns or manages.
- An accepted order can never be `rejected`. It ends through `failOrder` in `src/server/orders.ts`: `unfulfilled` when the shop could not do it, `noshow` when the customer did not take or pay it. `outcomeOf` in `src/core/pickup.ts` gives the words that people see. `issue` is the note of the staff: never send it to the customer.
- Ask `openZones` and `zoneAt` in `src/core/delivery.ts` where a shop delivers, never `area.zones` alone: a zone may have a price and still be off or not drawn.
- The network report in Admin (`/reports`, `src/server/network.ts`, sums in `src/core/network.ts`) must count like `readReport`. Change both together.
- `readCodeUses` in `src/server/codes.ts` shortens names and phone numbers on the server. Never send the whole ones to that page.
- Companies in Admin (`/companies`, `src/server/companies.ts`) are rows of `businesses`. `shop_crm.company` is only what was typed for the invoice of one shop and proves nothing.
- Names of people in a history come from `peopleOf` in `src/server/request-history.ts`, which hides the names of Admins from shops. Every refusal uses the window `src/ui/Refuse.tsx`.
- Buttons that filter the same list as a `SearchForm` belong in its `views`. A `Segment` beside the form writes its own address, and on a slow connection the later address undoes the other choice.
- Phone numbers are searched with `hasNumber` and compared with `phoneKey`, so +387 61 and 061 are the same.
- The light bulb (`src/ui/Suggest.tsx`) moves into the open window, because everything outside of a `dialog` cannot be pressed. While somebody chooses, a clear shield catches every press. `src/ui/grab.ts` describes the element and never reads what was typed into a field.
- Everything that gives or changes a place on the home page goes through `lock` in `src/server/marketing.ts`, and the rules about positions are in `src/core/marketing.ts`. The browser and the server use the same ones. A shop never learns the names of others.
- Texts of a shop go through `checkTexts` in `src/server/guard.ts` **before** the step that saves them, because a refused step is undone and the attempt would be lost.
- Whatever can bring a new offer (dish, draft, zones) is wrapped in `withAlert` (`src/server/alerts.ts`), which tells the favourites.
- What a shop pays is counted only in `src/core/billing.ts`, for the pages and for the server. A subscription line is never overwritten with a new package: it gets an end and a new line begins. `to_day` is the first day that is **not** paid.
- Everything that changes a subscription goes through `lockPlan` in `src/server/billing.ts`, and everything with invoices through `lock` in `src/server/invoices.ts`. So no number is used twice.
- An invoice has either `branch_id` or `business_id` (shared). Ask `invoice_shops` which shops are on it, never `invoices.branch_id` alone, and `shareOf` in `src/core/billing.ts` what one shop costs on it.
- A sent invoice is protected by a trigger in PostgreSQL. To correct one, make a line with a minus on the next draft.
- `private.has_function(shop, 'daily' | 'languages' | 'cash')` decides whether a function works. Policies use it, so a guest does not get the daily offer when it is off.
- The services of a shop and its price change together, in `publishServices`. A package that lacks a service in use is refused.
- Everything that takes or moves a table goes through `oneAtATime` in `src/server/bookings.ts`. Without it two guests can win. `tests/two-guests.test.ts` checks this on GitHub with a real PostgreSQL. At home it is skipped.
- Everything that adds or changes an order goes through `oneOrderAtATime` in `src/server/orders.ts`, and first calls `closeByTime`. No program runs in the background: what the clock should close is closed before every reading.
- Customers have no rights in the database. `src/server/customer.ts`, `customer-orders.ts` and `customer-news.ts` work for them, and every query must filter by the id of the signed-in customer.
- Google returns to one fixed address made from `WEB_URL` (`src/config/google.ts`). On another port or a preview address of Vercel the sign-in starts, but cannot finish.
- `Me` from `getCustomer` can be half finished (`ready: false`): signed in, but without name and phone. Use `getReadyCustomer` in actions.
- A pickup order that is not paid stays on the board, also from days before. The cash of a day counts the moment of payment, not of the order.
- `orders.total` contains the delivery fee. The page sends the food (`total`) and the fee (`fee`) apart, and the server counts both again.
- `delivers()` in `src/server/delivery.ts` decides whether a shop delivers. The service alone is not enough.
- An account with the role driver opens only the driver screen. PostgreSQL shows it only deliveries that are ready, on the way or just finished.
- The map library works only in the browser. Always use `src/ui/StreetMap.tsx`, never `LeafletMap.tsx` directly.
- A page that is made on the server cannot call a function from a file with `"use client"`, only show its components. The checks do not find this, only opening the page does. Plain texts of orders are therefore in `src/ui/order-text.ts`.
- The floor plan (`src/ui/prototype/floor.js`) is copied from the prototype by `npm run look`. It talks with messages, and `src/ui/FloorPlan.tsx` answers.
- Replacing many files while the app runs can give a 404 or 500 once. Restart the app.
- "Turbopack panic" at the start (exit code 127): start it again.
- Right after the first start, the terminal may show one "unstable value `Date.now()`" for a private page when the browser has an old sign-in. The page still works.
- A folder of the web address is changed by `src/proxy.ts`, so `usePathname()` is not reliable. Use the layout segments, as in `src/ui/Workspace.tsx`.
- German and Turkish are only languages of menus. The page around them is in English, and the translation takes the place of the English text (`src/core/languages.ts`). There are two cookies: `lang` and `menu_lang`.
- Dates are formatted on the server, or with `src/i18n/when.ts`. The browser does not know the Bosnian names of months.
- `src/ui/prototype`, `src/db/types.ts`, `docs/SCHEMA.md`, `docs/PROGRESS.md`, `docs/CHANGELOG.md` and "What is new" in `README.md` are written by scripts. Do not change them by hand.
- Complaints (`complaints`, the shop answers) and reports to Klopa (`klopa_cases`, Admin answers) are two tables on purpose. A report that a shop wants orders outside Klopa is only in `klopa_cases`. Never show rows with `source = 'customer'` to a shop.
- Server actions return `{ go }`, `{ done }` or `{ error }`. They never call `redirect()`.
- The page "not found" is in Bosnian and English together, because it cannot know the language.

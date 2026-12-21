# Roadmap

One phase at a time. A phase is finished when each of its functions in [docs/functions](functions/README.md) is built, or the owners decided to leave it out.

| Phase | Work | Finished when | State |
|---|---|---|---|
| 0. Preparation | Project, documents, test shops | Both owners can start the app and see the test shops | Works on the first computer. The second is still to do |
| 1. Foundation | Sign-in, shop accounts and roles | Staff of shop A cannot open anything from shop B, proven by tests | Works |
| 2. Digital menu | Admin creates a shop, the shop publishes its menu, QR code | A guest reads the menu on their own phone. Staging goes online | First part works and is online |
| 3. Reservations | Name and phone, rules, calendar, block list, floor plan | Two guests cannot take the same table | – |
| 4. Table orders | Orders from the table, live board, calls | A phone and a tablet complete a table order | – |
| 5. Pickup | Customer accounts, cart, times, cash | A double tap creates only one order | – |
| 6. Delivery | Zones, addresses, driver screen | Right price inside a zone, refusal outside | – |
| 7. Klopa billing | Packages, free months, invoices | An invoice matches a manual calculation | – |
| 8. Growth | Loyalty, codes, reviews, messages, marketing, reports | One at a time, by demand from shops | – |

Real shops are a separate step after staging, with their own database, a paid Vercel plan, a domain, a developer's review and legal advice.

## Built so far

| Function | State |
|---|---|
| S-APP-1 Bosnian and English | Done |
| S-APP-2 Windows | Not needed yet. Forms are on the page |
| S-APP-3 Change log | Started: in the Admin portal, without the filter. New updates go into `src/i18n/changes.ts` |
| B-HOME-2 Choose the shop | Done: the account decides |
| B-HOME-3 Menu on a phone | Not needed yet. The few links fit on a phone |
| New: sign-in, accounts made by the owner, activity | Done |
| C-HOME-1 Home page | Started: search and shops town by town, without banners and paid rows |
| C-HOME-2, 6 Search shops and dishes, clear filters | Done |
| C-HOME-3 Choose a town | Started: from a list and remembered, without the visitor's address |
| C-HOME-4 Business types | Started: a list without pictures. Only types that lead to a shop |
| C-HOME-5 Filters | Started: open now, service, type, vegetarian, vegan, gluten-free on the same dish. The others need data that comes later |
| C-HOME-11 Shop outside the marketplace | Done |
| C-SHOP-1 Shop page | Started: with cover photo, without rating, notice, zones and reviews |
| C-SHOP-3, 4, 7 Menu only, search, recommended dishes | Done |
| C-SHOP-5 Jump to a category | Started: the bar does not mark the category on the screen |
| C-SHOP-10 Closed or paused | Started: hours and closed days, without pausing |
| C-DISH-1 Dish | Started: photo in a window, without old price |
| C-PARTNER-1 Registration form | Done: goes to Admin as a request. Accepting it fills in the form for a new shop |
| B-SERVICES-4 Links and QR codes | Started: one for the shop |
| B-MENU-1 Menu page | Done |
| B-MENU-2 Draft | Done, with bringing back the previous menu. Photos and "sold out" are not part of a draft |
| B-MENU-3, 5, 7, 10 Categories, sold out, allergens and labels, delete a dish | Done. All 14 allergens instead of 10 |
| B-MENU-4 Dish | Started: without food type |
| B-MENU-6 Old price | Done. Counts the lowest regular price of the last 30 days. Online or in the shop comes with ordering |
| B-DAILY-1, C-SHOP-8 Daily offer | Done, with its own link and QR code |
| B-SETTINGS-1 Shop details | Started: without preparation time |
| B-SETTINGS-3, 4 Opening hours, holidays | Done |
| A-SHOPS-1 List of shops | Started: search and status |
| A-SHOPS-2, 3 Add a shop, change its status | Done |
| A-SHOPS-4 One shop | Started: status, services, owners, missing menu or hours |
| A-SETUP-1 Publish services | Started: services and listing, without price and agreement |

### Left in phase 2

1. Food type of a dish. German and Turkish.
2. Home page: sorting. Sharing the shop.
3. Requests for more services from a shop that is already here.
4. Admin: overview, notifications, company data, notes, reminders, lists, settings, opening as the shop.

## Open decisions

| Question | Needed before |
|---|---|
| Does Klopa keep the table bill, or only send the order to the waiter? | Phase 4 |

## Decisions

All from 21 December 2026.

- Size of staging: 5 shops, 10 staff, 20 customers. The customers are added in phase 5, with customer accounts.
- Sign-in with the library Better Auth, in our own database, so we are not tied to Supabase.
- Worker PINs (B-LOYALTY-7) come in phase 3.
- Shop accounts have a username and no email. The owner sets a new password.
- Reservations without an account, with name and phone number.
- A phone number is blocked per shop. Shops can report it, and Admin decides on a block for all shops.
- A shop can use one shared account or several. One owner can have several shops, with one overview.
- Vercel's free plan for staging, on the personal account of one owner. The GitHub project stays public. Invented data only.
- A new shop applies without an account. Admin calls the owner, creates the shop and tells the owner the sign-in details, because we send no email.
- Photos are kept in the database, made small on the phone. One for each dish and one cover for each shop. They move to file storage before we have many shops.
- We do not own `klopa.ba`. The name may change.

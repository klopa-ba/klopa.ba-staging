# Roadmap

One phase at a time. A phase is finished when each of its functions in [docs/functions](functions/README.md) is built, or the owners decided to leave it out.

| Phase | Work | Finished when | State |
|---|---|---|---|
| 0. Preparation | Project, documents, test shops | Both owners can start the app and see the test shops | Works on the first computer. The second is still to do |
| 1. Foundation | Sign-in, shop accounts and roles | Staff of shop A cannot open anything from shop B, proven by tests | Next |
| 2. Digital menu | Admin creates a shop, the shop publishes its menu, QR code | A guest reads the menu on their own phone. Staging goes online | – |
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
| C-HOME-1 Home page | Started: list of shops only |
| C-HOME-11 Shop outside the marketplace | Started: hidden from the list. The shop page comes in phase 2 |

## Open decisions

| Question | Needed before |
|---|---|
| Whose personal GitHub account owns this project and publishes to Vercel? | Going online |
| Does Klopa keep the table bill, or only send the order to the waiter? | Phase 4 |

## Decisions

All from 21 December 2026.

- Size of staging: 5 shops, 10 staff, 20 customers.
- Reservations without an account, with name and phone number.
- A phone number is blocked per shop. Shops can report it, and Admin decides on a block for all shops.
- A shop can use one shared account or several. One owner can have several shops, with one overview.
- Vercel's free plan for staging, invented data only.
- We do not own `klopa.ba`. The name may change.

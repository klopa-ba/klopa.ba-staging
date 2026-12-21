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

## Progress

Every function, with what is missing, is in [PROGRESS.md](PROGRESS.md) and in the Admin portal under "Napredak". Change it only in `src/config/progress.ts`, then run `npm run progress`.

### Left in phase 2

1. German and Turkish.
2. Home page: sorting.
3. Business: requests for more services, changing the type of the shop.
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
- Staging copies the functions and the look of the prototype. A page that differs must have a reason in the list of progress.
- We do not own `klopa.ba`. The name may change.

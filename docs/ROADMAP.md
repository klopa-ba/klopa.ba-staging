# Roadmap

One phase at a time. A phase is finished when each of its functions in [docs/functions](functions/README.md) is built, or the owners decided to leave it out.

| Phase | Work | Finished when | State |
|---|---|---|---|
| 0. Preparation | Project, documents, test shops | Both owners can start the app and see the test shops | Works on the first computer. The second is still to do |
| 1. Foundation | Sign-in, shop accounts and roles | Staff of shop A cannot open anything from shop B, proven by tests | Works |
| 2. Digital menu | Admin creates a shop, the shop publishes its menu, QR code | A guest reads the menu on their own phone. Staging goes online | Built. A test on a real phone is still to do |
| 3. Reservations | Name and phone, rules, calendar, block list, floor plan | Two guests cannot take the same table | Built. The owners still have to try it |
| 4. Table orders | Orders from the table, live board, calls | A phone and a tablet complete a table order | Built. The owners still have to try it |
| 5. Pickup | Customer accounts, cart, times, cash | A double tap creates only one order | Built. The owners still have to try it |
| 6. Delivery | Zones, addresses, driver screen | Right price inside a zone, refusal outside | Built. The owners still have to try it |
| 7. Klopa billing | Packages, free months, invoices | An invoice matches a manual calculation | Built, `tests/billing.test.ts` proves it. The owners still have to try it |
| 8. Growth | Loyalty, codes, reviews, messages, marketing, reports | One at a time, by demand from shops | Reviews, complaints, promo codes, loyalty, reports and messages are built, `tests/reviews.test.ts`, `tests/codes.test.ts`, `tests/loyalty.test.ts`, `tests/reports.test.ts` and `tests/messages.test.ts` prove it. Next: marketing |

Real shops are a separate step after staging, with their own database, a paid Vercel plan, a domain, a developer's review and legal advice.

## Progress

Every function, with what is missing, is in [PROGRESS.md](PROGRESS.md) and in the Admin portal under "Napredak". Change it only in `src/config/progress.ts`, then run `npm run progress`.

### Left in phase 7

Real emails with the invoice, and the advice of an accountant before the first real one. The functions of phase 8 that are part of the package "Sve".

### Left in phase 6

A test on a real phone in a car. Before real shops: a map provider that allows busy sites, see [INTEGRATIONS.md](INTEGRATIONS.md).

### Left in phase 5

Real emails with the code (needs our own domain and an email service), and trying the sign-in with a real Google account. What is marked "partly" waits for messages.

### Left in phase 4

A test with a real phone and a printed QR code of a table.

### Left in phase 3

Worker PINs for a shared tablet (B-LOYALTY-7) can wait, as the owners decided. Messages to guests come with phase 8.

### Left in phase 2

Everything that can be built now is built. What is still open:

1. A test on a real phone, and one real printed QR card. Only the owners can do this.
2. Functions marked "partly" in [PROGRESS.md](PROGRESS.md) wait for a later phase, for example sorting by rating.

Decisions, also the open ones, are in [DECISIONS.md](DECISIONS.md).

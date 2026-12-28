# What is tested

`npm run check` runs everything below. GitHub runs the same, and the build, for every push (`.github/workflows`).

Each test file has one database open at a time. `tests/setup.ts` closes the one before, because open databases once took 18 GB and GitHub stopped the tests. If a check on GitHub ends as "cancelled" after less than a minute, look at the memory first.

| Test | Proves |
|---|---|
| `tests/access.test.ts` | The right portal opens for each address. The test password works. Every text has two languages |
| `tests/password.test.ts` | Forgotten password of owners, staff and customers: only with a confirmed email, codes work once, nobody finds out which usernames exist, and Admin and Google accounts stay closed |
| `tests/zlatna-kasika.test.ts` | The menu of Zlatna Kasika: number of dishes, sizes and their prices, flavours, sauces. Links to Instagram and Facebook cannot lead elsewhere |
| `tests/newsletter.test.ts` | The newsletter: only for who agreed, once, not over the limit of a day, continues after a failure, and stops with the link. Only Admin sends it |
| `tests/permissions.test.ts` | Real PostgreSQL refuses what visitors may not see or change |
| `tests/shop-isolation.test.ts` | **Shop A cannot reach shop B.** Who sees which shops and accounts, and who may give roles |
| `tests/accounts.test.ts` | Sign-in, too many tries, the second check of Admin, accounts made by the owner, signing out all devices, all accounts and other Admins for Admin |
| `tests/menu-permissions.test.ts` | Who may change a menu, photos, hours, status and services. Guests see only the menu of active shops |
| `tests/menu-draft.test.ts` | Old price and the 30 days, draft, publishing, previous menu, daily offer |
| `tests/order-rules.test.ts` | Price of a dish with size and extras, steps, colours of waiting, wrong input |
| `tests/orders.test.ts` | Guests at a table (visit, double tap, pause, closed, changed price), all steps of the staff, the clock, tables and codes, who may do what |
| `tests/google.test.ts` | Sign-in with an imitated Google: new and old account, staff refused, code closed afterwards, cancelled, foreign and used links, settings |
| `tests/pickup.test.ts` | Sign-in with a code (wrong, old, used, staff refused), sending a pickup order and everything that is refused, following, cancelling and ordering again, only own orders, did not come, corrections, payments and closing the day, who sees customers |
| `tests/delivery.test.ts` | Zones (inside, border, overlap, too far, two windows at once), prices, addresses of only the own account, ordering with fee and minimum and everything that is refused, all steps of the driver and what a driver cannot reach, failed delivery, delivery by phone, cash, the new filters |
| `tests/billing-rules.test.ts` | Months, days, free periods, VAT, changes of a package, agreed prices, suspended shops and the file for Excel. All amounts are calculated by hand |
| `tests/billing.test.ts` | The invoices of a month for all test shops against a manual calculation, numbers without gaps, one invoice for a company with several shops, a sent invoice cannot change, paid and late, requests of the owner, functions on and off, and who may see and change what |
| `tests/reviews.test.ts` | One review for each completed order, replies, rating in search, the Google link and its reminder, private messages, and who may see and change what |
| `tests/codes.test.ts` | The discount and every reason why a code does not work, for pickup, delivery, tables and staff. Once per customer, a limit with two orders at once, hidden codes, the message, who may see and change what, and the report of uses with shortened names and phones |
| `tests/loyalty.test.ts` | Stamps from orders and by hand, one a day, the bill number and the code of the guest, the reward in the cart and in the venue, what comes back after a cancelled order, printed cards, corrections, undo, warnings, and who may see and change what |
| `tests/reports.test.ts` | Periods and the comparison, midnight in Sarajevo, sales by service, discounts, speed, late deliveries, returning guests, dishes, the Excel file, openings of the menu, who may read reports, and the invented orders of two months |
| `tests/bell.test.ts` | The small window under the bell on all three sides: the newest 8, when the bell becomes quiet, and that nobody sees the news of another shop or customer |
| `tests/suggestions.test.ts` | The light bulb and the list in Admin: who wrote it, limits, history, versions, unread comments of each Admin, the order, the bell, and that a shop sees nothing |
| `tests/messages.test.ts` | Prices by number, buying once, the line on the invoice, who gets a message, turning a shop off, what a message brought in, hiding, gifts, the bells, and that a shop never learns who got it |
| `tests/marketing-rules.test.ts` | Without a database: positions, dates, pauses, moving, prices, offers and refused texts |
| `tests/marketing.test.ts` | Asking and approving, positions of two shops, banners and who sees their photo, pausing, moving and stopping, prices, counting views, the invoice, refused texts, news for favourites, and who may see what |
| `tests/photo.test.ts` | Only small, real JPEG pictures without camera data are accepted |
| `tests/find.test.ts` | Home search: each filter, filters together, the remembered town |
| `tests/progress.test.ts` | The list of progress has every function of the prototype and says what is missing |
| `tests/applications.test.ts` | A new shop applies: wrong input, double tap, spam, only Admin sees and decides, one shop from one request |
| `tests/requests.test.ts` | The Admin page with all requests: every kind, the order, the answers with person and reason, filters and search, only Admin sees it, what a paid place was asked and approved for, and older records |
| `tests/network.test.ts` | The report of all shops: sales apart from unsuccessful orders, rows and dishes that give the total, the same numbers as the report of each shop, 100 shops, and only Admin reads it |
| `tests/together.test.ts` | Several shops together: sums, chosen shops, shops of somebody else in the web address, the same numbers as the pages of each shop, roles, and companies in Admin with the same name or the same owner |
| `tests/cases.test.ts` | Complaints to a shop and reports to Klopa: who sends, reads and answers, the confidential kind stays with Klopa, notes stay inside, news, the overview for Admin without customers, and older complaints survive the migration |
| `tests/contacts.test.ts` | Contacts of a shop with Klopa: people and roles, taking over, solving, opening again, wrong entries, search, only Admin sees them, and older calls survive the migration |
| `tests/request-history.test.ts` | Requests for services and the subscription: who asked, what was there before, who answered, why, what was published, replaced requests, the bell of the shop, who may see it, and that old records survive the migration |
| `tests/menu-rules.test.ts` | Prices, labels against allergens, open and closed, also after midnight |
| `tests/online.test.ts` | The online database, on an imitation of Supabase: first Admin, a second run changes nothing, wrong settings are explained |
| Lint and types | Common mistakes in the code |

Not tested automatically yet: clicking through pages. So after a change, try the changed page by hand.

## Check by hand

- All three addresses open, and `localhost:3000/admin` shows "This page does not exist".
- `roma.konobar` sees one shop, and `/shop/soni-han` shows "This page does not exist".
- `klopa.admin` adds a shop with a new owner and approves it. The owner adds a dish and hours. The guest page shows them.
- `roma.konobar` can mark a dish sold out, and has no buttons for adding or changing.
- Send the form at `/register`. Admin sees it under **Zahtjevi**, accepts it, and the new owner signs in.
- The owner starts a draft and changes a dish. The guest sees the old menu until it is published.
- The owner adds a daily dish for today. The guest sees it at the top of the menu and on the page of the daily offer.
- The owner adds a photo to a dish and a cover. The guest sees both, and a tap opens the large photo.
- The owner adds a category and a dish in it, changes both, moves the category, gives the dish a star and deletes everything again.
- The printed page of a QR code has four cards.
- Open a table under **Stolovi** and the link "Otvori meni kao gost" on a phone. Order a pizza with extra cheese and the note "Alergija". It appears on **Narudžbe uživo** within 8 seconds, in red. Accept it: the phone shows when it will be ready.
- With the real key of Resend: sign in on the guest website with the shared test inbox, with Google or with the code on the screen. No email arrives for the sign-in.
- With the shared test inbox: order for pickup and accept it as `roma.konobar`, refuse a second order, and reserve a table with that email and confirm it. Three emails arrive within a minute, and their links open the right page. Finish the first order: no more emails. Nobody could try a real inbox automatically.
- Forgotten password with the shared test inbox: as `roma.vlasnik` open **Moja lozinka**, add the email and confirm it with the code. Sign out, choose **Zaboravljena lozinka?** and set a new password with the code from the email. Then as a guest with the same inbox: set a password in the profile, sign out, and do the same.
- Newsletter with the shared test inbox: as a guest with that email switch it on in the profile. In Admin open **Marketing → Newsletter**, write one, send a test and then send it. Two emails arrive. In the second one use the link to unsubscribe, and see in the profile that it is off. Look whether Gmail shows its own button "Unsubscribe".
- With the real key: sign in with Google as a test user, once as a new customer and once again. Press "Cancel" at Google once. Nobody could try this automatically.
- On a phone, put a dish of Pizzeria Roma in the cart, sign in with an invented email and the code on the screen, and order for pickup. Accept it as `roma.konobar`: the page of the guest changes by itself. Finish it, confirm the payment, and see it as the owner under **Kasa**.
- Under **Zone dostave** draw a zone, publish it, and see it on the page of the shop. Save an address inside and one outside: the cart shows the price for the first and refuses the second.
- Accept a pickup order and close it with **Nije uspjelo**, once because a dish is missing and once because nobody came. The customer sees another outcome each time, and none of them counts as a sale.
- Under **Zone dostave** switch off the zone of a saved address: the shop no longer delivers there. Switch it on again: the price is the same as before.
- Finish a delivery on a phone as `sonihan.vozac`: on the way, failed, try again, delivered, payment.
- As `klopa.admin` under **Računi** choose the last month, prepare the invoices, add a discount to one, send it and mark it as paid. `roma.vlasnik` sees it under **Paket i računi** and can print it.
- As `klopa.admin` open **Računi** and press **Podesi** beside the company of Pizzeria Roma. **Zbirni pregled** beside it shows both shops for any month and can be printed. Switch on **Jedan račun za sve objekte firme** with an invented name and JIB, and prepare the invoices of a month without any. Both shops are on one invoice, each with its own total. `roma.vlasnik` finds it on **Moji objekti**.
- With an open order, the first page of the shop, the kitchen screen and "Sve narudžbe" also open.
- On the home page, typing a dish shows its shop. The chosen town stays after a refresh.
- The language changes and stays after a refresh.
- It is readable and usable at 375 px width.

# Progress: every function of the prototype

Do not edit this page. It is written from `src/config/progress.ts` with `npm run progress`. The same list, with search, is in the Admin portal under "Napredak".

"Works" means that it does the same as in the prototype. "Looks" means that it has the same style and arrangement. What each function does is in [docs/functions](functions/README.md).

| Phase | Done | Partly | Not started | All |
|---|---|---|---|---|
| 1 | 5 | 1 | 0 | 6 |
| 2 | 40 | 18 | 0 | 58 |
| 3 | 24 | 4 | 0 | 28 |
| 4 | 44 | 5 | 0 | 49 |
| 5 | 16 | 7 | 0 | 23 |
| 6 | 0 | 1 | 7 | 8 |
| 7 | 0 | 0 | 17 | 17 |
| 8 | 0 | 1 | 38 | 39 |
| **All** | 129 | 37 | 62 | 228 |

10 functions are not needed in staging and are not counted. Their note says why.

## Customer website

| No. | Function | Phase | Works | Looks | What is missing |
|---|---|---|---|---|---|
| C-HOME-1 | Home page | 2 | Partly | Partly | No banners and paid rows (phase 8). |
| C-HOME-2 | Search | 2 | Done | Done |  |
| C-HOME-3 | Choose a town | 2 | Partly | Done | From a list and remembered. Not from the visitor's address. |
| C-HOME-4 | Business types and food rows | 2 | Done | Done |  |
| C-HOME-5 | Quick filters and filter window | 2 | Partly | Done | Missing: rating, distance, delivery time and free delivery. They come with reviews and delivery (phases 6 and 8). |
| C-HOME-6 | Clear filters | 2 | Done | Done |  |
| C-HOME-7 | Sorting | 2 | Partly | Done | Recommended and fastest. Best rated, cheapest delivery and nearest need reviews and delivery (phases 6 and 8). |
| C-HOME-8 | Sliding rows | 8 | – | – |  |
| C-HOME-9 | Banners | 8 | – | – |  |
| C-HOME-10 | Favourite shop | 5 | Done | Done |  |
| C-HOME-11 | Shop outside the marketplace | 2 | Done | Done |  |
| C-SHOP-1 | Shop page | 2 | Partly | Partly | No rating, notice, zones and reviews. |
| C-SHOP-2 | Service links | 2 | Partly | Done | Reservations, Pickup, Menu and Opening hours. The button for delivery comes with delivery (phase 6). |
| C-SHOP-3 | Menu only | 2 | Done | Done |  |
| C-SHOP-4 | Search the menu | 2 | Done | Done |  |
| C-SHOP-5 | Jump to a category | 2 | Done | Done |  |
| C-SHOP-6 | Menu language | 2 | Done | Done |  |
| C-SHOP-7 | Recommended dishes | 2 | Done | Done |  |
| C-SHOP-8 | Daily offer page | 2 | Done | Done |  |
| C-SHOP-9 | Share the shop | 2 | Done | Done |  |
| C-SHOP-10 | Closed or paused | 2 | Partly | Done | Works: closed, and pausing the whole shop, reservations, table orders and pickup. Pausing delivery comes with delivery (phase 6). |
| C-SHOP-11 | Delivery zones | 6 | – | – |  |
| C-SHOP-12 | Reviews | 8 | – | – |  |
| C-SHOP-13 | Public promo codes | 8 | – | – |  |
| C-DISH-1 | Dish window | 2 | Done | Done |  |
| C-DISH-2 | Sizes and extras | 4 | Done | Done |  |
| C-DISH-3 | Remove ingredients | 4 | Done | Done |  |
| C-DISH-4 | Note for a dish | 4 | Done | Done |  |
| C-DISH-5 | Quantity | 4 | Done | Done |  |
| C-DISH-6 | Add to cart | 4 | Done | Done |  |
| C-CART-1 | Cart | 4 | Partly | Done | For a table and for pickup. Delivery fee, minimum and discounts come with phases 6 and 8. |
| C-CART-2 | Change quantity, empty the cart | 4 | Done | Done |  |
| C-CART-3 | Delivery or pickup | 5 | Partly | Done | The switch is there, and delivery says that it is coming soon (phase 6). |
| C-CART-4 | Promo code | 8 | – | – |  |
| C-CART-5 | Use a loyalty reward | 8 | – | – |  |
| C-CHECKOUT-1 | One-page order | 5 | Partly | Done | For pickup. The address comes with delivery (phase 6). |
| C-CHECKOUT-2 | As soon as possible or later | 5 | Done | Done |  |
| C-CHECKOUT-3 | Change needed | 5 | Done | Done |  |
| C-CHECKOUT-4 | Price check before sending | 4 | Done | Done |  |
| C-CHECKOUT-5 | Refusals | 5 | Partly | Done | Everything for pickup. Address, zone and minimum come with phase 6, and codes with phase 8. |
| C-ORDER-1 | Follow an order | 5 | Done | Done |  |
| C-ORDER-2 | Cancel an order | 5 | Done | Done |  |
| C-ORDER-3 | Declined order | 5 | Done | Done |  |
| C-ORDER-4 | My orders | 5 | Done | Done |  |
| C-ORDER-5 | Order again | 5 | Done | Done |  |
| C-ORDER-6 | Write a review | 8 | – | – |  |
| C-ORDER-7 | Complaint | 8 | – | – |  |
| C-TABLE-1 | Scan a table code | 4 | Done | Done |  |
| C-TABLE-2 | Table session | 4 | Done | Done |  |
| C-TABLE-3 | Call the waiter or ask for the bill | 4 | Done | Done |  |
| C-TABLE-4 | Send an order to the waiter | 4 | Done | Done |  |
| C-TABLE-5 | Request status | 4 | Done | Done |  |
| C-RESERVE-1 | Reserve | 3 | Done | Done |  |
| C-RESERVE-2 | Reserve without an account | 3 | Done | Done |  |
| C-RESERVE-3 | Choose an area or a table | 3 | Done | Done |  |
| C-RESERVE-4 | Large group | 3 | Done | Done |  |
| C-RESERVE-5 | My reservations | 3 | Partly | Done | The guest sees the answer on this page, and a customer with a profile also under the bell. No email or SMS yet (phase 8). |
| C-RESERVE-6 | Change a reservation | 3 | Done | Done |  |
| C-RESERVE-7 | Cancel a reservation | 3 | Done | Done |  |
| C-RESERVE-8 | Limits | 3 | Done | Done |  |
| C-ACCOUNT-1 | Sign in with Google | 5 | Partly | Done | Built, but not yet tried with a real Google account. The button appears only when the key is in Vercel. |
| C-ACCOUNT-2 | Sign in with an email code | 5 | Partly | Done | As in the prototype, the code is shown on the screen. Real emails come when we have our own domain and an email service. |
| C-ACCOUNT-3 | First sign-in | 5 | Done | Done |  |
| C-ACCOUNT-4 | Sign out | 5 | Done | Done |  |
| C-ACCOUNT-5 | Profile | 5 | Done | Done |  |
| C-ACCOUNT-6 | Offers on or off | 8 | Partly | Done | The choice is saved. Shops do not send offers yet (phase 8). |
| C-ACCOUNT-7 | Addresses | 6 | – | – |  |
| C-LOYALTY-1 | Loyalty card | 8 | – | – |  |
| C-LOYALTY-2 | Rate the shop | 8 | – | – |  |
| C-LOYALTY-3 | Notifications | 5 | Partly | Done | Orders and reservations. Offers come with phase 8. |
| C-LOYALTY-4 | Turn off one shop | 8 | – | – |  |
| C-PARTNER-1 | Registration form | 2 | Done | Done |  |

## Business portal

| No. | Function | Phase | Works | Looks | What is missing |
|---|---|---|---|---|---|
| B-HOME-1 | Home page | 4 | Partly | Partly | Shows orders and reservations of today, best-selling dishes, menu and hours. Revenue charts and ratings come with phase 8. |
| B-HOME-2 | Choose the shop | 1 | Done | Done |  |
| B-HOME-3 | Menu on a phone | 1 | Done | Done |  |
| B-HOME-4 | Accept orders on or off | 4 | Done | Done |  |
| B-HOME-5 | Pause one service | 3 | Partly | Done | Reservations, table orders and pickup. Delivery comes with phase 6. |
| B-SERVICES-1 | Services page | 2 | Partly | Done | Services, link and history. No staff screens. |
| B-SERVICES-2 | Ask for other services | 2 | Done | Done |  |
| B-SERVICES-3 | Marketplace or direct link | 2 | Done | Done |  |
| B-SERVICES-4 | Links and QR codes per service | 2 | Partly | Done | For the menu and the daily offer. The link of the menu also leads to pickup, but there is no separate card for each service yet. |
| B-SERVICES-5 | A function that is off | 7 | – | – |  |
| B-SERVICES-6 | Optional staff screens | 4 | Partly | Done | Waiter and kitchen. The driver screen comes with delivery (phase 6). |
| B-MENU-1 | Menu page | 2 | Done | Done |  |
| B-MENU-2 | Edit live or prepare a draft | 2 | Done | Done |  |
| B-MENU-3 | Categories | 2 | Done | Done |  |
| B-MENU-4 | Dish | 2 | Done | Done |  |
| B-MENU-5 | Dish available or sold out | 2 | Done | Done |  |
| B-MENU-6 | Old price | 2 | Partly | Done | Works with the 30-day rule. Online or in the shop comes with ordering (phase 4). |
| B-MENU-7 | Allergens and labels | 2 | Done | Done |  |
| B-MENU-8 | Ingredients that can be removed | 4 | Done | Done |  |
| B-MENU-9 | Option groups | 4 | Done | Done |  |
| B-MENU-10 | Delete a dish | 2 | Done | Done |  |
| B-DAILY-1 | Daily offer | 2 | Done | Done |  |
| B-LANGUAGES-1 | Languages | 2 | Done | Done |  |
| B-LANGUAGES-2 | Translate | 2 | Done | Done |  |
| B-ORDERS-1 | Order board | 4 | Done | Done |  |
| B-ORDERS-2 | New order sound | 4 | Done | Done |  |
| B-ORDERS-3 | Choice of sounds | 4 | Done | Done |  |
| B-ORDERS-4 | Accept | 4 | Done | Done |  |
| B-ORDERS-5 | Next step | 4 | Done | Done |  |
| B-ORDERS-6 | Short or full steps | 4 | Done | Done |  |
| B-ORDERS-7 | Automatic completion | 4 | Done | Done |  |
| B-ORDERS-8 | Five more minutes | 4 | Done | Done |  |
| B-ORDERS-9 | Decline | 4 | Done | Done |  |
| B-ORDERS-10 | Did not come | 5 | Done | Done |  |
| B-ORDERS-11 | Correct a completed order | 5 | Done | Done |  |
| B-ORDERS-12 | Waiting colours | 4 | Done | Done |  |
| B-ORDERS-13 | Print a kitchen ticket | 4 | Done | Done |  |
| B-ORDERS-14 | Test order | – | Not needed | Not needed | Only for the demo. |
| B-REQUESTS-1 | Accept a request | 4 | Done | Done |  |
| B-REQUESTS-2 | Decline a request | 4 | Done | Done |  |
| B-REQUESTS-3 | More time, done | 4 | Done | Done |  |
| B-REQUESTS-4 | Correct a finished request | 4 | Done | Done |  |
| B-REQUESTS-5 | Reminder and stronger alert | 4 | Done | Done |  |
| B-REQUESTS-6 | Confirm a finished request | 4 | Not needed | Not needed | No button in the prototype either. Staff correct a wrong completion. |
| B-CASH-1 | Money received | 5 | Done | Done |  |
| B-CASH-2 | Take back "money received" | 5 | Partly | Done | Works with a reason, and says who did it. Without a PIN, because PINs come later. Stamps come with phase 8. |
| B-CASH-3 | Cash page | 5 | Done | Done |  |
| B-CASH-4 | Close the day | 5 | Done | Done |  |
| B-ENTRY-1 | New order by staff | 4 | Partly | Done | For tables and pickup. Delivery by phone comes with phase 6. |
| B-ENTRY-2 | Address on the map | 6 | – | – |  |
| B-ENTRY-3 | Promo code | 8 | – | – |  |
| B-STAFF-1 | Waiter | 4 | Done | Done |  |
| B-STAFF-2 | Kitchen | 4 | Done | Done |  |
| B-STAFF-3 | Driver | 6 | Partly | – | Has an account. No own screen yet. |
| B-STAFF-4 | Assign a driver | 6 | – | – |  |
| B-STAFF-5 | Failed delivery | 6 | – | – |  |
| B-HISTORY-1 | Search and filters | 4 | Done | Done |  |
| B-HISTORY-2 | Order details | 4 | Done | Done |  |
| B-HISTORY-3 | Internal note | 4 | Done | Done |  |
| B-HISTORY-4 | Print a receipt | 4 | Done | Done |  |
| B-RESERVATIONS-1 | Reservations page | 3 | Done | Done |  |
| B-RESERVATIONS-2 | Confirm or decline | 3 | Partly | Done | The guest sees the reason under “My reservations”, and a customer with a profile also under the bell. No email or SMS yet (phase 8). |
| B-RESERVATIONS-3 | Choose tables | 3 | Done | Done |  |
| B-RESERVATIONS-4 | New reservation by staff | 3 | Done | Done |  |
| B-RESERVATIONS-5 | Guest arrived, finished, did not come | 3 | Done | Done |  |
| B-RESERVATIONS-6 | Manual or automatic confirmation | 3 | Done | Done |  |
| B-RESERVATIONS-7 | Rules | 3 | Partly | Done | No switches for email and SMS, because we do not send messages yet. |
| B-RESERVATIONS-8 | Block a time | 3 | Done | Done |  |
| B-RESERVATIONS-9 | Open the table editor | 3 | Done | Done |  |
| B-FLOOR-1 | Edit the plan | 3 | Done | Done |  |
| B-FLOOR-2 | Editing tools | 3 | Done | Done |  |
| B-FLOOR-3 | Import and export | 3 | Done | Done |  |
| B-FLOOR-4 | Live view | 3 | Done | Done |  |
| B-FLOOR-5 | Seat guests | 3 | Done | Done |  |
| B-FLOOR-6 | Calendar | 3 | Done | Done |  |
| B-FLOOR-7 | Reservation window | 3 | Done | Done |  |
| B-FLOOR-8 | Plan settings | 3 | Done | Done |  |
| B-TABLES-1 | Add tables | 4 | Done | Done |  |
| B-TABLES-2 | Change or delete a table | 4 | Done | Done |  |
| B-TABLES-3 | New QR code | 4 | Done | Done |  |
| B-TABLES-4 | Print QR codes | 4 | Done | Done |  |
| B-TABLES-5 | Rules for QR orders | 4 | Done | Done |  |
| B-TABLES-6 | Table bill | 4 | Not needed | Not needed | Decision of the owners: Klopa only sends the order, and guests pay at the cash register of the shop. |
| B-TABLES-7 | New order from a table | 4 | Not needed | Not needed | No button in the prototype either. The table is chosen in “New order”. |
| B-TABLES-8 | Orders of one table on the board | 4 | Not needed | Not needed | No button in the prototype either. The search in “All orders” finds the orders of one table. |
| B-TABLES-9 | Live tables or setup | 4 | Not needed | Not needed | Decision of the owners: Klopa only sends the order, and guests pay at the cash register of the shop. |
| B-DELIVERY-1 | Draw zones | 6 | – | – |  |
| B-DELIVERY-2 | Price of a zone | 6 | – | – |  |
| B-PROMO-1 | Offers page | 8 | – | – |  |
| B-PROMO-2 | Promo code | 8 | – | – |  |
| B-PROMO-3 | Message on the shop page | 8 | – | – |  |
| B-LOYALTY-1 | Rules | 8 | – | – |  |
| B-LOYALTY-2 | Cards | 8 | – | – |  |
| B-LOYALTY-3 | Stamp by hand | 8 | – | – |  |
| B-LOYALTY-4 | Owner corrections | 8 | – | – |  |
| B-LOYALTY-5 | Activity log | 8 | – | – |  |
| B-LOYALTY-6 | Warnings | 8 | – | – |  |
| B-LOYALTY-7 | Workers and PINs | 1 | Partly | Partly | Real accounts with a password replace the list. The PIN for a shared tablet comes later. |
| B-GROW-1 | Google review link | 8 | – | – |  |
| B-GROW-2 | Reviews | 8 | – | – |  |
| B-GROW-3 | Buy messages | 8 | – | – |  |
| B-GROW-4 | Send a message | 8 | – | – |  |
| B-GROW-5 | Ask for a paid place | 8 | – | – |  |
| B-REPORTS-1 | Reports | 8 | – | – |  |
| B-REPORTS-2 | Export | 8 | – | – |  |
| B-BILLING-1 | Package and price | 7 | – | – |  |
| B-BILLING-2 | Ask for a change | 7 | – | – |  |
| B-BILLING-3 | Invoices | 7 | – | – |  |
| B-SETTINGS-1 | Shop details | 2 | Done | Done |  |
| B-SETTINGS-2 | Business types and food | 2 | Done | Done |  |
| B-SETTINGS-3 | Opening hours | 2 | Done | Done |  |
| B-SETTINGS-4 | Holidays | 2 | Done | Done |  |
| B-SETTINGS-5 | Waiting limits | 4 | Done | Done |  |
| B-SETTINGS-6 | Notifications | 4 | Partly | Done | Orders, calls and reservations. Messages come with phase 8. |

## Admin portal

| No. | Function | Phase | Works | Looks | What is missing |
|---|---|---|---|---|---|
| A-HOME-1 | Overview | 2 | Partly | Done | Counts what exists. Orders have their own page. Revenue and Klopa's income come with phase 7. |
| A-HOME-2 | All orders | 4 | Done | Done |  |
| A-HOME-3 | Notifications | 2 | Partly | Done | Registrations, new shops, requests and reminders. The other kinds come with the services. |
| A-SHOPS-1 | List of shops | 2 | Partly | Done | No filter by package, because packages come in phase 7. |
| A-SHOPS-2 | Add a shop | 2 | Done | Done |  |
| A-SHOPS-3 | Approve, reject, suspend, activate | 2 | Done | Done |  |
| A-SHOPS-4 | One shop | 2 | Partly | Done | No bill and monthly use. |
| A-SHOPS-5 | Edit the shop's own pages | 2 | Partly | Done | Settings, menu and daily offer. The other pages come with the services. |
| A-SHOPS-6 | Open as the shop | 2 | Done | Done |  |
| A-SHOPS-7 | Company data | 2 | Done | Done |  |
| A-SETUP-1 | Publish services | 2 | Partly | Done | Services, visibility and the owner's agreement. No price and staff screens. |
| A-SETUP-2 | Close a shop's request | 2 | Done | Done |  |
| A-SETUP-3 | History of services | 2 | Done | Done |  |
| A-PACKAGE-1 | Change package and extra services | 7 | – | – |  |
| A-PACKAGE-2 | Free until a date | 7 | – | – |  |
| A-PACKAGE-3 | Agreed prices | 7 | – | – |  |
| A-PACKAGE-4 | Answer a request | 7 | – | – |  |
| A-PACKAGE-5 | Switch functions on or off | 7 | – | – |  |
| A-CRM-1 | Notes | 2 | Done | Done |  |
| A-CRM-2 | Reminder | 2 | Done | Done |  |
| A-INVOICES-1 | Invoices of a month | 7 | – | – |  |
| A-INVOICES-2 | Prepare and send | 7 | – | – |  |
| A-INVOICES-3 | Change a draft | 7 | – | – |  |
| A-INVOICES-4 | Paid or not paid | 7 | – | – |  |
| A-INVOICES-5 | Export and print | 7 | – | – |  |
| A-INVOICES-6 | Price list | 7 | – | – |  |
| A-CUSTOMERS-1 | Customers | 3 | Done | Done |  |
| A-CUSTOMERS-2 | Block or unblock | 3 | Done | Done |  |
| A-CUSTOMERS-3 | Complaints | 8 | – | – |  |
| A-MARKETING-1 | Overview | 8 | – | – |  |
| A-MARKETING-2 | Requests | 8 | – | – |  |
| A-MARKETING-3 | Positions | 8 | – | – |  |
| A-MARKETING-4 | Order of rows on the home page | 8 | – | – |  |
| A-MARKETING-5 | Campaigns | 8 | – | – |  |
| A-MARKETING-6 | Klopa's own banners | 8 | – | – |  |
| A-MARKETING-7 | Messages of shops | 8 | – | – |  |
| A-MARKETING-8 | Protection against abuse | 8 | – | – |  |
| A-MARKETING-9 | Marketing prices | 8 | – | – |  |
| A-CATALOG-1 | Lists | 2 | Done | Done |  |
| A-CATALOG-2 | Delete | 2 | Done | Done |  |
| A-CATALOG-3 | Filters | 2 | Done | Done |  |
| A-SETTINGS-1 | Platform rules | 2 | Partly | Done | The rules are saved, and are used when reservations, orders and delivery arrive. |
| A-SETTINGS-2 | Klopa's company | 7 | – | – |  |
| A-SETTINGS-3 | VAT 17% | 7 | – | – |  |
| A-SETTINGS-4 | Switches | 2 | Partly | Done | Approval of shops and English. The other switches come with the services. |

## Shared functions and demo tools

| No. | Function | Phase | Works | Looks | What is missing |
|---|---|---|---|---|---|
| S-APP-1 | Bosnian and English | 1 | Done | Done |  |
| S-APP-2 | Windows | 1 | Done | Done |  |
| S-APP-3 | Change log | 1 | Done | Done |  |
| S-DEMO-1 | Change role | – | Not needed | Not needed | Real accounts replace it. |
| S-DEMO-2 | Reset the demo data | – | Not needed | Not needed | Only for the demo. |
| S-DEMO-3 | Examples of shops | – | Not needed | Not needed | Only for the demo. |
| S-DEMO-4 | Move an order one step | – | Not needed | Not needed | Only for the demo. |

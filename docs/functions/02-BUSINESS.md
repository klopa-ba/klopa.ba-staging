# Business portal: list of functions

[How to read this list](README.md)

## Home and shop state

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-HOME-1 | Home page | Today's numbers, live orders, shortcuts and what needs attention. | 4 | `Pages.business.home` |
| B-HOME-2 | Choose the shop | A list in the demo. In staging the account decides which shops it sees. | 1 | `Changes.pickVenue` |
| B-HOME-3 | Menu on a phone | Opens and closes the side menu. | 1 | `Actions.navToggle` |
| B-HOME-4 | Accept orders on or off | Pauses the whole shop. | 4 | `Changes.accepting` |
| B-HOME-5 | Pause one service | Reservations, tables, pickup or delivery separately. | 3 | `Actions.pauseService` |

## Services of the shop

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-SERVICES-1 | Services page | Current services, staff screens, links and history. | 2 | `Pages.business.services` |
| B-SERVICES-2 | Ask for other services | The shop chooses services or a quick preset, sees the old and new price, and sends a request. Admin publishes it. | 2 | `Actions.setupPreset` `Changes.setupChoice` `Forms.serviceSetup` |
| B-SERVICES-3 | Marketplace or direct link | The shop is listed for everybody, or opens only by its link or QR code. | 2 | `Forms.serviceSetup` |
| B-SERVICES-4 | Links and QR codes per service | Link and printable card for each service. | 2 | `Actions.serviceQR` `Actions.linkCopy` `Actions.cardPrint` |
| B-SERVICES-5 | A function that is off | Its page explains what it does and offers to send a request. Only Admin switches functions on and off. | 7 | `Actions.planAsk` |
| B-SERVICES-6 | Optional staff screens | Waiter, kitchen and driver screens. Without them one person does everything. | 4 | `Forms.serviceSetup` |

## Menu

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-MENU-1 | Menu page | Categories and dishes with search. | 2 | `Pages.business.menu` `Inputs.menuSearch` |
| B-MENU-2 | Edit live or prepare a draft | A draft can be previewed, published at once, or thrown away. Guests see the old menu until then. | 2 | `Actions.startMenu` `Actions.previewMenu` `Actions.publishMenu` `Actions.discardMenu` `Actions.discardMenuYes` |
| B-MENU-3 | Categories | Name in two languages and order. Only an empty category can be deleted. | 2 | `Actions.categoryOpen` `Forms.category` `Actions.categoryMove` `Actions.categoryDelete` `Actions.categoryDeleteYes` |
| B-MENU-4 | Dish | Name and description in two languages, category, food type, price (below 1,000 KM), photo or drawing, highlight text (30 characters), recommended. | 2 | `Actions.itemOpen` `Forms.item` `Changes.itemArt` `Changes.itemPhoto` `Actions.itemPick` |
| B-MENU-5 | Dish available or sold out | One switch in the list. | 2 | `Changes.itemAvailable` |
| B-MENU-6 | Old price | Must be higher than the price, and not higher than the price really used in the last 30 days. Can apply online, in the shop, or both. | 2 | `Forms.item` |
| B-MENU-7 | Allergens and labels | A label such as vegan is refused when it contradicts a chosen allergen. | 2 | `Forms.item` |
| B-MENU-8 | Ingredients that can be removed | One per line, two languages. | 4 | `Forms.item` |
| B-MENU-9 | Option groups | Sizes and extras with prices. "One" or "several". One group can be used by many dishes. | 4 | `Actions.groupsOpen` `Actions.groupOpen` `Forms.group` `Actions.groupDelete` `Actions.groupDeleteYes` |
| B-MENU-10 | Delete a dish | Asks first. | 2 | `Actions.itemDelete` `Actions.itemDeleteYes` |

## Daily offer

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-DAILY-1 | Daily offer | Dishes for chosen weekdays with their own price. Can start as a copy of a menu dish. | 2 | `Pages.business.daily` `Actions.dailyOpen` `Changes.dailyCopy` `Forms.daily` |

## Menu languages

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-LANGUAGES-1 | Languages | Add or remove German and Turkish, and see how much is translated. | 2 | `Pages.business.languages` `Actions.langTab` `Actions.langAdd` `Actions.langRemove` `Actions.langRemoveYes` |
| B-LANGUAGES-2 | Translate | By hand, or fill in automatically. The demo uses a small word list, not a real translator. | 2 | `Forms.translate` `Actions.langAuto` |

## Live orders

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-ORDERS-1 | Order board | Orders by step, with waiting time and colour. Filter by kind of order. | 4 | `Pages.business.orders` `Actions.boardFilter` |
| B-ORDERS-2 | New order sound | Repeats until somebody answers. Can be muted. | 4 | `Actions.sound` |
| B-ORDERS-3 | Choice of sounds | Own sound for each kind of order, with a test. | 4 | `Actions.soundsOpen` `Changes.soundPick` `Actions.soundPlay` |
| B-ORDERS-4 | Accept | Choose the preparation time, from 5 to 90 minutes. | 4 | `Actions.acceptOpen` `Actions.accept` |
| B-ORDERS-5 | Next step | Accepted, preparing, ready, on the way, completed. An outdated screen cannot skip a step. | 4 | `Actions.advance` |
| B-ORDERS-6 | Short or full steps | Short: three steps. Full: kitchen and delivery steps. Kitchen and driver screens need the full steps. | 4 | `Actions.workflow` `Changes.workflow` |
| B-ORDERS-7 | Automatic completion | When the time ends, an order completes by itself. Always for table orders. For others it is optional and works with short steps. | 4 | `Actions.timedMode` |
| B-ORDERS-8 | Five more minutes | Moves the expected time. | 4 | `Actions.moreTime` |
| B-ORDERS-9 | Decline | Until the order is ready. Reasons: dish missing, too busy, closing, outside the zone, other. Missing dishes can be switched off at once. | 4 | `Actions.rejectOpen` `Forms.reject` |
| B-ORDERS-10 | Did not come | For an order that nobody collected or received. Counts against the customer. | 5 | `Actions.noshowOpen` `Actions.noshowYes` |
| B-ORDERS-11 | Correct a completed order | Back to preparing, or "customer did not receive it", with type (no answer, wrong address, refused, payment, other) and reason. | 5 | `Actions.timedCorrect` `Forms.timedOutcome` |
| B-ORDERS-12 | Waiting colours | Yellow 5 minutes before the limit, red after it. | 4 | `Pages.business.orders` |
| B-ORDERS-13 | Print a kitchen ticket | With extras, removed ingredients and notes. | 4 | `Actions.ticketPrint` |
| B-ORDERS-14 | Test order | Demo only. Creates an invented order. | – | `Actions.simulate` |

## Requests from tables

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-REQUESTS-1 | Accept a request | Waiter call, bill or order. For an order staff choose the time. | 4 | `Actions.requestTake` `Forms.requestTake` |
| B-REQUESTS-2 | Decline a request | With a reason. The guest only sees that it was declined and is told to ask a waiter. | 4 | `Actions.requestReject` `Forms.requestReject` |
| B-REQUESTS-3 | More time, done | Five more minutes, or finished now. An accepted order completes by itself when its time ends. | 4 | `Actions.requestMoreTime` `Actions.requestDone` |
| B-REQUESTS-4 | Correct a finished request | Still in progress (5 more minutes), or not completed, with a reason. | 4 | `Actions.requestCorrect` `Forms.requestCorrect` |
| B-REQUESTS-5 | Reminder and stronger alert | A reminder after 2 minutes, stronger after 4, closed after 30. The shop can change these times. | 4 | `Forms.qrRules` |
| B-REQUESTS-6 | Confirm a finished request | **No button leads here.** Staff confirm that the guest really got the order. | 4 | `Actions.requestConfirm` |

## Cash

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-CASH-1 | Money received | A separate step after a pickup or delivery order is completed. | 5 | `Actions.collectCash` `Actions.cashReceived` |
| B-CASH-2 | Take back "money received" | With a reason and PIN. Not possible after the day is closed. The loyalty stamp is taken back too. | 5 | `Actions.uncollectCash` `Forms.uncollect` |
| B-CASH-3 | Cash page | Expected money for a chosen day. | 5 | `Pages.business.cash` `Actions.cashDay` |
| B-CASH-4 | Close the day | Enter the counted money and a note. Can be opened again and printed. | 5 | `Forms.closeDay` `Actions.cashReopen` `Actions.print` |

## Order entered by staff

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-ENTRY-1 | New order by staff | Table, pickup or delivery, for example by phone. Skips "New". Up to 50 of one dish. | 4 | `Pages.business.new` `Actions.entryType` `Changes.entryTable` `Inputs.entry` `Actions.entryQty` `Forms.entry` |
| B-ENTRY-2 | Address on the map | Pin for the delivery zone and fee. | 6 | `Actions.geoEntryPin` |
| B-ENTRY-3 | Promo code | Only codes that are valid now for this kind of order. | 8 | `Changes.entryCode` |

## Staff screens

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-STAFF-1 | Waiter | Requests from tables. | 4 | `Pages.business.waiter` |
| B-STAFF-2 | Kitchen | Accepted orders and orders in preparation, with extras, removed ingredients and notes. | 4 | `Pages.business.kitchen` `Actions.staffAdvance` |
| B-STAFF-3 | Driver | Address, note, link to Google Maps directions, phone, amount to collect, "delivered". | 6 | `Pages.business.driver` |
| B-STAFF-4 | Assign a driver | Name of the driver on the order. | 6 | `Actions.driverEdit` `Forms.deliveryNote` |
| B-STAFF-5 | Failed delivery | Reason, then try again. | 6 | `Actions.attemptEdit` |

## Order history

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-HISTORY-1 | Search and filters | Text, days and other filters, with more results on request. | 4 | `Pages.business.history` `Inputs.history` `Changes.history` `Actions.historyDays` `Actions.historyPage` `Actions.historyClear` |
| B-HISTORY-2 | Order details | Everything about one order, notes, and other orders of the same guest. | 4 | `Actions.historyOpen` `Actions.orderDetail` |
| B-HISTORY-3 | Internal note | Only staff see it. Up to 200 characters. | 4 | `Forms.staffNote` |
| B-HISTORY-4 | Print a receipt | A copy for the guest, not a fiscal receipt. | 4 | `Actions.receiptPrint` |

## Reservations

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-RESERVATIONS-1 | Reservations page | Requests, list, calendar and floor plan. | 3 | `Pages.business.reservations` `Actions.bookTab` `Actions.bookView` `Actions.waitingList` |
| B-RESERVATIONS-2 | Confirm or decline | Decline reasons: full, closed, other. A guest with an account gets the reason in a notification. | 3 | `Actions.bookingYes` `Actions.bookingNo` `Forms.bookingNo` |
| B-RESERVATIONS-3 | Choose tables | One or more free tables. There must be enough seats. | 3 | `Actions.bookingAssign` `Forms.bookingAssign` |
| B-RESERVATIONS-4 | New reservation by staff | For a guest who calls. Steps of 15 minutes, up to 60 guests. | 3 | `Actions.bookingNew` |
| B-RESERVATIONS-5 | Guest arrived, finished, did not come | "Did not come" is possible only from the reservation time. | 3 | `Actions.bookingHere` `Actions.bookingFinish` `Actions.bookingMissed` |
| B-RESERVATIONS-6 | Manual or automatic confirmation | Automatic only when one table fits and the guest did not ask for a certain table or area. | 3 | `Actions.approvalMode` |
| B-RESERVATIONS-7 | Rules | Seats that can be reserved (20), time a table is kept (120 minutes), largest group (8), shortest notice (60 minutes), email and SMS switches. Default values are in brackets. | 3 | `Forms.bookingRules` |
| B-RESERVATIONS-8 | Block a time | No reservations between two times, for example for a private party. | 3 | `Forms.blockTime` `Actions.removeBlock` |
| B-RESERVATIONS-9 | Open the table editor | From the reservations page to the floor plan. | 3 | `Actions.bookingTables` |

## Floor plan

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-FLOOR-1 | Edit the plan | Floors, sections (rectangle or free shape), tables (number, seats, shape, size, rotation, can be reserved or not), and objects such as wall, window, door, bar, plant and text. | 3 | `js/floor/editor.js` |
| B-FLOOR-2 | Editing tools | Undo, redo, duplicate, front and back, grid, zoom, full screen, keyboard shortcuts. | 3 | `js/floor/state.js` |
| B-FLOOR-3 | Import and export | Plan as a JSON file. Tables with the same number keep their QR code and reservations. | 3 | `js/floor/bridge.js` |
| B-FLOOR-4 | Live view | Colours: green free, yellow reserved, red occupied, grey not available. Time slider and day overview. | 3 | `js/floor/live.js` |
| B-FLOOR-5 | Seat guests | Reservation or walk-in guests, move to another table, free the table, did not come. | 3 | `js/floor/live.js` |
| B-FLOOR-6 | Calendar | One row per table. Drag to move, drag the edge for a longer stay, tap an empty place for a new reservation. | 3 | `js/floor/timeline.js` |
| B-FLOOR-7 | Reservation window | Create, change or cancel on the plan. A change made meanwhile by somebody else is not overwritten. | 3 | `js/floor/dialogs.js` |
| B-FLOOR-8 | Plan settings | Length of a visit, when the "next guests" label appears, grid. | 3 | `js/floor/bridge.js` |

## Tables and QR codes

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-TABLES-1 | Add tables | 1 to 60 at once, 1 to 30 seats each. | 4 | `Pages.business.tables` `Forms.tablesAdd` |
| B-TABLES-2 | Change or delete a table | Number, area, seats. A table in use cannot be deleted. | 4 | `Actions.codeOpen` `Forms.tableEdit` `Actions.tableDelete` `Actions.tableDeleteYes` |
| B-TABLES-3 | New QR code | The old printed code stops working. | 4 | `Actions.codeAsk` `Actions.codeNew` |
| B-TABLES-4 | Print QR codes | Cards for all tables. | 4 | `Actions.printCodes` |
| B-TABLES-5 | Rules for QR orders | Session 180 minutes (5–720), pause between calls 60 seconds and between orders 30 seconds (0–600), reminder 2 minutes, stronger alert 4, automatic close 30. | 4 | `Forms.qrRules` |
| B-TABLES-6 | Table bill | **No button leads here.** Open bill of one table, rewards of its guests, "paid and free". It is the only place where a table order is marked as paid. | 4 | `Actions.tableOpen` `Actions.callDone` `Forms.settle` `Changes.rewardPick` |
| B-TABLES-7 | New order from a table | **No button leads here.** Staff can still choose the table in "New order by staff". | 4 | `Actions.entryFor` |
| B-TABLES-8 | Orders of one table on the board | **No button leads here.** | 4 | `Actions.boardTable` |
| B-TABLES-9 | Live tables or setup | **No button leads here.** Part of the old overview of all tables with open bills. | 4 | `Actions.tablesTab` |

## Delivery zones

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-DELIVERY-1 | Draw zones | Place the shop on the map, draw up to three zones, undo, test a location, publish. Where zones overlap, the lower number wins. | 6 | `Pages.business.delivery` |
| B-DELIVERY-2 | Price of a zone | Fee, minimum, extra minutes (0–120), free delivery from an amount. | 6 | `Forms.zonePrices` |

## Offers and promo codes

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-PROMO-1 | Offers page | Filter by online, in the shop, or both. | 8 | `Pages.business.promotions` `Actions.offerPlace` `Changes.codePlace` `Changes.salePlace` |
| B-PROMO-2 | Promo code | 3 to 20 letters and numbers. Percent (with a maximum), amount, or free delivery. Minimum, end date, number of uses, once per guest, regular guests only, public or hidden. | 8 | `Actions.codeOpenEdit` `Changes.promoKind` `Forms.promoCode` `Actions.codeDelete` `Actions.codeDeleteYes` |
| B-PROMO-3 | Message on the shop page | Short notice for guests. | 8 | `Forms.notice` |

## Loyalty

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-LOYALTY-1 | Rules | 3 to 12 stamps, smallest bill, where stamps are earned and used, reward: amount, percent or a dish. | 8 | `Pages.business.loyalty` `Actions.loyTab` `Changes.rewardKind` `Forms.loyalty` |
| B-LOYALTY-2 | Cards | Search, filter, open, new card for a guest, print. | 8 | `Inputs.loyQ` `Changes.loyOnly` `Actions.loyMore` `Actions.cardOpen` `Actions.cardNew` `Forms.cardNew` `Actions.loyCardPrint` |
| B-LOYALTY-3 | Stamp by hand | Card number, bill number, guest's code and worker's PIN. One stamp per guest per day. A waiter has a daily limit. Nobody can stamp their own card. One bill number counts once. | 8 | `Actions.stampOpen` `Inputs.stampNo` `Forms.stampBy` |
| B-LOYALTY-4 | Owner corrections | Change stamps, block, replace or remove a card, with a reason. | 8 | `Actions.cardFix` `Forms.cardFix` `Actions.cardAsk` `Forms.cardSet` |
| B-LOYALTY-5 | Activity log | Every action, with filters and CSV. The owner can take back a stamp or reward given by hand. | 8 | `Actions.logCard` `Changes.logPick` `Actions.logCardOff` `Actions.logCsv` `Actions.logUndo` `Forms.logUndo` |
| B-LOYALTY-6 | Warnings | Many hand stamps by one worker, refused tries, stamps outside opening hours, wrong PINs, own card. From the last 14 days. | 8 | `Actions.alertAsk` `Forms.alertOk` |
| B-LOYALTY-7 | Workers and PINs | Owner or waiter, with a 4-digit PIN that no one else in the shop uses. Five wrong tries lock it for 2 minutes. | 1 | `Actions.staffLog` `Actions.staffOpen` `Forms.staff` |

## Google, reviews, messages, marketing

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-GROW-1 | Google review link | Link, QR card, and a reminder to the guest 1 hour after the order. | 8 | `Pages.business.google` `Forms.google` |
| B-GROW-2 | Reviews | Read and reply. | 8 | `Pages.business.reviews` `Actions.replyOpen` `Forms.reply` |
| B-GROW-3 | Buy messages | 1 to 1,000. The price per message falls with quantity. | 8 | `Inputs.buyCount` `Actions.buyCount` `Forms.messagesBuy` `Actions.messagesBuyYes` |
| B-GROW-4 | Send a message | To all customers, regulars (3 orders in 30 days) or guests not seen lately. Title 50 and text 160 characters, optional promo code, preview. | 8 | `Pages.business.messages` `Inputs.message` `Changes.messageWho` `Changes.messageCode` `Forms.message` `Actions.messageSend` |
| B-GROW-5 | Ask for a paid place | Banner, brand, featured, delivery, offers. Choose position, 7 / 14 / 30 days and date. Shows the price and free dates. Admin decides. | 8 | `Pages.business.marketing` `Actions.adAskOpen` `Forms.adAsk` `Changes.posPick` `Changes.posDate` `Actions.posTake` `Inputs.bannerDraw` `Changes.bannerDraw` `Changes.bannerArt` `Changes.bannerPhoto` |

## Reports

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-REPORTS-1 | Reports | Today, 7, 14 or 30 days, by service, compared with the period before. Income, hours, days, dishes, guests, speed, zones, tables, lost orders, results of offers. | 8 | `Pages.business.reports` `Actions.reportDays` `Changes.reportChannel` |
| B-REPORTS-2 | Export | CSV file. | 8 | `Actions.reportCsv` |

## Package and invoices

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-BILLING-1 | Package and price | What the shop has and pays, and its free months. | 7 | `Pages.business.billing` |
| B-BILLING-2 | Ask for a change | Another package, add or stop a service. | 7 | `Actions.planAsk` `Actions.planAskYes` |
| B-BILLING-3 | Invoices | Open and print. | 7 | `Pages.business.invoice` `Actions.invoicePrint` |

## Settings

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| B-SETTINGS-1 | Shop details | Name, phone, address, description, usual preparation time (5–120 minutes). | 2 | `Pages.business.settings` `Forms.venueInfo` |
| B-SETTINGS-2 | Business types and food | Used in search and filters. Foods are suggested from the type. | 2 | `Forms.venueCats` `Changes.catTypes` `Actions.catSuggest` |
| B-SETTINGS-3 | Opening hours | For each day. | 2 | `Forms.hours` `Changes.hoursDay` |
| B-SETTINGS-4 | Holidays | Closed days with a name. | 2 | `Forms.holiday` `Actions.holidayDelete` |
| B-SETTINGS-5 | Waiting limits | For table and pickup orders, 6 to 120 minutes. Delivery is calculated from the zone. | 4 | `Forms.limits` |
| B-SETTINGS-6 | Notifications | Orders, guests and messages of the last 14 days. | 4 | `Pages.business.notifications` |

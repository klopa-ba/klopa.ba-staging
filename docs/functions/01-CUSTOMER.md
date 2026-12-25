# Customer website: list of functions

[How to read this list](README.md)

## Home page and search

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-HOME-1 | Home page | Shows shops of the chosen town: search, categories, banners, paid rows and the full list. Without a town, shops are listed town by town. | 2 | `Pages.customer.home` |
| C-HOME-2 | Search | Finds shops and dishes while typing. | 2 | `Inputs.homeSearch` `Forms.search` |
| C-HOME-3 | Choose a town | From the visitor's address or from a list. The choice is remembered. "Show" opens one town. | 2 | `Actions.townShow` `Actions.townOpen` `Actions.townPick` |
| C-HOME-4 | Business types and food rows | Two rows of pictures. Only choices that still lead to a shop are shown. | 2 | `Actions.filterSet` |
| C-HOME-5 | Quick filters and filter window | Service, cuisine, price range, vegetarian / vegan / gluten-free (on the same dish), open now, free delivery, on offer, halal, rating, distance, delivery time, preparation time. | 2 | `Actions.filtersOpen` `Actions.filtersDone` `Changes.browse` |
| C-HOME-6 | Clear filters | Removes all filters and the search. | 2 | `Actions.browseClear` |
| C-HOME-7 | Sorting | Recommended, best rated, fastest, cheapest delivery, nearest. "Nearest" works when an address with a pin is known. | 2 | `Changes.browse` |
| C-HOME-8 | Sliding rows | Paid rows move sideways: brands, featured, delivery, offers. | 8 | `Actions.slide` |
| C-HOME-9 | Banners | Paid banners for the town. Views and clicks are counted. | 8 | `Pages.customer.home` |
| C-HOME-10 | Favourite shop | Heart on the shop, and a page with all favourites. | 5 | `Actions.favorite` `Pages.customer.favorites` |
| C-HOME-11 | Shop outside the marketplace | A shop can be "direct link only". It opens by link or QR code but is not in the list or search. | 2 | `Pages.customer.venue` |

## Shop page

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-SHOP-1 | Shop page | Name, cover, logo, rating, address, phone, hours, notice, menu, zones, reviews. An inactive shop shows "not available". | 2 | `Pages.customer.venue` |
| C-SHOP-2 | Service links | Buttons for the services this shop has, such as menu, reservation, delivery and pickup. | 2 | `Actions.selectService` `Actions.profileJump` |
| C-SHOP-3 | Menu only | A shop with only a digital menu shows no cart and no order buttons. | 2 | `Pages.customer.venue` |
| C-SHOP-4 | Search the menu | Finds dishes in this shop, in both languages. | 2 | `Inputs.venueSearch` `Actions.venueSearchClear` |
| C-SHOP-5 | Jump to a category | The category bar marks the category that is on the screen. | 2 | `Actions.toCategory` |
| C-SHOP-6 | Menu language | Bosnian, English, German, Turkish. Only languages the shop has added. | 2 | `Actions.menuLang` |
| C-SHOP-7 | Recommended dishes | Shown above the menu. | 2 | `Pages.customer.venue` |
| C-SHOP-8 | Daily offer page | Dishes by weekday for one shop. Today's dishes are also on the shop page. | 2 | `Pages.customer.daily` |
| C-SHOP-9 | Share the shop | Shares or copies the link. | 2 | `Actions.shareVenue` |
| C-SHOP-10 | Closed or paused | The shop, or one service, can be paused. The guest sees why ordering is off. | 2 | `Pages.customer.venue` |
| C-SHOP-11 | Delivery zones | Price, minimum and time of each zone. The guest's own zone is marked. Real map inside the shop page. | 6 | `Actions.geoView` |
| C-SHOP-12 | Reviews | The latest reviews. | 8 | `Pages.customer.venue` |
| C-SHOP-13 | Public promo codes | Codes that the shop shows. One tap puts the code in the cart. | 8 | `Actions.useCode` |

## Dish window

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-DISH-1 | Dish window | Photo or drawing, description, allergens, labels, price, old price. | 2 | `Actions.openDish` |
| C-DISH-2 | Sizes and extras | "One choice" groups (size) and "several choices" groups (extras). The price changes at once. | 4 | `Changes.dishPrice` |
| C-DISH-3 | Remove ingredients | The guest marks what they do not want. | 4 | `Forms.addToCart` |
| C-DISH-4 | Note for a dish | Free text for the kitchen. | 4 | `Forms.addToCart` |
| C-DISH-5 | Quantity | 1 to 20 of one dish. | 4 | `Actions.dishQty` |
| C-DISH-6 | Add to cart | Adds or changes a line. Asks first if the cart holds dishes from another shop. | 4 | `Forms.addToCart` `Actions.confirmAdd` |

## Cart

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-CART-1 | Cart | Lines, prices, delivery fee, minimum, discount, total, and progress to free delivery. | 4 | `Pages.customer.cart` |
| C-CART-2 | Change quantity, empty the cart | Emptying asks for confirmation. | 4 | `Actions.cartQty` `Actions.cartClear` `Actions.cartClearYes` |
| C-CART-3 | Delivery or pickup | Switch inside the cart, when the shop offers both. | 5 | `Actions.cartType` |
| C-CART-4 | Promo code | Checks the date, minimum, place, usage limit, once per guest, regular guests only. | 8 | `Actions.codeUse` `Actions.codeClear` |
| C-CART-5 | Use a loyalty reward | Tick in the cart when the card is full. | 8 | `Changes.cartReward` |

## Checkout (delivery and pickup)

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-CHECKOUT-1 | One-page order | Address, time, note, cash change and total on one page. An account is needed. | 5 | `Pages.customer.cart` `Forms.placeOrder` |
| C-CHECKOUT-2 | As soon as possible or later | Half-hour times today and two days ahead, inside opening hours. A closed shop accepts only "later". | 5 | `Changes.checkoutWhen` `Inputs.checkout` |
| C-CHECKOUT-3 | Change needed | The guest says which banknote they have. It must cover the total. Quick buttons for 20, 50, 100 and 200 KM. | 5 | `Changes.checkoutChange` `Actions.changeNote` |
| C-CHECKOUT-4 | Price check before sending | If a price, fee or dish changed since the page was shown, the guest sees the new total and must confirm again. | 4 | `Forms.placeOrder` `Actions.placeTable` |
| C-CHECKOUT-5 | Refusals | No address or pin, outside the zone, below the minimum, bad code, blocked phone number, shop closed or paused, daily dish on a wrong day. | 5 | `Forms.placeOrder` |

## After ordering

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-ORDER-1 | Follow an order | Steps, expected time, receipt, phone of the shop, cash amount to prepare. | 5 | `Pages.customer.order` |
| C-ORDER-2 | Cancel an order | Only while it is still "New". A used reward comes back. | 5 | `Actions.orderCancel` `Actions.orderCancelYes` |
| C-ORDER-3 | Declined order | The guest sees the reason and which dish is missing, and can order the rest again. | 5 | `Pages.customer.order` |
| C-ORDER-4 | My orders | Live and past orders, with reservations on the same page. | 5 | `Pages.customer.orders` |
| C-ORDER-5 | Order again | Puts the same dishes in the cart at today's prices. | 5 | `Actions.reorder` `Actions.reorderYes` |
| C-ORDER-6 | Write a review | 1 to 5 stars and text, once per completed order. | 8 | `Actions.reviewOpen` `Forms.review` |
| C-ORDER-7 | Complaint | Subject: missing, late, wrong, cash, quality, outside the zone. Text of at least 5 characters. The guest sees the status and answer. | 8 | `Actions.complaintOpen` `Forms.complaint` |

## At the table (QR code)

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-TABLE-1 | Scan a table code | Opens the shop for that table. In the demo the camera is replaced by a list. | 4 | `Actions.scanOpen` `Changes.scanVenue` `Forms.scan` `Actions.scanTable` |
| C-TABLE-2 | Table session | Lasts 180 minutes by default. The guest can leave the table. A replaced code stops working. | 4 | `Actions.leaveTable` |
| C-TABLE-3 | Call the waiter or ask for the bill | One tap. A pause between calls (60 seconds by default) prevents repeated calls. | 4 | `Actions.callTable` |
| C-TABLE-4 | Send an order to the waiter | Dishes and a note go to staff as a request. Pause between orders 30 seconds by default. No account needed. | 4 | `Actions.placeTable` |
| C-TABLE-5 | Request status | The guest sees that the request was sent, that the waiter is coming, or that it was declined. | 4 | `Pages.customer.venue` |

## Reservations

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-RESERVE-1 | Reserve | Number of guests, day (up to 30 days ahead), time in steps of 30 minutes, note. | 3 | `Actions.bookOpen` `Changes.bookGuests` `Changes.bookDay` `Changes.bookTime` `Forms.booking` |
| C-RESERVE-2 | Reserve without an account | Name and phone number only. | 3 | `Actions.guestReserve` |
| C-RESERVE-3 | Choose an area or a table | On the shop's floor plan. Free tables are green, taken tables grey. Staff must then confirm by hand. | 3 | `Changes.bookArea` `Changes.seatingSelection` `Actions.floorSelect` |
| C-RESERVE-4 | Large group | If no single table is big enough, the system suggests several tables. Staff confirm. | 3 | `Forms.booking` |
| C-RESERVE-5 | My reservations | Coming and past, with status. | 3 | `Pages.customer.bookings` |
| C-RESERVE-6 | Change a reservation | A new time, number of guests or table goes to staff again, unless confirmation is automatic. | 3 | `Actions.bookingEdit` |
| C-RESERVE-7 | Cancel a reservation | Asks for confirmation. | 3 | `Actions.bookCancel` `Actions.bookCancelYes` |
| C-RESERVE-8 | Limits | One active reservation per guest or phone number in one shop per day. A blocked guest cannot reserve. | 3 | `Forms.booking` |

## Account

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-ACCOUNT-1 | Sign in with Google | In the demo a list of invented accounts. | 5 | `Actions.signInOpen` `Actions.googleOpen` `Actions.googlePick` |
| C-ACCOUNT-2 | Sign in with an email code | In the demo no email is sent, and the code is always the same. | 5 | `Forms.loginEmail` `Forms.loginCode` |
| C-ACCOUNT-3 | First sign-in | Name, phone (each number only once) and consent to offers. | 5 | `Forms.loginDetails` |
| C-ACCOUNT-4 | Sign out | Ends the session on this device. | 5 | `Actions.signOut` |
| C-ACCOUNT-5 | Profile | Photo, name, phone. | 5 | `Pages.customer.profile` `Changes.mePhoto` `Actions.mePhotoOff` `Forms.profile` |
| C-ACCOUNT-6 | Offers on or off | Consent for messages from shops. | 8 | `Changes.meOffers` |
| C-ACCOUNT-7 | Addresses | Home, work or other, with town, street, note and pin on the map. The chosen address sets the town. | 6 | `Actions.addressOpen` `Changes.addressCity` `Changes.addressPick` `Forms.address` `Actions.addressDelete` `Actions.addressDeleteYes` `Actions.mapPin` |

## Loyalty, Google review and notifications

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-LOYALTY-1 | Loyalty card | Stamps, reward and card number. A 4-digit code changes every minute. | 8 | `Actions.myCard` |
| C-LOYALTY-2 | Rate the shop | Opens the shop's Google page, or sends a private message to the shop. | 8 | `Pages.customer.rate` `Actions.googleGo` `Forms.feedback` |
| C-LOYALTY-3 | Notifications | Orders and offers of the last 30 days, with a filter. | 5 | `Pages.customer.notifications` `Actions.feedFilter` `Actions.feedMore` |
| C-LOYALTY-4 | Turn off one shop | Stops messages from that shop. | 8 | `Actions.venueMute` |

## Register a shop

| No. | Function | What it does and its limits | Phase | In the code |
|---|---|---|---|---|
| C-PARTNER-1 | Registration form | Shop, owner, phone, town, address, business types, description, wanted services, marketplace or direct link. Goes to Admin for approval. | 2 | `Pages.customer.partner` `Forms.partner` |

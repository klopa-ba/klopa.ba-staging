# What is tested

`npm run check` runs everything below. GitHub will run the same for every change, once the project is there.

| Test | Proves |
|---|---|
| `tests/access.test.ts` | The right portal opens for each address. The test password works. Every text has two languages |
| `tests/permissions.test.ts` | Real PostgreSQL refuses what visitors may not see or change |
| `tests/shop-isolation.test.ts` | **Shop A cannot reach shop B.** Who sees which shops and accounts, and who may give roles |
| `tests/accounts.test.ts` | Sign-in, too many tries, the second check of Admin, accounts made by the owner, signing out all devices |
| `tests/menu-permissions.test.ts` | Who may change a menu, photos, hours, status and services. Guests see only the menu of active shops |
| `tests/photo.test.ts` | Only small, real JPEG pictures without camera data are accepted |
| `tests/find.test.ts` | Home search: each filter, filters together, the remembered town |
| `tests/menu-rules.test.ts` | Prices, labels against allergens, open and closed, also after midnight |
| `tests/online.test.ts` | The online database, on an imitation of Supabase: first Admin, a second run changes nothing, wrong settings are explained |
| Lint and types | Common mistakes in the code |

Not tested automatically yet: clicking through pages. So after a change, try the changed page by hand.

## Check by hand

- All three addresses open, and `localhost:3000/admin` shows "This page does not exist".
- `roma.konobar` sees one shop, and `/shop/soni-han` shows "This page does not exist".
- `klopa.admin` adds a shop with a new owner and approves it. The owner adds a dish and hours. The guest page shows them.
- `roma.konobar` can mark a dish sold out, and cannot open the dish or the hours.
- The owner adds a photo to a dish and a cover. The guest sees both, and a tap opens the large photo.
- On the home page, typing a dish shows its shop. The chosen town stays after a refresh.
- The language changes and stays after a refresh.
- It is readable and usable at 375 px width.

# What is tested

`npm run check` runs everything below. GitHub will run the same for every change, once the project is there.

| Test | Proves |
|---|---|
| `tests/access.test.ts` | The right portal opens for each address. The test password works. Every text has two languages |
| `tests/permissions.test.ts` | Real PostgreSQL refuses what visitors may not see or change |
| `tests/shop-isolation.test.ts` | **Shop A cannot reach shop B.** Who sees which shops and accounts, and who may give roles |
| `tests/accounts.test.ts` | Sign-in, too many tries, the second check of Admin, accounts made by the owner, signing out all devices |
| Lint and types | Common mistakes in the code |

Not tested automatically yet: clicking through pages. So after a change, try the sign-in and the accounts page by hand.

## Check by hand

- All three addresses open, and `localhost:3000/admin` shows "This page does not exist".
- `roma.konobar` sees one shop, and `/shop/soni-han` shows "This page does not exist".
- The language changes and stays after a refresh.
- It is readable and usable at 375 px width.

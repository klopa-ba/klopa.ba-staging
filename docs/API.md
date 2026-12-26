# How programs talk to Klopa

All addresses start with `/api/v1`, except the one for Google. The pages use the same functions in `src/server`, so a mobile app can follow later. Everything else (sign-in, accounts, menus, Admin) has no address yet: only our own pages use it, through the server actions in `src/server/actions.ts`. How those work: [ARCHITECTURE.md](ARCHITECTURE.md).

| Address | What it does |
|---|---|
| `GET /api/v1/health` | `{"ok": true}` when the app and the database work, otherwise status 503 |
| `GET /api/v1/photos/{id}?size=small` or `large` | One JPEG photo, or 404. Guests get it for active shops, staff and Admin also before that |
| `GET /api/v1/banners/{id}` | The photo of a banner, or 404. Guests get only shown ones, the shop and Admin also those that wait |
| `GET /api/v1/table?shop={slug}` | For the guest at a table: table, and the answer to the last request. `null` without a visit |
| `GET /api/auth/callback/google` | Google sends customers back here. Only on the guest website. No other address of the sign-in library is open |
| `GET /api/v1/me` | For open pages of a customer: a version that changes with every step of the own orders, and the number of new notifications |
| `GET /api/v1/news` | For open pages of Admin: the number of new notifications and when the newest one came |
| `GET /api/v1/orders/{branch id}` | For open pages of a shop: new orders, calls and reservations, and a version that changes with every change. 403 when not signed in, and empty for people who do not work with orders |
| `POST /api/v1/language` | Saves the language in a cookie and goes back to the same page |

## Rules for new addresses

- Check the input with Zod and refuse everything unexpected.
- Check the permission on the server.
- Errors: 400 wrong input, 401 not signed in, 403 not allowed, 404 not found, 409 changed meanwhile, 429 too many requests.
- Creating an order needs a one-time key, so repeating the request does not create a second order.

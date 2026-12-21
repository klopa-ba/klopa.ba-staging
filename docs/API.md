# How programs talk to Klopa

All addresses start with `/api/v1`. The pages use the same functions in `src/server`, so a mobile app can follow later. Everything else (sign-in, accounts, menus, Admin) has no address yet: only our own pages use it, through the server actions in `src/server/actions.ts`. How those work: [ARCHITECTURE.md](ARCHITECTURE.md).

| Address | What it does |
|---|---|
| `GET /api/v1/health` | `{"ok": true}` when the app and the database work, otherwise status 503 |
| `GET /api/v1/photos/{id}?size=small` or `large` | One JPEG photo, or 404. Guests get it for active shops, staff and Admin also before that |
| `POST /api/v1/language` | Saves the language in a cookie and goes back to the same page |

## Rules for new addresses

- Check the input with Zod and refuse everything unexpected.
- Check the permission on the server.
- Errors: 400 wrong input, 401 not signed in, 403 not allowed, 404 not found, 409 changed meanwhile, 429 too many requests.
- Creating an order needs a one-time key, so repeating the request does not create a second order.

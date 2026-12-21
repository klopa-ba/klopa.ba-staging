# What we store

Exact columns are in [SCHEMA.md](SCHEMA.md).

```
business (the owner's company)
  └─ branch (one shop) ── town
        ├─ business types
        ├─ services: menu, reservations, tables, pickup, delivery
        ├─ menu categories ── dishes ── photo
        ├─ cover photo
        └─ opening hours, closed days
```

```
user ── membership (role) ── business or one of its shops
  └─ sessions, credentials, two_factors: only for sign-in, closed for everybody
applications: requests of new shops, until Admin decides. An accepted one points to its shop
audit_log: who did what and when. Rows are only added
```

An owner has one membership for the whole business. Everybody else has one for each shop.

A dish has a name and description in Bosnian and English, a price, allergens and labels. When the English text is empty, guests see the Bosnian one. A day without opening hours is closed. Closing earlier than opening means after midnight.

**Drawings and food.** Every dish has a drawing (`art`), shown while there is no photo. The drawing also decides the food group on the home page (`food_types`), unless the shop chose another one or none. A shop has a colour and one to three drawings for its cover. The lists of towns, business types and food are the ones of the prototype.

**Old price.** `dish_prices` remembers every regular price of a dish. PostgreSQL refuses an old price above the lowest one of the last 30 days, and refuses one for a new dish.

**Daily offer.** A dish with `weekdays` (0 = Sunday) and without a category. Guests see it only on those days, and on the page of the daily offer.

**Draft.** A row in `menu_drafts` means that a draft is open. Its categories and dishes are copies with `draft = true`, and `original_id` names the dish that guests see. Publishing changes the originals in one step, so photos and links stay. `menu_versions` keeps the menu from before the last publishing.

A photo has a small and a large version. A new photo gets a new id. It is deleted together with its dish or shop.

One business can have several branches. Test data: "Test Roma d.o.o." owns Pizzeria Roma and Kafe Panonika.

| Shop status | Meaning |
|---|---|
| `pending` | Waits for Admin |
| `active` | Visible |
| `suspended` | Hidden, data is kept |
| `rejected` | Admin said no |

`listed = false` means that the shop opens only by its link or QR code. This is not a secret, only not advertised.

## Rules for everything we add

1. Every row of a shop carries `branch_id`.
2. Money in whole feninga.
3. An order keeps its own copy of names and prices.
4. Order progress and payment are separate.
5. History is added, never overwritten.
6. Times in UTC.
7. Every new order carries a one-time key against double taps.
8. The database itself refuses two reservations for the same table and time.

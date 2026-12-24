# How it should look

The prototype is the reference for every screen: the same arrangement, words, colours and drawings.

- The styles and drawings are copied from the prototype into `src/ui/prototype`. Never change them there. Change the prototype, then run `npm run look` and compare the pages. Both folders must be next to each other.
- Use the same class names as the prototype. The shared parts are in `src/ui/kit.tsx`, `frames.tsx` (guests) and `Workspace.tsx` (Business and Admin).
- `src/ui/styles.css` has only what the prototype does not have. Keep it short.
- Adding and changing something opens in a window (`Modal`), so nobody loses the page. A question before deleting is also a window.
- A dish without a photo shows its drawing, and a shop without a cover shows three drawings.
- Before a page counts as done in the list of progress, open it beside the prototype, on a computer and at 375 px.

## The redesign

The owners approved a fresher look on 23 December 2026. The prototype keeps the old look and stays the reference for functions, words and arrangement.

- The files in `src/ui/design` are loaded last and lie on top of everything: `tokens.css` (neutral colours, corners, shadows, sizes), `parts.css` (buttons, fields, cards, tables, windows), `frames.css` (heads and menus), `home.css`, `dashboard.css`, `ordering.css` (page of a shop, dish, cart, table, tracking), `reservations.css` (list, booking window, floor plan, zones), `shop-pages.css` (menu, daily offer, orders, kitchen, settings, packages, reports) `admin.css` (tables, forms and figures of Admin) and `suggest.css` (the light bulb and the list of suggestions). Without their lines in `src/ui/look.ts` the old styles are back.
- Change the look there, never in `src/ui/prototype`. `npm run look` still works and does not touch the folder.
- Use the variables of `tokens.css`. Paprika red is for the one main action and the chosen item. Blue still means "table" and purple "delivery zone".
- The font stays the one of the device. Staff pages stay balanced: a little more space, not many fewer rows.
- Done: shared parts, home page, overview of a shop, ordering and QR, reservations and floor plan, all pages of a shop, Admin. The tables on the plan keep green, yellow and red. The colours of the zones are in `src/core/delivery.ts`. All parts are done. Later, if the owners want it: join the two layers of styles into one.
- When all parts are done, join both layers into one set of files.

## Rules

- Main action: paprika red `--accent`. Success and open: green `--herb`. Waiting: mustard. Problem: `--danger`. Never show a state only by colour, add a word.
- Guests use phones: design for 375 px width first.
- Staff use tablets, in a hurry: large buttons, no small icons without a word.
- Buttons are at least 44 px high.
- Everything works with the keyboard and has a visible focus.
- Every text is in `src/i18n/texts.ts`, in Bosnian and English. Short sentences without technical words.
- Each list has a loading, an empty and an error state.

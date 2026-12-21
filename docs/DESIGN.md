# How it should look

The prototype is the reference for every screen: the same arrangement, words, colours and drawings.

- The styles and drawings are copied from the prototype into `src/ui/prototype`. Never change them there. Change the prototype, then run `npm run look` and compare the pages. Both folders must be next to each other.
- Use the same class names as the prototype. The shared parts are in `src/ui/kit.tsx`, `frames.tsx` (guests) and `Workspace.tsx` (Business and Admin).
- `src/ui/styles.css` has only what the prototype does not have. Keep it short.
- Adding and changing something opens in a window (`Modal`), so nobody loses the page. A question before deleting is also a window.
- A dish without a photo shows its drawing, and a shop without a cover shows three drawings.
- Before a page counts as done in the list of progress, open it beside the prototype, on a computer and at 375 px.

## Rules

- Main action: paprika red `--accent`. Success and open: green `--herb`. Waiting: mustard. Problem: `--danger`. Never show a state only by colour, add a word.
- Guests use phones: design for 375 px width first.
- Staff use tablets, in a hurry: large buttons, no small icons without a word.
- Buttons are at least 44 px high.
- Everything works with the keyboard and has a visible focus.
- Every text is in `src/i18n/texts.ts`, in Bosnian and English. Short sentences without technical words.
- Each list has a loading, an empty and an error state.

# How it should look

The prototype is the reference for every screen. Colours, sizes and spaces come from it and are the variables at the top of `src/ui/styles.css`. Change the brand there.

- Main action: paprika red `--accent`. Success and open: green `--herb`. Waiting: mustard. Problem: `--danger`. Never show a state only by colour, add a word.
- Guests use phones: design for 375 px width first.
- Staff use tablets, in a hurry: large buttons, no small icons without a word.
- Buttons are at least 44 px high.
- Everything works with the keyboard and has a visible focus.
- Every text is in `src/i18n/texts.ts`, in Bosnian and English. Short sentences without technical words.
- Each list has a loading, an empty and an error state.

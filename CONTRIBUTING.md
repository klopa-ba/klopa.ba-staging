# How to contribute

Thank you for helping with Klopa. What it is and how to start it on your computer is in the [README](README.md).

Only an idea or a mistake to report? You need no code: click the yellow **light bulb** on any page and write it there.

## Step by step

**Everything that reaches the branch `main` goes online at once, if it builds.** So please work like this:

1. Fetch the newest version in GitHub Desktop. To publish a branch later, you need access: ask the owners to add you on GitHub.
2. Make your own branch, for example `better-menu-photos`.
3. Change the code, or let an AI tool do it. Tell it: *"Read AGENTS.md and follow it. Then read docs/CURRENT_STATUS.md. My task is: …"*
4. Run `npm run check` and look at the page yourself, on a computer and in phone width.
5. Commit, push the branch and open a pull request. GitHub runs the same checks.
6. The owners look at it and merge it into `main`.

Only one person or AI tool should work in the same folder at a time.

## Rules that matter most

All of them are in [AGENTS.md](AGENTS.md).

- This project is **public**. Never put passwords, keys, real people or real phone numbers in it.
- The server checks every permission and every price. Never trust the browser.
- Never change a database migration that is already in `main`. Add a new one.
- Every text exists in Bosnian and English.
- Write what people can see or use in `src/i18n/changes.ts`, so everybody knows about it.

## The change log and "What is new"

You write it only once, at the top of `src/i18n/changes.ts`, in Bosnian and English and for people who do not read code. Then run `npm run progress`. It writes:

- [docs/CHANGELOG.md](docs/CHANGELOG.md), with every update
- "What is new" in the [README](README.md), with the newest five

The page **Promjene** in Admin shows the same list. Never remove or move older updates, because their place gives them their number.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app |
| `npm run check` | Runs all checks. Do this before every publish |
| `npm run build` | Builds the app as it is online |
| `npm run db:reset` | Puts the test shops and accounts back. Stop the app first |
| `npm run db:generate` | Updates the list of tables after a new migration |
| `npm run progress` | Writes `PROGRESS.md`, `CHANGELOG.md` and "What is new" in the README after a change |
| `npm run look` | Copies the styles and drawings from the prototype |

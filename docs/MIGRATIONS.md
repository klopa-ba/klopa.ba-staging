# How to change the database

A migration is a file with one change. The files are applied in the order of their names, so every database becomes the same.

1. Create `supabase/migrations/YYYYMMDDHHMMSS_short_name.sql`, with the current date and time.
2. For a new table: switch on row-level security, give only the rights that are needed, and write policies. New tables are closed until you do.
3. Add a permission test in `tests/permissions.test.ts`.
4. Run `npm run db`, `npm run db:generate` and `npm run check`.

## Never

- change a migration that is already in `main`; add a new one
- change tables by hand on the Supabase website
- delete or rename a column in one step. First add the new one, then copy the data, then remove the old one in a later release

## Test data

`supabase/seed.sql` is loaded only into a new local database. After changing it, stop the app and run `npm run db:reset`.

## Online

Vercel runs `scripts/online.ts` before every build of `main`. It applies the new migrations in one step: if one fails, nothing is changed and the old site stays online.

The old site still runs for a minute while the tables are already new. So a migration must also work with the code before it.

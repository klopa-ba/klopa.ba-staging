import { PGlite } from "@electric-sql/pglite";
import { afterAll } from "vitest";

/* Most tests start with their own fresh database. Each one takes a lot of memory, and GitHub's computer stopped the tests when too
   many stayed open. So a file has only one at a time: opening the next one closes the one before, and the end closes the last. */
let last: PGlite | undefined;
const create = PGlite.create.bind(PGlite) as (...options: unknown[]) => Promise<PGlite>;
const close = async () => { const old = last; last = undefined; if (old && !old.closed) await old.close(); };

PGlite.create = (async (...options: unknown[]) => { await close(); return (last = await create(...options)); }) as typeof PGlite.create;
afterAll(close);

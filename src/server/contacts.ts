import "server-only";
import { sql } from "kysely";
import type { z } from "zod";
import { mayStep, OTHER, type contactNew, type contactStep, type contactTake, type ContactState, type StepName } from "@/core/contacts";
import { asMember, asSystem } from "@/db";
import { NotAllowed, Refused } from "./accounts";
import type { Tx } from "./menu";
import { peopleOf } from "./request-history";

/* Contacts of a shop with Klopa. They are notes with a person, a state and steps. Only Admin reads and writes them, and PostgreSQL checks it too. */

const asKlopa = <T>(me: string, work: (tx: Tx) => Promise<T>) =>
  asMember(me, async (tx) => {
    if (!(await sql<{ ok: boolean }>`select private.is_admin() as ok`.execute(tx)).rows[0].ok) throw new NotAllowed();
    return work(tx);
  });

/** Owners first, then managers and workers of this shop. */
const peopleIn = (tx: Tx, branch: string) =>
  asSystem(tx, async () => (await sql<{ id: string; name: string; role: string }>`
    select u.id, u.name, m.role from branches b join memberships m on m.business_id = b.business_id and (m.branch_id is null or m.branch_id = b.id) join users u on u.id = m.user_id
    where b.id = ${branch} order by array_position(array['owner', 'manager', 'waiter', 'kitchen', 'driver'], m.role), u.name`.execute(tx)).rows);

/** Everything about the contacts of one shop. Open ones first, then the newest. */
export const readContacts = (me: string, branch: string) =>
  asKlopa(me, async (tx) => {
    const people = await peopleIn(tx, branch), firm = await tx.selectFrom("branches as b").innerJoin("businesses as f", "f.id", "b.business_id").select("f.name").where("b.id", "=", branch).executeTakeFirstOrThrow();
    const rows = await tx.selectFrom("shop_notes").selectAll().where("branch_id", "=", branch).where("kind", "<>", "note").orderBy(sql`state is not distinct from 'open'`, "desc").orderBy(sql`coalesce(contact_at, at)`, "desc").execute();
    const steps = await tx.selectFrom("shop_note_steps as s").innerJoin("shop_notes as n", "n.id", "s.note_id").select(["s.id", "s.note_id", "s.user_id", "s.at", "s.step", "s.text"]).where("n.branch_id", "=", branch).orderBy("s.at").execute();
    const person = await peopleOf(tx, [...rows.flatMap((r) => [r.user_id, r.person_id, r.taken_by, r.done_by]), ...steps.map((s) => s.user_id)]), name = (id: string | null) => person(id)?.name ?? null;
    return { firm: firm.name, people, list: rows.map((r) => {
      const mine = steps.filter((s) => s.note_id === r.id).map((s) => ({ id: s.id, at: s.at, step: s.step as StepName, text: s.text, by: name(s.user_id) })), who = name(r.person_id) ?? r.person_name;
      return {
        id: r.id, kind: r.kind, text: r.text, state: r.state as ContactState | null, /** Empty when it was not saved. */ who, role: r.person_role, /** With an account in this shop. */ known: r.person_id !== null,
        contactAt: r.contact_at, writtenAt: r.at, writtenBy: name(r.user_id), takenBy: name(r.taken_by), mine: r.taken_by === me, next: r.next_step, outcome: r.outcome, doneBy: name(r.done_by), doneAt: r.done_at, steps: mine,
        words: [who, r.text, r.next_step, r.outcome, ...mine.map((s) => s.text)].join(" "),
      };
    }) };
  });
export type Contact = Awaited<ReturnType<typeof readContacts>>["list"][number];

/** Contacts that wait, the oldest first. Of one shop, or of all. */
export const openContacts = (me: string, branch?: string) =>
  asKlopa(me, async (tx) => {
    const list = await tx.selectFrom("shop_notes as n").innerJoin("branches as b", "b.id", "n.branch_id").select(["n.id", "n.text", "n.next_step", "n.person_id", "n.person_name", "b.name", "b.slug"])
      .where("n.state", "=", "open").$if(Boolean(branch), (q) => q.where("n.branch_id", "=", branch!)).orderBy(sql`coalesce(n.contact_at, n.at)`).execute(), person = await peopleOf(tx, list.map((c) => c.person_id));
    return list.map(({ person_id, person_name, ...c }) => ({ ...c, /** Empty when it was not saved. */ who: person(person_id)?.name ?? person_name }));
  });

const addStep = (tx: Tx, me: string, note: string, step: StepName, text = "") => tx.insertInto("shop_note_steps").values({ note_id: note, user_id: me, step, text }).execute();

export const addContact = (me: string, c: z.output<typeof contactNew>) =>
  asKlopa(me, async (tx) => {
    const account = c.who === OTHER ? null : (await peopleIn(tx, c.branch)).find((p) => p.id === c.who);
    if (account === undefined) throw new NotAllowed(); // not a person of this shop
    const done = c.state === "done", taken = c.taken && !done;
    const { id } = await tx.insertInto("shop_notes").values({
      branch_id: c.branch, kind: c.kind, text: c.text, user_id: me, contact_at: c.at, state: c.state, taken_by: taken ? me : null,
      ...(account ? { person_id: account.id, person_role: account.role } : { person_name: c.name }), ...(done ? { outcome: c.contactOutcome, done_by: me, done_at: new Date() } : { next_step: c.contactNext }),
    }).returning("id").executeTakeFirstOrThrow();
    if (taken) await addStep(tx, me, id, "take");
    if (done) await addStep(tx, me, id, "done", c.contactOutcome);
    else if (c.contactNext) await addStep(tx, me, id, "next", c.contactNext);
  });

/** Holds the contact until the end of the step, so two Admins do not answer at once. */
async function hold(tx: Tx, branch: string, id: string, step: StepName) {
  const row = await tx.selectFrom("shop_notes").select(["state", "taken_by"]).where("id", "=", id).where("branch_id", "=", branch).where("kind", "<>", "note").forUpdate().executeTakeFirst();
  if (!row) throw new NotAllowed();
  if (!mayStep(row.state as ContactState | null, step)) throw new Refused("contact.changed");
  return row;
}
const change = (tx: Tx, id: string, values: { state?: ContactState; taken_by?: string; next_step?: string; outcome?: string; done_by?: string | null; done_at?: Date | null }) => tx.updateTable("shop_notes").set(values).where("id", "=", id).execute();

/** Every Admin can take over a contact, also from another one. */
export const takeContact = (me: string, { branch, id }: z.output<typeof contactTake>) =>
  asKlopa(me, async (tx) => {
    if ((await hold(tx, branch, id, "take")).taken_by === me) return; // a second tap
    await change(tx, id, { taken_by: me });
    await addStep(tx, me, id, "take");
  });

export const stepContact = (me: string, { branch, id, step, text }: z.output<typeof contactStep>) =>
  asKlopa(me, async (tx) => {
    await hold(tx, branch, id, step);
    const again = { outcome: "", done_by: null, done_at: null }; // the steps keep the earlier outcome
    if (step === "next") await change(tx, id, { next_step: text });
    if (step === "done") await change(tx, id, { state: "done", next_step: "", outcome: text, done_by: me, done_at: new Date() });
    if (step === "reopen") await change(tx, id, { state: "open", ...again });
    if (step === "wrong") await change(tx, id, { state: "wrong", ...again });
    await addStep(tx, me, id, step, text);
  });

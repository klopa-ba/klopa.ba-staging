-- A contact of a shop with Klopa is a note with a person, a state and steps. The same table as before, because calls, emails and visits were already there.
alter table shop_notes drop constraint shop_notes_kind_check, drop constraint shop_notes_text_check;
alter table shop_notes
  add constraint shop_notes_kind_check check (kind in ('call', 'message', 'email', 'visit', 'unknown', 'note')),
  add constraint shop_notes_text_check check (length(text) between 1 and 1000),
  add column state text check (state in ('open', 'done', 'wrong')),
  add column contact_at timestamptz,
  add column person_id uuid references users (id),
  add column person_role text check (person_role in ('owner', 'manager', 'waiter', 'kitchen', 'driver')),
  add column person_name text not null default '' check (length(person_name) <= 60),
  add column taken_by uuid references users (id),
  add column next_step text not null default '' check (length(next_step) <= 300),
  add column outcome text not null default '' check (length(outcome) <= 300),
  add column done_by uuid references users (id),
  add column done_at timestamptz,
  add constraint shop_notes_plain check (kind <> 'note' or (state is null and contact_at is null and person_id is null and person_name = '')),
  add constraint shop_notes_person check ((person_id is null) = (person_role is null) and (person_id is null or person_name = '')),
  add constraint shop_notes_known check (state is null or state = 'wrong' or contact_at is null or person_id is not null or length(trim(person_name)) >= 2),
  add constraint shop_notes_done check ((state is not distinct from 'done') = (done_at is not null) and (done_at is null) = (done_by is null) and (done_at is null or length(trim(outcome)) >= 3));
comment on table shop_notes is 'Contacts of a shop with Klopa, and plain notes (kind note). Only Klopa sees them.';
comment on column shop_notes.state is 'Null: a plain note, or a contact from before the state was saved.';
comment on column shop_notes.contact_at is 'When the shop called or wrote. Null: from before it was saved. "at" is when it was written down.';
comment on column shop_notes.person_role is 'The role in the shop on that day.';
comment on column shop_notes.person_name is 'The name that a person without an account gave. Nobody confirmed it.';
create index shop_notes_person_id on shop_notes (person_id);
create index shop_notes_taken_by on shop_notes (taken_by);
create index shop_notes_done_by on shop_notes (done_by);
create index shop_notes_open on shop_notes (branch_id) where state = 'open';

-- Every step stays: nobody changes or deletes one.
create table shop_note_steps (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references shop_notes (id) on delete cascade,
  user_id uuid not null references users (id),
  at timestamptz not null default clock_timestamp(),
  step text not null check (step in ('take', 'note', 'next', 'done', 'reopen', 'wrong')),
  text text not null default '' check (length(text) <= 300),
  check (step = 'take' or length(trim(text)) >= 3)
);
comment on table shop_note_steps is 'What Klopa did about a contact, who and when.';
create index shop_note_steps_note_id on shop_note_steps (note_id, at);
create index shop_note_steps_user_id on shop_note_steps (user_id);
alter table shop_note_steps enable row level security;
grant select, insert on shop_note_steps to app_member;
create policy "only admin reads steps" on shop_note_steps for select to app_member using (private.is_admin());
create policy "only admin adds steps" on shop_note_steps for insert to app_member with check (private.is_admin() and user_id = private.user_id());

-- The text, the person and the time of a contact never change. A contact is not deleted, a mistake is marked.
grant update (state, taken_by, next_step, outcome, done_by, done_at) on shop_notes to app_member;
create policy "only admin moves contacts" on shop_notes for update to app_member using (private.is_admin() and kind <> 'note') with check (private.is_admin());
drop policy "only admin deletes notes" on shop_notes;
create policy "only admin deletes plain notes" on shop_notes for delete to app_member using (private.is_admin() and kind = 'note');

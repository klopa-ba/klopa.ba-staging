-- Change suggestions: the light bulb on every page of staging, and the list in Admin. The rules are in src/core/suggestions.ts.

alter table platform_settings add column suggestions boolean not null default true;
comment on column platform_settings.suggestions is 'The light bulb on every page. Switch it off before real guests come.';
grant select (suggestions) on platform_settings to anon, authenticated;

create table suggestions (
  id uuid primary key,
  number integer generated always as identity unique,
  at timestamptz not null default now(),
  portal text not null check (portal in ('web', 'business', 'admin')),
  target text not null check (target in ('element', 'section', 'page')),
  place text not null check (length(trim(place)) between 1 and 300),
  url text not null default '' check (length(url) <= 600),
  selector text not null default '' check (length(selector) <= 600),
  code text not null default '' check (length(code) <= 300),
  viewer text not null default '' check (viewer in ('', 'guest', 'customer', 'owner', 'manager', 'waiter', 'kitchen', 'driver', 'admin')),
  branch_id uuid references branches (id) on delete set null,
  screen_width integer check (screen_width between 1 and 20000),
  screen_height integer check (screen_height between 1 and 20000),
  author text not null check (length(trim(author)) between 2 and 40),
  author_id uuid references users (id) on delete set null,
  type text not null check (type in ('look', 'function', 'text', 'mistake', 'idea')),
  priority text not null check (priority in ('high', 'medium', 'low')),
  text text not null check (length(trim(text)) between 3 and 1500),
  why text not null default '' check (length(why) <= 600),
  status text not null default 'new' check (status in ('new', 'agreed', 'progress', 'done', 'rejected')),
  outcome text not null default '' check (length(outcome) <= 600),
  check (status <> 'rejected' or length(trim(outcome)) >= 3)
);
comment on table suggestions is 'What should change on the site, written with the light bulb or by hand in Admin.';
comment on column suggestions.id is 'Made by the page, so a second tap does not save twice.';
comment on column suggestions.place is 'Where it is, in words: the page, the section and the element.';
comment on column suggestions.selector is 'How the page finds the element again. Empty for a whole page.';
comment on column suggestions.code is 'The tag and classes of the element, for whoever changes the code.';
comment on column suggestions.viewer is 'As whom the page was open. Not who wrote it.';
comment on column suggestions.author is 'The typed name. It proves nothing, unless author_id says which Admin it was.';
comment on column suggestions.outcome is 'What was done, or why it was rejected.';
create index suggestions_status on suggestions (status, at desc);
create index suggestions_branch_id on suggestions (branch_id);
create index suggestions_author_id on suggestions (author_id);

create table suggestion_events (
  id uuid primary key default gen_random_uuid(),
  suggestion_id uuid not null references suggestions (id) on delete cascade,
  at timestamptz not null default clock_timestamp(),
  user_id uuid not null references users (id),
  what text not null check (what in ('comment', 'type', 'priority', 'status', 'text', 'why', 'outcome')),
  before text not null default '',
  after text not null default '' check (length(after) <= 1500)
);
comment on table suggestion_events is 'Comments, and who changed what. Lines are only added.';
create index suggestion_events_suggestion_id on suggestion_events (suggestion_id, at);
create index suggestion_events_user_id on suggestion_events (user_id);

-- ---------- Rights ----------
-- Everybody may write one, but only through the server, which checks the switch and the limits (src/server/suggestions.ts). Only Admin reads them.
alter table suggestions enable row level security;
alter table suggestion_events enable row level security;

grant select, insert, update (type, priority, text, why, status, outcome), delete on suggestions to app_member;
create policy "admin reads suggestions" on suggestions for select to app_member using (private.is_admin());
create policy "admin adds suggestions" on suggestions for insert to app_member with check (private.is_admin());
create policy "admin changes suggestions" on suggestions for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin deletes suggestions" on suggestions for delete to app_member using (private.is_admin());

grant select, insert on suggestion_events to app_member;
create policy "admin reads the history of suggestions" on suggestion_events for select to app_member using (private.is_admin());
create policy "admin adds to the history of suggestions" on suggestion_events for insert to app_member with check (private.is_admin() and user_id = private.user_id());

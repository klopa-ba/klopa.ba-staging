-- Until when each Admin has read the comments of a suggestion.

create table suggestion_seen (
  user_id uuid not null references users (id) on delete cascade,
  suggestion_id uuid not null references suggestions (id) on delete cascade,
  seen_at timestamptz not null default clock_timestamp(),
  primary key (user_id, suggestion_id)
);
comment on table suggestion_seen is 'Until when an Admin has read the comments of a suggestion. Newer ones by others are unread.';
create index suggestion_seen_suggestion_id on suggestion_seen (suggestion_id);

alter table suggestion_seen enable row level security;
grant select, insert, update (seen_at) on suggestion_seen to app_member;
create policy "own mark" on suggestion_seen for select to app_member using (user_id = private.user_id() and private.is_admin());
create policy "admin sets the own mark" on suggestion_seen for insert to app_member with check (user_id = private.user_id() and private.is_admin());
create policy "admin moves the own mark" on suggestion_seen for update to app_member using (user_id = private.user_id()) with check (user_id = private.user_id() and private.is_admin());

-- What was written before this change counts as read, so nobody starts with a long list.
insert into suggestion_seen (user_id, suggestion_id) select a.user_id, s.id from platform_admins a cross join suggestions s;

-- Phase 3: reservations with name and phone number, tables on a floor plan, blocked times and blocked phone numbers.

-- ---------- One service can pause, for example on a busy evening ----------
alter table branches add column paused text[] not null default '{}' check (paused <@ array['reservations', 'tables', 'pickup', 'delivery']);
comment on column branches.paused is 'Services that the shop stopped for now. They stay published.';
grant select (paused) on branches to anon, authenticated;
grant update (paused) on branches to app_member;

-- Who works with reservations: owner, manager and waiter, not kitchen or driver.
create function private.hosts_branch(branch uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_admin() or exists (select 1 from public.branches b join public.memberships m on m.business_id = b.business_id
     join public.users u on u.id = m.user_id
     where b.id = branch and m.user_id = private.user_id() and (m.branch_id is null or m.branch_id = b.id) and m.role in ('owner', 'manager', 'waiter') and not u.disabled) $$;
revoke all on function private.hosts_branch from public;
grant execute on function private.hosts_branch to app_member;

-- ---------- Rules. A shop without a row has the default values ----------
create table booking_rules (
  branch_id uuid primary key references branches (id) on delete cascade,
  auto boolean not null default false,
  seats integer not null default 20 check (seats between 1 and 500),
  hold_minutes integer not null default 120 check (hold_minutes in (60, 90, 120, 150, 180, 240)),
  max_guests integer not null default 8 check (max_guests between 1 and 50),
  lead_minutes integer not null default 60 check (lead_minutes in (30, 60, 120, 240, 1440)),
  soon_minutes integer not null default 60 check (soon_minutes in (0, 15, 30, 45, 60, 90, 120)),
  grid_size integer not null default 10 check (grid_size in (5, 10, 20, 25)),
  check (max_guests <= seats)
);
comment on column booking_rules.auto is 'True: a reservation that fits at one table is confirmed at once.';
comment on column booking_rules.seats is 'Most guests with a reservation at the same time.';
comment on column booking_rules.soon_minutes is 'The floor plan shows a table as reserved this long before the guests come.';

-- ---------- Floor plan and tables ----------
create table floor_plans (
  branch_id uuid primary key references branches (id) on delete cascade,
  floors jsonb not null check (jsonb_typeof(floors) = 'array' and length(floors::text) <= 500000),
  revision integer not null default 1
);
comment on column floor_plans.floors is 'Floors with their sections and objects such as walls. The tables are in shop_tables.';
comment on column floor_plans.revision is 'Goes up with every saving, so two people cannot overwrite each other.';
create table shop_tables (
  branch_id uuid not null references branches (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,80}$'),
  floor_id text not null,
  area text not null check (length(area) between 1 and 80),
  name text not null check (length(name) between 1 and 8),
  seats integer not null check (seats between 1 and 30),
  reservable boolean not null default true,
  shape text not null check (shape in ('square', 'rect', 'round')),
  x double precision not null, y double precision not null, w double precision not null check (w > 0), h double precision not null check (h > 0), rot double precision not null default 0,
  position integer not null default 0,
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  removed boolean not null default false,
  primary key (branch_id, id)
);
create unique index shop_tables_name on shop_tables (branch_id, name) where not removed;
comment on column shop_tables.area is 'Name of the floor. Guests can ask for it.';
comment on column shop_tables.code is 'For the QR code of the table (phase 4).';
comment on column shop_tables.removed is 'Taken from the plan. The row stays, because old reservations point to it.';

-- ---------- Reservations ----------
create table bookings (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  at timestamptz not null,
  duration integer not null check (duration between 1 and 1440),
  guests integer not null check (guests between 1 and 60),
  name text not null check (length(name) between 1 and 80),
  phone text not null default '' check (length(phone) <= 20),
  phone_key text not null default '' check (phone_key ~ '^[0-9]*$'),
  note text not null default '' check (length(note) <= 120),
  area text not null default '' check (length(area) <= 80),
  status text not null check (status in ('pending', 'confirmed', 'seated', 'done', 'declined', 'cancelled', 'noshow')),
  source text not null check (source in ('guest', 'staff')),
  reason text check (reason in ('full', 'closed', 'other')),
  closed_by text check (closed_by in ('guest', 'shop')),
  seated_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  secret_hash text unique,
  unique (id, branch_id)
);
comment on column bookings.phone_key is 'Only the digits, always written in the same way, to find the same guest again.';
comment on column bookings.area is 'The floor that the guest asked for.';
comment on column bookings.secret_hash is 'The private link of the guest. Only a hash, so nobody can read the link from here.';
create index bookings_branch_at on bookings (branch_id, at);
create index bookings_phone_key on bookings (phone_key) where phone_key <> '';
create table booking_tables (
  booking_id uuid not null,
  branch_id uuid not null,
  table_id text not null,
  position integer not null default 0,
  primary key (booking_id, table_id),
  foreign key (booking_id, branch_id) references bookings (id, branch_id) on delete cascade,
  foreign key (branch_id, table_id) references shop_tables (branch_id, id) on delete cascade
);
create index booking_tables_table on booking_tables (branch_id, table_id);

create table booking_blocks (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (starts_at < ends_at)
);
comment on table booking_blocks is 'No reservations between these times, for example because of a private party.';
create index booking_blocks_branch_id on booking_blocks (branch_id, ends_at);

create table phone_blocks (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid references branches (id) on delete cascade,
  phone_key text not null check (phone_key ~ '^[0-9]{6,15}$'),
  name text not null default '' check (length(name) <= 80),
  note text not null default '' check (length(note) <= 160),
  reported_at timestamptz,
  user_id uuid not null references users (id),
  at timestamptz not null default now(),
  unique nulls not distinct (branch_id, phone_key)
);
comment on column phone_blocks.branch_id is 'Empty: blocked by Klopa in all shops.';
comment on column phone_blocks.reported_at is 'The shop asked Klopa to look at this number. Klopa decides about all shops.';
create index phone_blocks_user_id on phone_blocks (user_id);

-- ---------- Rights. Visitors get none: the server reserves for them after all checks ----------
alter table booking_rules enable row level security;
alter table floor_plans enable row level security;
alter table shop_tables enable row level security;
alter table bookings enable row level security;
alter table booking_tables enable row level security;
alter table booking_blocks enable row level security;
alter table phone_blocks enable row level security;

grant select, insert, update on booking_rules, floor_plans, shop_tables to app_member;
create policy "staff read rules" on booking_rules for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds rules" on booking_rules for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes rules" on booking_rules for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));
create policy "staff read the plan" on floor_plans for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds the plan" on floor_plans for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes the plan" on floor_plans for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));
create policy "staff read tables" on shop_tables for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds tables" on shop_tables for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes tables" on shop_tables for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));

grant select (id, branch_id, at, duration, guests, name, phone, phone_key, note, area, status, source, reason, closed_by, seated_at, completed_at, created_at, answered_at),
  insert (id, branch_id, at, duration, guests, name, phone, phone_key, note, area, status, source, seated_at, answered_at),
  update (at, duration, guests, name, phone, phone_key, note, status, reason, closed_by, seated_at, completed_at, answered_at) on bookings to app_member;
create policy "hosts read reservations" on bookings for select to app_member using (private.hosts_branch(branch_id));
create policy "hosts add reservations" on bookings for insert to app_member with check (private.hosts_branch(branch_id) and source = 'staff');
create policy "hosts change reservations" on bookings for update to app_member using (private.hosts_branch(branch_id)) with check (private.hosts_branch(branch_id));
grant select, insert, delete on booking_tables to app_member;
create policy "hosts read chosen tables" on booking_tables for select to app_member using (private.hosts_branch(branch_id));
create policy "hosts choose tables" on booking_tables for insert to app_member with check (private.hosts_branch(branch_id));
create policy "hosts free tables" on booking_tables for delete to app_member using (private.hosts_branch(branch_id));

grant select, insert, delete on booking_blocks to app_member;
create policy "staff read blocked times" on booking_blocks for select to app_member using (private.sees_branch(branch_id));
create policy "manager blocks a time" on booking_blocks for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager frees a time" on booking_blocks for delete to app_member using (private.manages_branch(branch_id));

grant select, insert, update (reported_at), delete on phone_blocks to app_member;
create policy "manager reads blocked numbers" on phone_blocks for select to app_member using (private.is_admin() or (branch_id is not null and private.manages_branch(branch_id)));
create policy "manager blocks a number" on phone_blocks for insert to app_member
  with check (user_id = private.user_id() and (private.is_admin() or (branch_id is not null and private.manages_branch(branch_id))));
create policy "manager reports a number" on phone_blocks for update to app_member
  using (private.is_admin() or (branch_id is not null and private.manages_branch(branch_id))) with check (private.is_admin() or (branch_id is not null and private.manages_branch(branch_id)));
create policy "manager unblocks a number" on phone_blocks for delete to app_member using (private.is_admin() or (branch_id is not null and private.manages_branch(branch_id)));

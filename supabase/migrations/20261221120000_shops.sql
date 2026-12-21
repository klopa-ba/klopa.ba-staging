-- Phase 0: towns, business types, businesses and their branches.
-- A business is the owner's company. A branch is one shop. One business can have several branches.

-- New tables are closed for everybody until a migration opens them.
alter default privileges in schema public revoke all on tables from anon, authenticated;

create table cities (
  id text primary key,
  name text not null,
  position integer not null default 0,
  active boolean not null default true
);

create table business_types (
  id text primary key,
  name_bs text not null,
  name_en text not null,
  position integer not null default 0,
  active boolean not null default true
);

create table businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id),
  city_id text not null references cities (id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) >= 2),
  description_bs text not null default '',
  description_en text not null default '',
  address text not null,
  phone text not null,
  logo_text text not null default '',
  color text not null default '#cf3a1f' check (color ~ '^#[0-9a-f]{6}$'),
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended', 'rejected')),
  listed boolean not null default true,
  created_at timestamptz not null default now()
);
comment on column branches.slug is 'Part of the web address. Printed in QR codes, so it must not change later.';
comment on column branches.listed is 'False: opens only by its link or QR code, and is not on the marketplace.';
create index branches_business_id on branches (business_id);
create index branches_city_id on branches (city_id);

create table branch_types (
  branch_id uuid not null references branches (id) on delete cascade,
  type_id text not null references business_types (id),
  primary key (branch_id, type_id)
);

create table branch_services (
  branch_id uuid not null references branches (id) on delete cascade,
  service text not null check (service in ('menu', 'reservations', 'tables', 'pickup', 'delivery')),
  paused boolean not null default false,
  primary key (branch_id, service)
);

alter table cities enable row level security;
alter table business_types enable row level security;
alter table businesses enable row level security;
alter table branches enable row level security;
alter table branch_types enable row level security;
alter table branch_services enable row level security;

-- Visitors: read only, and only active shops. Businesses stay closed.
grant select on cities, business_types, branch_types, branch_services to anon, authenticated;
-- business_id is left out: visitors do not need to know which shops have the same owner.
grant select (id, city_id, slug, name, description_bs, description_en, address, phone, logo_text, color, status, listed)
  on branches to anon, authenticated;

create policy "everybody reads active towns" on cities for select to anon, authenticated using (active);
create policy "everybody reads active types" on business_types for select to anon, authenticated using (active);
create policy "everybody reads active shops" on branches for select to anon, authenticated using (status = 'active');
create policy "everybody reads types of active shops" on branch_types for select to anon, authenticated
  using (exists (select 1 from branches b where b.id = branch_id and b.status = 'active'));
create policy "everybody reads services of active shops" on branch_services for select to anon, authenticated
  using (exists (select 1 from branches b where b.id = branch_id and b.status = 'active'));

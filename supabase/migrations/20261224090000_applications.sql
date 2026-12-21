-- Phase 2: a new shop applies with a form on the guest website. Nothing else exists until Admin approves it.

create table applications (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'new' check (status in ('new', 'accepted', 'rejected')),
  name text not null check (length(trim(name)) between 2 and 60),
  owner text not null check (length(trim(owner)) between 2 and 60),
  company text not null default '' check (length(company) <= 80),
  phone text not null check (length(phone) <= 20),
  address text not null check (length(address) <= 100),
  city_id text not null references cities (id),
  description text not null default '' check (length(description) <= 300),
  types text[] not null check (cardinality(types) between 1 and 5),
  services text[] not null check (cardinality(services) >= 1 and services <@ array['menu', 'reservations', 'tables', 'pickup', 'delivery']),
  listed boolean not null default true,
  branch_id uuid references branches (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
comment on table applications is 'Written only by the server, because everybody on the internet can send the form.';
comment on column applications.branch_id is 'The shop that Admin made from it.';
-- Sending the same form twice makes one application.
create unique index applications_open on applications (lower(name), phone) where status = 'new';
create index applications_city_id on applications (city_id);
create index applications_branch_id on applications (branch_id);

-- Contact data of people: only for Admin.
alter table applications enable row level security;
grant select, delete, update (status, branch_id, decided_at) on applications to app_member;
create policy "admin reads applications" on applications for select to app_member using (private.is_admin());
create policy "admin decides on applications" on applications for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin deletes decided applications" on applications for delete to app_member using (private.is_admin() and status <> 'new');

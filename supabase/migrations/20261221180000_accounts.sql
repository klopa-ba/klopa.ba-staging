-- Phase 1: accounts, roles and the activity log.

-- ---------- Sign-in (used by the library Better Auth). Closed for everybody except the server. ----------
create table users (
  id uuid primary key,
  name text not null,
  email text not null unique,
  email_verified boolean not null default false,
  image text,
  username text unique,
  display_username text,
  two_factor_enabled boolean default false,
  disabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column users.email is 'Shop accounts have no email: username@accounts.invalid';
comment on column users.disabled is 'Turned off by the owner. The person is signed out and cannot sign in.';

create table sessions (
  id uuid primary key,
  token text not null unique,
  user_id uuid not null references users (id) on delete cascade,
  expires_at timestamptz not null,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sessions_user_id on sessions (user_id);

create table credentials (
  id uuid primary key,
  account_id text not null,
  provider_id text not null,
  user_id uuid not null references users (id) on delete cascade,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, account_id)
);
comment on column credentials.password is 'Only a scrypt hash. Nobody can read the password from it.';
create index credentials_user_id on credentials (user_id);

create table verifications (
  id uuid primary key,
  identifier text not null,
  value text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index verifications_identifier on verifications (identifier);

create table two_factors (
  id uuid primary key,
  user_id uuid not null references users (id) on delete cascade,
  secret text not null,
  backup_codes text not null,
  verified boolean,
  failed_verification_count integer,
  locked_until timestamptz
);
create index two_factors_user_id on two_factors (user_id);

create table rate_limits (
  key text primary key,
  count integer not null,
  until timestamptz not null
);

-- ---------- Who may do what ----------
create table platform_admins (
  user_id uuid primary key references users (id) on delete cascade
);

alter table branches add unique (id, business_id);

create table memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  business_id uuid not null references businesses (id),
  branch_id uuid,
  role text not null check (role in ('owner', 'manager', 'waiter', 'kitchen', 'driver')),
  created_at timestamptz not null default now(),
  -- The shop must belong to the same business.
  foreign key (branch_id, business_id) references branches (id, business_id),
  -- An owner has the whole business. Everybody else has one row for each shop.
  check ((role = 'owner') = (branch_id is null)),
  unique (user_id, branch_id)
);
create unique index memberships_owner on memberships (user_id, business_id) where role = 'owner';
create index memberships_business_id on memberships (business_id);

create table audit_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  user_id uuid not null references users (id),
  business_id uuid references businesses (id),
  action text not null,
  details jsonb not null default '{}'
);
comment on table audit_log is 'Rows are only added, never changed.';
create index audit_log_business_id on audit_log (business_id, at desc);

-- ---------- Signed-in people work with this role, so PostgreSQL shows them only their own rows ----------
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_member') then create role app_member nologin; end if;
end $$;
grant app_member to current_user;
grant usage on schema public to app_member;

create schema private;
revoke all on schema private from public;
grant usage on schema private to app_member;

-- The server sets app.user_id at the start of every request.
create function private.user_id() returns uuid language sql stable set search_path = '' as
$$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.platform_admins a join public.users u on u.id = a.user_id
     where a.user_id = private.user_id() and not u.disabled) $$;

create function private.is_owner(business uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.memberships m join public.users u on u.id = m.user_id
     where m.user_id = private.user_id() and m.business_id = business and m.role = 'owner' and not u.disabled) $$;

create function private.sees_branch(branch uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_admin() or exists (select 1 from public.branches b join public.memberships m on m.business_id = b.business_id
     join public.users u on u.id = m.user_id
     where b.id = branch and m.user_id = private.user_id() and (m.branch_id is null or m.branch_id = b.id) and not u.disabled) $$;

create function private.sees_business(business uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_admin() or exists (select 1 from public.memberships m join public.users u on u.id = m.user_id
     where m.business_id = business and m.user_id = private.user_id() and not u.disabled) $$;

-- Staff accounts of my business: not other owners, not Admin, and nobody who also works in another business.
create function private.manages_user(person uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.memberships m where m.user_id = person)
     and not exists (select 1 from public.memberships m where m.user_id = person and (m.role = 'owner' or not private.is_owner(m.business_id)))
     and not exists (select 1 from public.platform_admins a where a.user_id = person) $$;

-- An owner cannot pull in somebody else's staff, another owner or Admin.
create function private.may_join(person uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select not exists (select 1 from public.memberships m where m.user_id = person and (m.role = 'owner' or not private.is_owner(m.business_id)))
     and not exists (select 1 from public.platform_admins a where a.user_id = person) $$;

create function private.sees_user(person uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select person = private.user_id() or private.is_admin()
     or exists (select 1 from public.memberships m where m.user_id = person and private.is_owner(m.business_id)) $$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to app_member;

alter table users enable row level security;
alter table sessions enable row level security;
alter table credentials enable row level security;
alter table verifications enable row level security;
alter table two_factors enable row level security;
alter table rate_limits enable row level security;
alter table platform_admins enable row level security;
alter table memberships enable row level security;
alter table audit_log enable row level security;

grant select on cities, business_types, businesses, branches, branch_types, branch_services, memberships, audit_log to app_member;
grant select (id, name, username, disabled, created_at) on users to app_member;
grant select on platform_admins to app_member;

create policy "members read towns" on cities for select to app_member using (true);
create policy "members read types" on business_types for select to app_member using (true);
create policy "members read their business" on businesses for select to app_member using (private.sees_business(id));
create policy "members read their shops" on branches for select to app_member using (private.sees_branch(id));
create policy "members read types of their shops" on branch_types for select to app_member using (private.sees_branch(branch_id));
create policy "members read services of their shops" on branch_services for select to app_member using (private.sees_branch(branch_id));
create policy "own admin right" on platform_admins for select to app_member using (user_id = private.user_id() and private.is_admin());

create policy "read own and managed accounts" on users for select to app_member using (private.sees_user(id));
grant update (name, disabled, updated_at) on users to app_member;
create policy "owner changes staff accounts" on users for update to app_member
  using (private.manages_user(id)) with check (private.manages_user(id));

create policy "read own and staff roles" on memberships for select to app_member
  using (private.is_admin() or user_id = private.user_id() or private.is_owner(business_id));
grant insert (user_id, business_id, branch_id, role), delete on memberships to app_member;
create policy "owner gives staff roles" on memberships for insert to app_member
  with check (role <> 'owner' and private.is_owner(business_id) and private.may_join(user_id));
create policy "owner takes staff roles" on memberships for delete to app_member
  using (role <> 'owner' and private.is_owner(business_id));

create policy "owner and admin read the log" on audit_log for select to app_member
  using (private.is_admin() or private.is_owner(business_id));
grant insert (user_id, business_id, action, details) on audit_log to app_member;
create policy "write only in own name" on audit_log for insert to app_member
  with check (user_id = private.user_id() and (private.is_admin() or private.sees_business(business_id)));

-- The Admin pages of phase 2: rules of the platform, lists, contact data and notes about a shop, requests for services.

-- ---------- Rules and switches: always exactly one row ----------
create table platform_settings (
  id boolean primary key default true check (id),
  radius_km integer not null default 8 check (radius_km between 1 and 50),
  late_minutes integer not null default 20 check (late_minutes between 5 and 120),
  no_show_limit integer not null default 3 check (no_show_limit between 1 and 20),
  approve_new boolean not null default true,
  english boolean not null default true,
  filters_off text[] not null default '{}' check (filters_off <@ array['open', 'vegetarian', 'vegan', 'gluten_free'])
);
comment on column platform_settings.approve_new is 'False: a shop that Admin makes is active at once.';
comment on column platform_settings.filters_off is 'Filters of the home page that guests do not see.';
insert into platform_settings default values;
alter table platform_settings enable row level security;
grant select (id, english, filters_off) on platform_settings to anon, authenticated;
grant select, update on platform_settings to app_member;
create policy "everybody reads the public switches" on platform_settings for select to anon, authenticated using (true);
create policy "members read the rules" on platform_settings for select to app_member using (true);
create policy "admin changes the rules" on platform_settings for update to app_member using (private.is_admin()) with check (private.is_admin());

-- ---------- Lists: Admin changes towns, business types and food groups ----------
grant insert, update, delete on cities, business_types, food_types to app_member;
create policy "admin adds towns" on cities for insert to app_member with check (private.is_admin());
create policy "admin changes towns" on cities for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin deletes towns" on cities for delete to app_member using (private.is_admin());
create policy "admin adds business types" on business_types for insert to app_member with check (private.is_admin());
create policy "admin changes business types" on business_types for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin deletes business types" on business_types for delete to app_member using (private.is_admin());
create policy "admin adds food types" on food_types for insert to app_member with check (private.is_admin());
create policy "admin changes food types" on food_types for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin deletes food types" on food_types for delete to app_member using (private.is_admin());

-- A hidden town is not offered any more, but the link and QR code of a shop there must still open.
drop policy "everybody reads active towns" on cities;
create policy "everybody reads active towns and towns of active shops" on cities for select to anon, authenticated
  using (active or exists (select 1 from branches b where b.city_id = cities.id and b.status = 'active'));

-- ---------- What only Klopa knows about a shop ----------
create table shop_crm (
  branch_id uuid primary key references branches (id) on delete cascade,
  person text not null default '' check (length(person) <= 60),
  email text not null default '' check (length(email) <= 120),
  company text not null default '' check (length(company) <= 80),
  address text not null default '' check (length(address) <= 100),
  jib text not null default '' check (jib ~ '^([0-9]{13})?$'),
  vat_no text not null default '' check (vat_no ~ '^([0-9]{12})?$'),
  remind_on date,
  remind_text text not null default '' check (length(remind_text) <= 160)
);
comment on table shop_crm is 'Contact, billing details and reminder. Neither guests nor the shop see it.';
create table shop_notes (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  kind text not null check (kind in ('call', 'email', 'visit', 'note')),
  text text not null check (length(text) between 1 and 400),
  user_id uuid not null references users (id),
  at timestamptz not null default now()
);
create index shop_notes_branch_id on shop_notes (branch_id, at desc);
create index shop_notes_user_id on shop_notes (user_id);
alter table shop_crm enable row level security;
alter table shop_notes enable row level security;
grant select, insert, update on shop_crm to app_member;
grant select, insert, delete on shop_notes to app_member;
create policy "only admin reads contacts" on shop_crm for select to app_member using (private.is_admin());
create policy "only admin adds contacts" on shop_crm for insert to app_member with check (private.is_admin());
create policy "only admin changes contacts" on shop_crm for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "only admin reads notes" on shop_notes for select to app_member using (private.is_admin());
create policy "only admin adds notes" on shop_notes for insert to app_member with check (private.is_admin() and user_id = private.user_id());
create policy "only admin deletes notes" on shop_notes for delete to app_member using (private.is_admin());

-- ---------- Services: the shop asks, Admin publishes, and both see the history ----------
create table service_requests (
  branch_id uuid primary key references branches (id) on delete cascade,
  services text[] not null check (cardinality(services) >= 1 and services <@ array['menu', 'reservations', 'tables', 'pickup', 'delivery']),
  listed boolean not null,
  user_id uuid not null references users (id),
  at timestamptz not null default now()
);
create index service_requests_user_id on service_requests (user_id);
create table service_history (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  at timestamptz not null default now(),
  services_before text[] not null,
  listed_before boolean not null,
  services text[] not null,
  listed boolean not null
);
comment on table service_history is 'Rows are only added, never changed.';
create index service_history_branch_id on service_history (branch_id, at desc);
alter table service_requests enable row level security;
alter table service_history enable row level security;
grant select, insert, update, delete on service_requests to app_member;
grant select, insert on service_history to app_member;
create policy "staff see the request" on service_requests for select to app_member using (private.sees_branch(branch_id));
create policy "manager asks for services" on service_requests for insert to app_member with check (private.manages_branch(branch_id) and user_id = private.user_id());
create policy "manager changes the request" on service_requests for update to app_member
  using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id) and user_id = private.user_id());
create policy "admin closes the request" on service_requests for delete to app_member using (private.is_admin());
create policy "staff see the history" on service_history for select to app_member using (private.sees_branch(branch_id));
create policy "admin writes the history" on service_history for insert to app_member with check (private.is_admin());

-- ---------- Town and look of a shop: only Admin ----------
create function private.set_shop_look(branch uuid, town text, logo text, logo_color text, cover text) returns boolean language sql volatile security definer set search_path = '' as
$$ with done as (update public.branches set city_id = town, logo_text = logo, color = logo_color, cover_color = cover where id = branch and private.is_admin() returning 1)
   select exists (select 1 from done) $$;
revoke all on function private.set_shop_look from public;
grant execute on function private.set_shop_look to app_member;

-- ---------- The activity also knows the shop, not only the business ----------
alter table audit_log add column branch_id uuid, add foreign key (branch_id, business_id) references branches (id, business_id);
create index audit_log_branch_id on audit_log (branch_id, at desc);
grant insert (branch_id) on audit_log to app_member;
drop policy "write only in own name" on audit_log;
create policy "write only in own name" on audit_log for insert to app_member
  with check (user_id = private.user_id() and (private.is_admin() or private.sees_business(business_id)) and (branch_id is null or private.sees_branch(branch_id)));
-- Older lines: known for sure only when the business has one shop.
update audit_log l set branch_id = b.id from branches b
  where b.business_id = l.business_id and (l.action like 'shop\_%' or l.action like 'menu\_%' or l.action like 'dish\_%' or l.action like 'photo\_%')
  and not exists (select 1 from branches o where o.business_id = b.business_id and o.id <> b.id);

-- ---------- When each Admin last opened the notifications ----------
create table admin_seen (
  user_id uuid primary key references users (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table admin_seen enable row level security;
grant select, insert, update on admin_seen to app_member;
create policy "own mark" on admin_seen for select to app_member using (user_id = private.user_id() and private.is_admin());
create policy "admin sets the own mark" on admin_seen for insert to app_member with check (user_id = private.user_id() and private.is_admin());
create policy "admin moves the own mark" on admin_seen for update to app_member using (user_id = private.user_id()) with check (user_id = private.user_id() and private.is_admin());

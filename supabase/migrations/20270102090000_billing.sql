-- Phase 7: what shops pay to Klopa. Packages, single services, free months, requests and invoices. All amounts are in feninga, without VAT.
-- Days are days in Sarajevo. The rules are in src/core/billing.ts.

-- ---------- Klopa's own company and the price list ----------
create table billing_settings (
  id boolean primary key default true check (id),
  name text not null default 'Klopa' check (length(trim(name)) between 2 and 80),
  address text not null default '' check (length(address) <= 100),
  jib text not null default '' check (jib ~ '^([0-9]{13})?$'),
  vat_no text not null default '' check (vat_no ~ '^([0-9]{12})?$'),
  account text not null default '' check (length(account) <= 40),
  bank text not null default '' check (length(bank) <= 60),
  email text not null default '' check (length(email) <= 120),
  due_days integer not null default 15 check (due_days between 1 and 90),
  vat_on boolean not null default false,
  vat_rate integer not null default 17 check (vat_rate between 0 and 100),
  free_months integer not null default 3 check (free_months between 0 and 24)
);
comment on table billing_settings is 'One row: the company that sends the invoices, VAT, and how many months a new shop has for free.';
insert into billing_settings default values;

create table packages (
  id text primary key check (id ~ '^[a-z]{2,20}$'),
  name_bs text not null check (length(trim(name_bs)) between 2 and 40),
  name_en text not null default '' check (length(name_en) <= 40),
  price integer not null check (price between 0 and 999999),
  services text[] not null check ('menu' = any (services) and services <@ array['menu', 'languages', 'orders', 'tables', 'reservations', 'loyalty', 'campaigns', 'reviews', 'reports']),
  position integer not null
);
comment on column packages.price is 'For new subscriptions. A shop that already pays keeps the price in its own line.';
comment on column packages.services is 'A change counts at once for every shop with this package.';
insert into packages (id, name_bs, name_en, price, services, position) values
  ('start', 'Start', 'Start', 1700, '{menu,languages}', 1),
  ('sales', 'Prodaja', 'Sales', 5900, '{menu,languages,orders,tables,reservations}', 2),
  ('all', 'Sve', 'Everything', 9900, '{menu,languages,orders,tables,reservations,loyalty,campaigns,reviews,reports}', 3);

create table service_prices (
  service text primary key check (service in ('menu', 'languages', 'orders', 'tables', 'reservations', 'loyalty', 'campaigns', 'reviews', 'reports')),
  price integer not null check (price between 0 and 999999)
);
comment on table service_prices is 'Price per month of one service alone. "orders" is pickup and delivery together.';
insert into service_prices (service, price) values
  ('menu', 900), ('languages', 900), ('orders', 2500), ('tables', 1900), ('reservations', 1200), ('loyalty', 1500), ('campaigns', 1200), ('reviews', 1200), ('reports', 1200);

-- ---------- What one shop pays for ----------
create table subscription_lines (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  package text references packages (id),
  service text references service_prices (service),
  price integer not null check (price between 0 and 999999),
  from_day date not null,
  to_day date check (to_day > from_day),
  stopped boolean not null default false,
  created_at timestamptz not null default now(),
  check (num_nonnulls(package, service) = 1)
);
comment on table subscription_lines is 'One package or one single service, with its own price. Old lines stay, because earlier months are calculated from them.';
comment on column subscription_lines.to_day is 'The first day that is not paid any more. Empty: it goes on.';
comment on column subscription_lines.stopped is 'It ended because Klopa suspended the shop. It goes on when the shop is active again.';
create index subscription_lines_branch_id on subscription_lines (branch_id, from_day);
create index subscription_lines_package on subscription_lines (package);
create index subscription_lines_service on subscription_lines (service);

create table shop_billing (
  branch_id uuid primary key references branches (id) on delete cascade,
  free_until date,
  functions_off text[] not null default '{}' check (functions_off <@ array['daily', 'languages', 'cash'])
);
comment on column shop_billing.free_until is 'The last free day. Without a row there is no free period.';
comment on column shop_billing.functions_off is 'Functions that Admin switched off although they are paid.';

create table plan_requests (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  kind text not null check (kind in ('package', 'on', 'off', 'function')),
  ref text not null check (length(ref) <= 20),
  user_id uuid not null references users (id),
  at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  answered_at timestamptz,
  check ((status = 'pending') = (answered_at is null))
);
comment on table plan_requests is 'The owner asks for another package, a service more or less, or for a paid function that is off. Nothing changes until Admin approves.';
create unique index plan_requests_one_waiting on plan_requests (branch_id, kind, ref) where status = 'pending';
create index plan_requests_branch_id on plan_requests (branch_id, at desc);
create index plan_requests_user_id on plan_requests (user_id);

-- The package that the shop wants together with its services. Null: a request from before, or from somebody who does not see prices.
alter table service_requests add column package text check (package = '' or package ~ '^[a-z]{2,20}$');

-- ---------- Invoices ----------
create table invoices (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id),
  month text not null check (month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid')),
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  year integer,
  number integer check (number > 0),
  sent_at timestamptz,
  sent_on date,
  due_on date,
  paid_on date,
  vat_rate integer check (vat_rate between 0 and 100),
  net integer check (net >= 0),
  vat integer check (vat >= 0),
  total integer check (total = net + vat),
  seller jsonb,
  buyer jsonb,
  created_at timestamptz not null default now(),
  unique (branch_id, month),
  unique (year, number),
  check (case when status = 'draft' then num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0
    else num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0 end),
  check ((status = 'paid') = (paid_on is not null))
);
comment on table invoices is 'One for each shop and month. A draft has only lines. Sending adds the number, the days, the amounts and both companies, and then nothing of it changes any more. Not a fiscal receipt.';
comment on column invoices.number is 'Counts from 1 in every year, without gaps. Shown as 001/2026.';

-- Also a mistake in the program cannot change an invoice that was sent.
create function private.keep_invoice() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'draft' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' or new.status = 'draft' or (to_jsonb(new) - array['status', 'paid_on']) <> (to_jsonb(old) - array['status', 'paid_on']) then
    raise exception 'an invoice that was sent cannot be changed' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.keep_invoice from public;
create trigger keep_invoice before update or delete on invoices for each row execute function private.keep_invoice();

-- ---------- Shops that already exist: they pay for what they use, at list prices, from the day they came ----------
-- The invented test shops get theirs from supabase/seed-billing.sql.
insert into subscription_lines (branch_id, service, price, from_day)
select b.id, p.service, p.price, (b.created_at at time zone 'Europe/Sarajevo')::date from branches b join service_prices p on
  (p.service = 'menu' and exists (select 1 from branch_services s where s.branch_id = b.id and s.service <> 'reservations'))
  or (p.service = 'orders' and exists (select 1 from branch_services s where s.branch_id = b.id and s.service in ('pickup', 'delivery')))
  or (p.service in ('tables', 'reservations') and exists (select 1 from branch_services s where s.branch_id = b.id and s.service = p.service))
  or (p.service = 'languages' and b.languages <> '{}')
where b.id::text not like '00000000-0000-4000-8000-%';
insert into shop_billing (branch_id, free_until)
select id, ((created_at at time zone 'Europe/Sarajevo') + interval '3 months')::date from branches where status in ('active', 'suspended') and id::text not like '00000000-0000-4000-8000-%';

-- ---------- Rights ----------
-- Only the owner and Admin see what a shop pays. Managers and waiters do not.
create function private.pays_for(branch uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_admin() or exists (select 1 from public.branches b where b.id = branch and private.is_owner(b.business_id)) $$;

-- Is a function of the shop paid and switched on? Guests get only yes or no.
create function private.has_function(branch uuid, name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.shop_billing x where x.branch_id = branch and name = any (x.functions_off))
    and (name = 'cash' or exists (select 1 from public.subscription_lines l left join public.packages p on p.id = l.package
      where l.branch_id = branch and l.from_day <= (now() at time zone 'Europe/Sarajevo')::date and (l.to_day is null or l.to_day > (now() at time zone 'Europe/Sarajevo')::date)
        and case name when 'daily' then 'menu' else name end = any (coalesce(p.services, array[l.service]))))
$$;
revoke all on function private.pays_for, private.has_function from public;
grant execute on function private.pays_for, private.has_function to app_member;
grant usage on schema private to anon, authenticated;
grant execute on function private.has_function to anon, authenticated;
create policy "daily offer only when it is on" on dishes as restrictive for select to anon, authenticated using (weekdays is null or private.has_function(branch_id, 'daily'));

alter table billing_settings enable row level security;
alter table packages enable row level security;
alter table service_prices enable row level security;
alter table subscription_lines enable row level security;
alter table shop_billing enable row level security;
alter table plan_requests enable row level security;
alter table invoices enable row level security;

-- The registration form shows the lowest price and the free months.
grant select on packages to anon, authenticated;
grant select (free_months) on billing_settings to anon, authenticated;
create policy "everybody reads packages" on packages for select to anon, authenticated, app_member using (true);
create policy "everybody reads the free months" on billing_settings for select to anon, authenticated using (true);

grant select, update on billing_settings, packages, service_prices to app_member;
create policy "owners and admin read Klopa's company" on billing_settings for select to app_member
  using (private.is_admin() or exists (select 1 from memberships m where m.user_id = private.user_id() and m.role = 'owner'));
create policy "admin changes Klopa's company" on billing_settings for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin changes packages" on packages for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "staff read prices of services" on service_prices for select to app_member using (true);
create policy "admin changes prices of services" on service_prices for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select, insert, update, delete on subscription_lines to app_member;
create policy "owner and admin read the subscription" on subscription_lines for select to app_member using (private.pays_for(branch_id));
create policy "admin adds to the subscription" on subscription_lines for insert to app_member with check (private.is_admin());
create policy "admin changes the subscription" on subscription_lines for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin takes from the subscription" on subscription_lines for delete to app_member using (private.is_admin());

grant select, insert, update on shop_billing to app_member;
create policy "owner and admin read the free period" on shop_billing for select to app_member using (private.pays_for(branch_id));
create policy "admin sets the free period" on shop_billing for insert to app_member with check (private.is_admin());
create policy "admin changes the free period" on shop_billing for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select on plan_requests to app_member;
grant insert (branch_id, kind, ref, user_id) on plan_requests to app_member;
grant update (status, answered_at) on plan_requests to app_member;
create policy "owner and admin read requests" on plan_requests for select to app_member using (private.pays_for(branch_id));
create policy "owner asks" on plan_requests for insert to app_member
  with check (user_id = private.user_id() and exists (select 1 from branches b where b.id = branch_id and private.is_owner(b.business_id)));
create policy "admin answers" on plan_requests for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select, insert, update, delete on invoices to app_member;
create policy "owner reads invoices that were sent, admin all" on invoices for select to app_member using (private.is_admin() or (status <> 'draft' and private.pays_for(branch_id)));
create policy "admin prepares invoices" on invoices for insert to app_member with check (private.is_admin());
create policy "admin changes invoices" on invoices for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin deletes drafts" on invoices for delete to app_member using (private.is_admin() and status = 'draft');

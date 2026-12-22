-- Invented subscriptions of the test shops. Runs once: on a new database, and on one from phase 6.
-- Counted from today, so there is always a finished month that is ready for invoices.
with x as (select date_trunc('month', now() at time zone 'Europe/Sarajevo')::date as month, (now() at time zone 'Europe/Sarajevo')::date as today)
insert into subscription_lines (branch_id, package, service, price, from_day)
select v.branch::uuid, v.package, v.service, v.price, (x.month - make_interval(months => v.months))::date + v.days from x, (values
  ('00000000-0000-4000-8000-000000000101', 'sales', null, 5900, 2, 0),
  ('00000000-0000-4000-8000-000000000102', null, 'menu', 900, 2, 9), ('00000000-0000-4000-8000-000000000102', null, 'tables', 1900, 2, 9),
  ('00000000-0000-4000-8000-000000000103', null, 'menu', 900, 2, 0), ('00000000-0000-4000-8000-000000000103', null, 'orders', 2000, 2, 0), -- an agreed price
  ('00000000-0000-4000-8000-000000000104', 'start', null, 1700, 2, 4), ('00000000-0000-4000-8000-000000000104', null, 'reservations', 1200, 1, 10),
  ('00000000-0000-4000-8000-000000000105', null, 'menu', 900, 1, 0), ('00000000-0000-4000-8000-000000000105', null, 'reservations', 1200, 1, 0)
) as v (branch, package, service, price, months, days) where exists (select 1 from branches b where b.id = v.branch::uuid);

with x as (select date_trunc('month', now() at time zone 'Europe/Sarajevo')::date as month, (now() at time zone 'Europe/Sarajevo')::date as today)
insert into shop_billing (branch_id, free_until)
select v.branch::uuid, v.day from x cross join lateral (values
  ('00000000-0000-4000-8000-000000000101', (x.month - interval '1 month')::date - 1),  -- the whole last month is paid
  ('00000000-0000-4000-8000-000000000102', (x.month - interval '1 month')::date + 14), -- free until the 15th of the last month
  ('00000000-0000-4000-8000-000000000103', null),
  ('00000000-0000-4000-8000-000000000104', (x.month - interval '1 month')::date - 1),
  ('00000000-0000-4000-8000-000000000105', x.today + 10)                               -- ends soon
) as v (branch, day) where exists (select 1 from branches b where b.id = v.branch::uuid) on conflict do nothing;

-- Services that a test shop uses and that are not in the list above, because somebody changed them while testing.
insert into subscription_lines (branch_id, service, price, from_day)
select b.id, p.service, p.price, (now() at time zone 'Europe/Sarajevo')::date from branches b join service_prices p on
  (p.service = 'menu' and exists (select 1 from branch_services s where s.branch_id = b.id and s.service <> 'reservations'))
  or (p.service = 'orders' and exists (select 1 from branch_services s where s.branch_id = b.id and s.service in ('pickup', 'delivery')))
  or (p.service in ('tables', 'reservations') and exists (select 1 from branch_services s where s.branch_id = b.id and s.service = p.service))
  or (p.service = 'languages' and b.languages <> '{}')
where b.id::text like '00000000-0000-4000-8000-%' and not exists (select 1 from subscription_lines l left join packages k on k.id = l.package where l.branch_id = b.id and p.service = any (coalesce(k.services, array[l.service])));

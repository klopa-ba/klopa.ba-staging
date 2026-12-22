-- Phase 8, part 2: promo codes of the shops and the message on their page.
-- The shop pays for its own discount. The server checks every code again when an order is sent (src/server/codes.ts).

create table promo_codes (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9ČĆŠŽĐ]{3,20}$'),
  kind text not null check (kind in ('percent', 'amount', 'delivery')),
  value integer not null default 0,
  most integer check (most > 0),
  min_order integer not null default 0 check (min_order >= 0),
  place text not null default 'online' check (place in ('online', 'venue', 'both')),
  until date,
  uses_limit integer check (uses_limit > 0),
  once boolean not null default true,
  shown boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (branch_id, code),
  check (case kind when 'delivery' then value = 0 and place = 'online' when 'percent' then value between 1 and 10000 else value > 0 and min_order >= value end),
  check (most is null or kind = 'percent')
);
comment on table promo_codes is 'Each shop makes its own codes and pays for the discount.';
comment on column promo_codes.value is 'For "amount" in feninga, for "percent" in hundredths of a percent (1000 is 10 %).';
comment on column promo_codes.most is 'The greatest discount of a percentage, in feninga.';
comment on column promo_codes.place is '"online": delivery and pickup. "venue": orders from a table.';
comment on column promo_codes.until is 'The last day on which it works.';
comment on column promo_codes.shown is 'On the page of the shop. Otherwise only people who got it from the shop know it.';

create table shop_notices (
  branch_id uuid primary key references branches (id) on delete cascade,
  text_bs text not null default '' check (length(text_bs) <= 120),
  text_en text not null default '' check (length(text_en) <= 120),
  place text not null default 'both' check (place in ('online', 'venue', 'both'))
);
comment on table shop_notices is 'One short message above the menu of a shop.';

alter table orders
  add column code text not null default '',
  add column code_cut integer not null default 0 check (code_cut >= 0),
  add constraint orders_code check (code <> '' or code_cut = 0);
comment on column orders.code is 'The promo code as it was written then. The code itself may be deleted later.';
comment on column orders.code_cut is 'The discount in feninga, already taken off "total". Zero for free delivery, where "fee" is zero.';
create index orders_code_used on orders (branch_id, code) where code <> '';

/* How often a code was used. Orders that were refused or cancelled do not count. */
create function private.code_uses(branch uuid, wanted text) returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.orders o where o.branch_id = branch and o.code = wanted and o.code <> '' and o.status not in ('rejected', 'cancelled')
$$;
revoke execute on function private.code_uses from public;
grant execute on function private.code_uses to anon, authenticated, app_member;

-- ---------- The function can be switched off ----------
alter table shop_billing drop constraint shop_billing_functions_off_check,
  add constraint shop_billing_functions_off_check check (functions_off <@ array['daily', 'languages', 'cash', 'google', 'promotions']);

-- As before. "promotions" belongs to the paid service "campaigns".
create or replace function private.has_function(branch uuid, name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.shop_billing x where x.branch_id = branch and name = any (x.functions_off))
    and (name = 'cash' or exists (select 1 from public.subscription_lines l left join public.packages p on p.id = l.package
      where l.branch_id = branch and l.from_day <= (now() at time zone 'Europe/Sarajevo')::date and (l.to_day is null or l.to_day > (now() at time zone 'Europe/Sarajevo')::date)
        and case name when 'daily' then 'menu' when 'google' then 'reviews' when 'promotions' then 'campaigns' else name end = any (coalesce(p.services, array[l.service]))))
$$;

-- ---------- Rights ----------
alter table promo_codes enable row level security;
alter table shop_notices enable row level security;

grant select on promo_codes, shop_notices to anon, authenticated;
create policy "everybody reads the codes that a shop shows" on promo_codes for select to anon, authenticated using (
  shown and active and (until is null or until >= (now() at time zone 'Europe/Sarajevo')::date) and private.has_function(branch_id, 'promotions')
  and (uses_limit is null or private.code_uses(branch_id, code) < uses_limit) and exists (select 1 from branches b where b.id = branch_id));
create policy "everybody reads the message of an active shop" on shop_notices for select to anon, authenticated
  using (private.has_function(branch_id, 'promotions') and exists (select 1 from branches b where b.id = branch_id));

-- The staff needs the codes to enter an order. The name of a code never changes, because old orders carry it.
grant select, insert, delete, update (kind, value, most, min_order, place, until, uses_limit, once, shown, active) on promo_codes to app_member;
create policy "staff read codes" on promo_codes for select to app_member using (private.serves_branch(branch_id) or private.manages_branch(branch_id));
create policy "manager adds codes" on promo_codes for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes codes" on promo_codes for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));
create policy "manager deletes codes" on promo_codes for delete to app_member using (private.manages_branch(branch_id));
grant select, insert, update on shop_notices to app_member;
create policy "manager reads the message" on shop_notices for select to app_member using (private.manages_branch(branch_id));
create policy "manager adds the message" on shop_notices for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes the message" on shop_notices for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));
grant select (code, code_cut), insert (code, code_cut) on orders to app_member;

-- Phase 6: delivery zones, saved addresses of customers, orders that are delivered, and drivers.

-- ---------- Zones ----------
create table delivery_maps (
  branch_id uuid primary key references branches (id) on delete cascade,
  lat double precision not null check (lat between 42 and 46),
  lng double precision not null check (lng between 15 and 20),
  rings jsonb not null default '{}' check (jsonb_typeof(rings) = 'object' and rings - array['1', '2', '3'] = '{}'),
  version integer not null default 1,
  published_at timestamptz not null default now()
);
comment on table delivery_maps is 'What the shop published on the map: its own place and the borders of zones 1, 2 and 3. Without a row the shop does not deliver yet.';
comment on column delivery_maps.rings is 'Like {"1": [[lat, lng], …]}. Where borders overlap, the lower number wins.';
comment on column delivery_maps.version is 'Grows with every publishing, so two people cannot overwrite each other.';

create table delivery_zones (
  branch_id uuid not null references branches (id) on delete cascade,
  number integer not null check (number between 1 and 3),
  fee integer not null check (fee between 0 and 99999),
  min_order integer not null check (min_order between 0 and 999999),
  minutes integer not null check (minutes between 0 and 120),
  free_from integer check (free_from between 1 and 999999),
  primary key (branch_id, number)
);
comment on table delivery_zones is 'Prices of a zone, in feninga. They are kept also when the zone has no border yet. A zone without a row has the usual prices from src/core/delivery.ts.';
comment on column delivery_zones.minutes is 'The drive. It is added to the preparation time.';
comment on column delivery_zones.free_from is 'Delivery is free from this amount. Empty: never.';

-- ---------- Addresses ----------
create table customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references customers (user_id) on delete cascade,
  kind text not null check (kind in ('home', 'work', 'other')),
  label text not null default '' check (length(label) <= 24),
  city_id text not null references cities (id),
  address text not null check (length(trim(address)) between 4 and 100),
  note text not null default '' check (length(note) <= 160),
  lat double precision not null check (lat between 42 and 46),
  lng double precision not null check (lng between 15 and 20),
  created_at timestamptz not null default now(),
  chosen_at timestamptz not null default clock_timestamp()
);
comment on table customer_addresses is 'Saved once, chosen later with one tap. Only the customer sees them. An order keeps its own copy.';
comment on column customer_addresses.chosen_at is 'The address that was chosen last is the one in use.';
create index customer_addresses_user_id on customer_addresses (user_id, chosen_at desc);
create index customer_addresses_city_id on customer_addresses (city_id);

-- ---------- Orders that are delivered ----------
alter table orders
  add column address text not null default '' check (length(address) <= 160),
  add column address_note text not null default '' check (length(address_note) <= 160),
  add column lat double precision,
  add column lng double precision,
  add column zone integer check (zone between 1 and 3),
  add column zone_minutes integer not null default 0 check (zone_minutes between 0 and 120),
  add column fee integer not null default 0 check (fee >= 0 and fee <= total),
  add column driver text not null default '' check (length(driver) <= 60),
  add column failed text not null default '' check (length(failed) <= 200),
  drop constraint orders_status_check,
  add constraint orders_status_check check (status in ('new', 'accepted', 'preparing', 'ready', 'delivering', 'completed', 'rejected', 'cancelled', 'noshow')),
  drop constraint orders_reason_check,
  add constraint orders_reason_check check (reason in ('missing', 'zone', 'busy', 'closing', 'other')),
  add constraint orders_delivery check (case when channel = 'delivery' then length(address) >= 4 and zone is not null and lat is not null and lng is not null
    else address = '' and zone is null and fee = 0 and driver = '' and failed = '' and status <> 'delivering' end);
comment on column orders.address is 'A copy from the moment of the order. Later changes of the saved address do not change it.';
comment on column orders.fee is 'The delivery, in feninga. It is a part of the total.';
comment on column orders.zone_minutes is 'The drive, as it was promised with the order.';
comment on column orders.driver is 'The name of the person who drives. Free text, because not every driver has an account.';
comment on column orders.failed is 'Why the delivery did not succeed. Empty again when they try once more.';
alter table order_log drop constraint order_log_what_check, add constraint order_log_what_check check (what in ('status', 'time', 'fixed', 'note', 'paid', 'unpaid', 'driver', 'failed', 'retry'));

alter table platform_settings drop constraint platform_settings_filters_off_check,
  add constraint platform_settings_filters_off_check check (filters_off <@ array['open', 'price', 'promo', 'prep', 'cuisine', 'halal', 'vegetarian', 'vegan', 'gluten_free', 'distance', 'free', 'delivery']);

-- As before. A delivery that completes by time also needs the drive.
create or replace function private.close_by_time(branch uuid, moment timestamptz) returns void language sql volatile security definer set search_path = '' as $$
  with done as (
    update public.orders o set status = 'completed', by_timer = true,
      closed_at = case when o.kind = 'order' then o.due_at + make_interval(mins => o.zone_minutes) else o.created_at + make_interval(mins => coalesce(r.close_minutes, 30)) end
    from public.branches b left join public.order_rules r on r.branch_id = b.id
    where b.id = o.branch_id and (branch is null or o.branch_id = branch) and o.status in ('new', 'accepted', 'preparing')
      and case when o.kind = 'order' then (o.channel = 'tables' or (coalesce(r.timed, false) and r.workflow = 'simple')) and o.status <> 'new' and o.due_at + make_interval(mins => o.zone_minutes) <= moment
          else o.created_at + make_interval(mins => coalesce(r.close_minutes, 30)) <= moment end
    returning o.id, o.branch_id, o.closed_at)
  insert into public.order_log (order_id, branch_id, at, what, status) select id, branch_id, closed_at, 'status', 'completed' from done
$$;

-- ---------- Rights ----------
alter table delivery_maps enable row level security;
alter table delivery_zones enable row level security;
alter table customer_addresses enable row level security;

-- Visitors see where an active shop delivers and for how much. They also need the greatest distance that Klopa allows.
grant select on delivery_maps, delivery_zones to anon, authenticated;
grant select (radius_km) on platform_settings to anon, authenticated;
create policy "everybody reads the map of shops that deliver" on delivery_maps for select to anon, authenticated
  using (exists (select 1 from branches b join branch_services s on s.branch_id = b.id where b.id = delivery_maps.branch_id and b.status = 'active' and s.service = 'delivery'));
create policy "everybody reads the prices of shops that deliver" on delivery_zones for select to anon, authenticated
  using (exists (select 1 from branches b join branch_services s on s.branch_id = b.id where b.id = delivery_zones.branch_id and b.status = 'active' and s.service = 'delivery'));

grant select, insert, update on delivery_maps, delivery_zones to app_member;
create policy "staff read the map" on delivery_maps for select to app_member using (private.sees_branch(branch_id));
create policy "manager publishes the first map" on delivery_maps for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes the map" on delivery_maps for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));
-- A shop that moves to another town starts with a new map. Only Admin changes the town.
grant delete on delivery_maps to app_member;
create policy "admin removes the map" on delivery_maps for delete to app_member using (private.is_admin());
create policy "staff read zone prices" on delivery_zones for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds zone prices" on delivery_zones for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes zone prices" on delivery_zones for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));

-- Admin sees only the town of a customer, never the street. Everything else goes through the server, for the own account.
grant select (user_id, city_id, chosen_at) on customer_addresses to app_member;
create policy "admin sees towns of customers" on customer_addresses for select to app_member using (private.is_admin());

grant select (address, address_note, lat, lng, zone, zone_minutes, fee, driver, failed), insert (address, address_note, lat, lng, zone, zone_minutes, fee), update (driver, failed) on orders to app_member;

-- A driver sees only deliveries that are ready, on the way, or finished a short time ago, and nothing about tables and pickup.
create function private.drives_branch(branch uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.branches b join public.memberships m on m.business_id = b.business_id join public.users u on u.id = m.user_id
     where b.id = branch and m.user_id = private.user_id() and (m.branch_id is null or m.branch_id = b.id) and m.role = 'driver' and not u.disabled) $$;
revoke all on function private.drives_branch from public;
grant execute on function private.drives_branch to app_member;
create policy "drivers read their deliveries" on orders for select to app_member
  using (channel = 'delivery' and (status in ('ready', 'delivering') or (status = 'completed' and closed_at > now() - interval '15 days' and (paid_at is null or paid_at > now() - interval '1 day'))) and private.drives_branch(branch_id));
create policy "drivers move their deliveries" on orders for update to app_member
  using (channel = 'delivery' and status in ('ready', 'delivering', 'completed') and private.drives_branch(branch_id))
  with check (channel = 'delivery' and status in ('ready', 'delivering', 'completed') and private.drives_branch(branch_id));
create policy "drivers write in their own name" on order_log for insert to app_member
  with check (user_id = private.user_id() and private.drives_branch(branch_id) and what in ('status', 'paid', 'driver', 'failed', 'retry') and exists (select 1 from orders o where o.id = order_id));

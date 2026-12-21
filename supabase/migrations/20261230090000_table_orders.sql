-- Phase 4: orders from the table. Klopa only sends the order to the staff; guests pay at the cash register of the shop.

-- ---------- The whole shop stops taking orders ----------
alter table branches add column accepting boolean not null default true;
comment on column branches.accepting is 'False: no new orders at all, for example because the kitchen closed early. Reservations go on.';
grant select (accepting) on branches to anon, authenticated;
grant update (accepting) on branches to app_member;

-- ---------- Sizes, extras and ingredients that can be left out ----------
create table option_groups (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  name_bs text not null check (length(trim(name_bs)) between 2 and 60),
  name_en text not null default '' check (length(name_en) <= 60),
  kind text not null check (kind in ('single', 'multi')),
  choices jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 1 and 30),
  translations jsonb not null default '{}',
  position integer not null default 0,
  draft boolean not null default false,
  original_id uuid unique,
  unique (id, branch_id),
  foreign key (original_id, branch_id) references option_groups (id, branch_id) on delete cascade,
  check (original_id is null or draft)
);
create index option_groups_branch_id on option_groups (branch_id, position);
comment on table option_groups is 'For example size (single: the guest chooses exactly one) or extras (multi: as many as the guest wants).';
comment on column option_groups.choices is 'List of {id, name_bs, name_en, price}. The price in feninga is added to the price of the dish.';
alter table dishes
  add column groups uuid[] not null default '{}' check (cardinality(groups) <= 20),
  add column parts jsonb not null default '[]' check (jsonb_typeof(parts) = 'array' and jsonb_array_length(parts) <= 30);
comment on column dishes.groups is 'Option groups of this dish, in this order. A group that does not exist any more is ignored.';
comment on column dishes.parts is 'Ingredients that a guest can leave out: list of {id, name_bs, name_en}.';

-- ---------- Rules. A shop without a row has the default values ----------
create table order_rules (
  branch_id uuid primary key references branches (id) on delete cascade,
  workflow text not null default 'simple' check (workflow in ('simple', 'full')),
  screens text[] not null default '{}' check (screens <@ array['waiter', 'kitchen', 'driver']),
  late_minutes integer not null default 20 check (late_minutes between 6 and 120),
  session_minutes integer not null default 180 check (session_minutes between 5 and 720),
  call_pause integer not null default 60 check (call_pause between 0 and 600),
  order_pause integer not null default 30 check (order_pause between 0 and 600),
  remind_minutes integer not null default 2 check (remind_minutes between 1 and 120),
  escalate_minutes integer not null default 4 check (escalate_minutes between 1 and 120),
  close_minutes integer not null default 30 check (close_minutes between 1 and 240),
  sound_online text not null default 'chime' check (sound_online in ('chime', 'bell', 'knock', 'marimba', 'horn')),
  sound_table text not null default 'bell' check (sound_table in ('chime', 'bell', 'knock', 'marimba', 'horn')),
  sound_call text not null default 'knock' check (sound_call in ('chime', 'bell', 'knock', 'marimba', 'horn')),
  check (escalate_minutes >= remind_minutes and close_minutes >= escalate_minutes),
  check (workflow = 'full' or not screens && array['kitchen', 'driver'])
);
comment on column order_rules.workflow is 'simple: new, in progress, completed. full: also accepted and ready.';
comment on column order_rules.late_minutes is 'After this many minutes an order at a table turns red.';
comment on column order_rules.call_pause is 'Seconds before the same table can call again.';
comment on column order_rules.close_minutes is 'A call that nobody closes ends by itself after this many minutes.';

-- ---------- Orders and calls ----------
create table orders (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  number integer,
  kind text not null check (kind in ('order', 'waiter', 'bill')),
  channel text not null default 'tables' check (channel in ('tables', 'pickup', 'delivery')),
  source text not null check (source in ('guest', 'staff')),
  table_id text,
  table_name text not null default '',
  area text not null default '',
  name text not null default '' check (length(name) <= 60),
  note text not null default '' check (length(note) <= 300),
  status text not null default 'new' check (status in ('new', 'accepted', 'preparing', 'ready', 'completed', 'rejected')),
  reason text check (reason in ('missing', 'busy', 'closing', 'other')),
  reason_text text not null default '' check (length(reason_text) <= 200),
  issue text not null default '' check (length(issue) <= 200),
  total integer not null default 0 check (total >= 0),
  prep integer check (prep between 1 and 600),
  created_at timestamptz not null default now(),
  taken_at timestamptz,
  taken_by uuid references users (id) on delete set null,
  taken_name text not null default '',
  due_at timestamptz,
  closed_at timestamptz,
  by_timer boolean not null default false,
  guest_hash text,
  once uuid unique,
  updated_at timestamptz not null default clock_timestamp(),
  unique (id, branch_id),
  unique (branch_id, number),
  foreign key (branch_id, table_id) references shop_tables (branch_id, id) on delete set null (table_id),
  check ((kind = 'order') = (number is not null)),
  check (kind = 'order' or source = 'guest')
);
comment on table orders is 'Orders, and the calls of a table: come here, or bring the bill. A call that somebody took has the status "preparing".';
comment on column orders.number is 'Shown as K-1001. Every shop counts for itself.';
comment on column orders.table_name is 'The number of the table when it was ordered, so old orders stay as they were.';
comment on column orders.total is 'In feninga. A copy: later changes of the menu do not change old orders.';
comment on column orders.due_at is 'When the food should be ready. An order at a table then completes by itself.';
comment on column orders.by_timer is 'Closed by time and not by a person.';
comment on column orders.issue is 'What the staff wrote when a completed order did not reach the guest.';
comment on column orders.guest_hash is 'Of the guest''s device, so it can see the answer. Only a hash.';
comment on column orders.once is 'Sent with every try of the same order. So a second tap never makes a second order.';
create index orders_branch_time on orders (branch_id, created_at desc);
create index orders_open on orders (branch_id) where status not in ('completed', 'rejected');
create index orders_table on orders (branch_id, table_id, created_at desc);
create index orders_taken_by on orders (taken_by);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  branch_id uuid not null,
  position integer not null,
  dish_id uuid,
  name_bs text not null,
  name_en text not null default '',
  qty integer not null check (qty between 1 and 50),
  unit integer not null check (unit >= 0),
  options jsonb not null default '[]',
  without jsonb not null default '[]',
  note text not null default '' check (length(note) <= 140),
  allergens text[] not null default '{}',
  foreign key (order_id, branch_id) references orders (id, branch_id) on delete cascade
);
comment on table order_items is 'Names and prices are copies from the moment of the order.';
comment on column order_items.dish_id is 'Only to find the dish again. It may be deleted already.';
create index order_items_order_id on order_items (order_id, position);
create index order_items_branch_id on order_items (branch_id, dish_id);

create table order_log (
  id bigint generated always as identity primary key,
  order_id uuid not null,
  branch_id uuid not null,
  at timestamptz not null default now(),
  user_id uuid references users (id) on delete set null,
  who text not null default '',
  what text not null check (what in ('status', 'time', 'fixed', 'note')),
  status text,
  text text not null default '' check (length(text) <= 200),
  foreign key (order_id, branch_id) references orders (id, branch_id) on delete cascade
);
comment on table order_log is 'What happened with an order, and the notes that guests do not see. Without a person: the guest or the clock.';
create index order_log_order_id on order_log (order_id, id);
create index order_log_user_id on order_log (user_id);

create table shop_seen (
  user_id uuid not null references users (id) on delete cascade,
  branch_id uuid not null references branches (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (user_id, branch_id)
);
comment on table shop_seen is 'When a person last opened the notifications of a shop.';
create index shop_seen_branch_id on shop_seen (branch_id);

create function private.touch_order() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
create trigger touch_order before update on orders for each row execute function private.touch_order();

-- Who works with orders: everybody in the shop except drivers.
create function private.serves_branch(branch uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_admin() or exists (select 1 from public.branches b join public.memberships m on m.business_id = b.business_id
     join public.users u on u.id = m.user_id
     where b.id = branch and m.user_id = private.user_id() and (m.branch_id is null or m.branch_id = b.id) and m.role in ('owner', 'manager', 'waiter', 'kitchen') and not u.disabled) $$;

-- Closes what the clock closes: orders whose time is over, and calls that nobody closed. It runs before every reading, so no
-- program has to run in the background. Without a shop: all shops.
create function private.close_by_time(branch uuid, moment timestamptz) returns void language sql volatile security definer set search_path = '' as $$
  with done as (
    update public.orders o set status = 'completed', by_timer = true,
      closed_at = case when o.kind = 'order' then o.due_at else o.created_at + make_interval(mins => coalesce(r.close_minutes, 30)) end
    from public.branches b left join public.order_rules r on r.branch_id = b.id
    where b.id = o.branch_id and (branch is null or o.branch_id = branch) and o.status in ('new', 'accepted', 'preparing')
      and case when o.kind = 'order' then o.channel = 'tables' and o.status <> 'new' and o.due_at <= moment
          else o.created_at + make_interval(mins => coalesce(r.close_minutes, 30)) <= moment end
    returning o.id, o.branch_id, o.closed_at)
  insert into public.order_log (order_id, branch_id, at, what, status) select id, branch_id, closed_at, 'status', 'completed' from done
$$;
revoke all on function private.touch_order, private.serves_branch, private.close_by_time from public;
grant execute on function private.serves_branch, private.close_by_time to app_member;

-- ---------- Rights. Visitors see only the options of the menu: the server orders for them after all checks ----------
alter table option_groups enable row level security;
alter table order_rules enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_log enable row level security;
alter table shop_seen enable row level security;

grant select on option_groups to anon, authenticated;
create policy "everybody reads options of active shops" on option_groups for select to anon, authenticated
  using (not draft and exists (select 1 from branches b join branch_services s on s.branch_id = b.id where b.id = option_groups.branch_id and b.status = 'active' and s.service = 'menu'));
grant select, insert, update, delete on option_groups to app_member;
create policy "staff read options" on option_groups for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds options" on option_groups for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes options" on option_groups for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));
create policy "manager deletes options" on option_groups for delete to app_member using (private.manages_branch(branch_id));

grant select, insert, update on order_rules to app_member;
create policy "staff read order rules" on order_rules for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds order rules" on order_rules for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes order rules" on order_rules for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));

grant select (id, branch_id, number, kind, channel, source, table_id, table_name, area, name, note, status, reason, reason_text, issue, total, prep, created_at, taken_at, taken_by, taken_name, due_at, closed_at, by_timer, once, updated_at),
  insert (id, branch_id, number, kind, channel, source, table_id, table_name, area, name, note, status, total, prep, created_at, taken_at, taken_by, taken_name, due_at, once),
  update (table_name, area, status, reason, reason_text, issue, prep, taken_at, taken_by, taken_name, due_at, closed_at, by_timer) on orders to app_member;
create policy "staff read orders" on orders for select to app_member using (private.serves_branch(branch_id));
create policy "staff add orders" on orders for insert to app_member with check (private.serves_branch(branch_id) and source = 'staff' and taken_by = private.user_id());
create policy "staff change orders" on orders for update to app_member using (private.serves_branch(branch_id)) with check (private.serves_branch(branch_id));
grant select, insert on order_items to app_member;
create policy "staff read what was ordered" on order_items for select to app_member using (private.serves_branch(branch_id));
create policy "staff write what was ordered" on order_items for insert to app_member
  with check (private.serves_branch(branch_id) and exists (select 1 from orders o where o.id = order_id and o.source = 'staff' and o.taken_by = private.user_id()));
grant select on order_log to app_member;
grant insert (order_id, branch_id, at, user_id, who, what, status, text) on order_log to app_member;
create policy "staff read the history of orders" on order_log for select to app_member using (private.serves_branch(branch_id));
create policy "staff write in their own name" on order_log for insert to app_member with check (private.serves_branch(branch_id) and user_id = private.user_id());

grant select, insert, update on shop_seen to app_member;
create policy "own last visit" on shop_seen for select to app_member using (user_id = private.user_id());
create policy "own first visit" on shop_seen for insert to app_member with check (user_id = private.user_id() and private.sees_branch(branch_id));
create policy "own next visit" on shop_seen for update to app_member using (user_id = private.user_id()) with check (user_id = private.user_id() and private.sees_branch(branch_id));

-- Phase 5: customers with an account, pickup orders and the cash of a day.

-- ---------- Customers ----------
create table customers (
  user_id uuid primary key references users (id) on delete cascade,
  phone text not null check (length(phone) between 6 and 20),
  phone_key text not null unique check (phone_key ~ '^[0-9]{6,18}$'),
  offers boolean not null default false,
  photo text check (photo like 'data:image/jpeg;base64,%' and length(photo) <= 60000),
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
comment on table customers is 'A person who signs in with an email code. The name and email are in users. Nobody is a customer before the name and phone are filled in.';
comment on column customers.phone_key is 'The same number always looks the same here. One number belongs to one customer.';
comment on column customers.offers is 'The customer allowed offers from shops.';
comment on column customers.photo is 'A small picture. Only the customer sees it.';
comment on column customers.seen_at is 'When the customer last opened the notifications.';

create table favourites (
  user_id uuid not null references customers (user_id) on delete cascade,
  branch_id uuid not null references branches (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, branch_id)
);
comment on table favourites is 'The shops that a customer marked with a heart.';
create index favourites_branch_id on favourites (branch_id);

-- ---------- Orders that are picked up ----------
alter table orders
  add column customer_id uuid references users (id) on delete set null,
  add column phone text not null default '' check (length(phone) <= 20),
  add column phone_key text not null default '' check (length(phone_key) <= 18),
  add column scheduled_at timestamptz,
  add column change_from integer,
  add column missing uuid[] not null default '{}',
  add column issue_type text check (issue_type in ('noAnswer', 'wrongAddress', 'refused', 'payment', 'other')),
  add column paid_at timestamptz,
  add column paid_by uuid references users (id) on delete set null,
  drop constraint orders_status_check,
  add constraint orders_status_check check (status in ('new', 'accepted', 'preparing', 'ready', 'completed', 'rejected', 'cancelled', 'noshow')),
  add constraint orders_who check (channel = 'tables' or (kind = 'order' and length(name) >= 2 and phone_key <> '')),
  add constraint orders_change check (change_from >= total),
  add constraint orders_paid check (paid_at is null or (status = 'completed' and channel <> 'tables'));
comment on column orders.customer_id is 'The account of the customer. Empty for a guest without an account and for orders that the staff entered.';
comment on column orders.scheduled_at is 'The customer wants the food at this time. Empty: as soon as possible.';
comment on column orders.change_from is 'The banknote that the customer will pay with, in feninga.';
comment on column orders.missing is 'Dishes that ran out, when the shop declined the order because of them.';
comment on column orders.paid_at is 'When the staff confirmed the money of a pickup order. Klopa does not know who paid at a table.';
drop index orders_open;
create index orders_open on orders (branch_id) where status not in ('completed', 'rejected', 'cancelled', 'noshow');
create index orders_customer on orders (customer_id, created_at desc) where customer_id is not null;
create index orders_phone on orders (phone_key) where phone_key <> '';
create index orders_paid_at on orders (branch_id, paid_at) where paid_at is not null;
create index orders_paid_by on orders (paid_by) where paid_by is not null;

alter table order_items
  add column choices jsonb not null default '{}' check (jsonb_typeof(choices) = 'object'),
  add column left_out uuid[] not null default '{}';
comment on column order_items.choices is 'What was chosen in each option group, only to order the same again.';
alter table order_log drop constraint order_log_what_check, add constraint order_log_what_check check (what in ('status', 'time', 'fixed', 'note', 'paid', 'unpaid'));

alter table order_rules
  add column pickup_minutes integer not null default 20 check (pickup_minutes between 6 and 120),
  add column timed boolean not null default false;
comment on column order_rules.pickup_minutes is 'After this many minutes a pickup order turns red.';
comment on column order_rules.timed is 'With short steps a pickup order completes by itself when its time is over.';

-- ---------- The cash of a day ----------
create table cash_days (
  branch_id uuid not null references branches (id) on delete cascade,
  day date not null,
  counted integer not null check (counted between 0 and 99999999),
  note text not null default '' check (length(note) <= 200),
  closed_at timestamptz not null default now(),
  user_id uuid references users (id) on delete set null,
  who text not null default '',
  primary key (branch_id, day)
);
comment on table cash_days is 'A closed day. Opening it again deletes the row. The expected amount is always counted from the orders.';
create index cash_days_user_id on cash_days (user_id);

-- As before, and now also pickup orders of shops that want it.
create or replace function private.close_by_time(branch uuid, moment timestamptz) returns void language sql volatile security definer set search_path = '' as $$
  with done as (
    update public.orders o set status = 'completed', by_timer = true,
      closed_at = case when o.kind = 'order' then o.due_at else o.created_at + make_interval(mins => coalesce(r.close_minutes, 30)) end
    from public.branches b left join public.order_rules r on r.branch_id = b.id
    where b.id = o.branch_id and (branch is null or o.branch_id = branch) and o.status in ('new', 'accepted', 'preparing')
      and case when o.kind = 'order' then (o.channel = 'tables' or (coalesce(r.timed, false) and r.workflow = 'simple')) and o.status <> 'new' and o.due_at <= moment
          else o.created_at + make_interval(mins => coalesce(r.close_minutes, 30)) <= moment end
    returning o.id, o.branch_id, o.closed_at)
  insert into public.order_log (order_id, branch_id, at, what, status) select id, branch_id, closed_at, 'status', 'completed' from done
$$;

-- ---------- Rights. A customer has none: the server reads and orders for them after all checks ----------
alter table customers enable row level security;
alter table favourites enable row level security;
alter table cash_days enable row level security;

grant select (user_id, phone, phone_key, offers, created_at) on customers to app_member;
create policy "admin reads customers" on customers for select to app_member using (private.is_admin());

grant select (customer_id, phone, phone_key, scheduled_at, change_from, missing, issue_type, paid_at, paid_by), insert (phone, phone_key),
  update (missing, issue_type, paid_at, paid_by) on orders to app_member;

-- Everybody who works with orders must see that a day is closed. Only the owner or manager closes and opens it.
grant select, insert, delete on cash_days to app_member;
create policy "staff see closed days" on cash_days for select to app_member using (private.serves_branch(branch_id));
create policy "manager closes a day" on cash_days for insert to app_member with check (private.manages_branch(branch_id) and user_id = private.user_id());
create policy "manager opens a day" on cash_days for delete to app_member using (private.manages_branch(branch_id));

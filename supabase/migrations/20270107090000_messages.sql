-- Phase 8, part 5: messages of a shop to its customers. They arrive under the bell of the customer, so there is no cost for SMS or email.
-- A shop buys messages by number, and the price goes on the invoice of that month. The rules are in src/core/messages.ts.

create table message_prices (
  from_count integer primary key check (from_count between 1 and 1000),
  price integer not null check (price between 1 and 999999)
);
comment on table message_prices is 'The price of one message in feninga, without VAT, when a shop buys at least this many at once. The first row begins with 1.';
insert into message_prices (from_count, price) values (1, 500), (5, 450), (10, 400), (25, 320), (50, 260), (100, 200);

create table message_stock (
  branch_id uuid primary key references branches (id) on delete cascade,
  left_count integer not null default 0 check (left_count between 0 and 1000000)
);
comment on table message_stock is 'How many messages a shop can still send. They do not expire. Without a row there are none.';

create table message_purchases (
  id uuid primary key,
  branch_id uuid not null references branches (id) on delete cascade,
  count integer not null check (count between 1 and 1000),
  price integer not null check (price >= 0),
  user_id uuid not null references users (id),
  at timestamptz not null default now()
);
comment on table message_purchases is 'Bought by the owner at once, without waiting for Admin. The price of all of them together, in feninga without VAT. It is one line on the invoice of the month.';
comment on column message_purchases.id is 'Made by the page, so a second tap does not buy twice.';
create index message_purchases_branch_id on message_purchases (branch_id, at);
create index message_purchases_user_id on message_purchases (user_id);

create table messages (
  id uuid primary key,
  branch_id uuid not null references branches (id) on delete cascade,
  audience text not null check (audience in ('all', 'regular', 'away')),
  title text not null check (length(trim(title)) between 3 and 50),
  text text not null check (length(trim(text)) between 5 and 160),
  code text not null default '' check (length(code) <= 20),
  hidden boolean not null default false,
  user_id uuid not null references users (id),
  at timestamptz not null default now()
);
comment on table messages is 'One sending uses one message of the shop, however many customers get it.';
comment on column messages.hidden is 'Klopa took it away from the customers. The shop still sees it.';
create index messages_branch_id on messages (branch_id, at desc);
create index messages_at on messages (at desc);
create index messages_user_id on messages (user_id);

create table message_receivers (
  message_id uuid not null references messages (id) on delete cascade,
  user_id uuid not null references customers (user_id) on delete cascade,
  read_at timestamptz,
  primary key (message_id, user_id)
);
comment on table message_receivers is 'Who got a message and when it was opened. The shop sees only numbers, never names.';
create index message_receivers_user_id on message_receivers (user_id, message_id);

create table muted_shops (
  user_id uuid not null references customers (user_id) on delete cascade,
  branch_id uuid not null references branches (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, branch_id)
);
comment on table muted_shops is 'Shops whose messages a customer does not want. Only the customer sees it.';
create index muted_shops_branch_id on muted_shops (branch_id);

-- ---------- The function can be switched off ----------
alter table shop_billing drop constraint shop_billing_functions_off_check,
  add constraint shop_billing_functions_off_check check (functions_off <@ array['daily', 'languages', 'cash', 'google', 'promotions', 'loyalty', 'reports', 'messages']);

-- As before. "messages" belongs to no paid service, like "cash", because each message is paid by itself.
create or replace function private.has_function(branch uuid, name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.shop_billing x where x.branch_id = branch and name = any (x.functions_off))
    and (name in ('cash', 'messages') or exists (select 1 from public.subscription_lines l left join public.packages p on p.id = l.package
      where l.branch_id = branch and l.from_day <= (now() at time zone 'Europe/Sarajevo')::date and (l.to_day is null or l.to_day > (now() at time zone 'Europe/Sarajevo')::date)
        and case name when 'daily' then 'menu' when 'google' then 'reviews' when 'promotions' then 'campaigns' else name end = any (coalesce(p.services, array[l.service]))))
$$;

-- ---------- Rights ----------
-- Buying and sending is done by the server after it checked the person (src/server/messages.ts). A shop cannot write here by itself, so it cannot give itself messages.
alter table message_prices enable row level security;
alter table message_stock enable row level security;
alter table message_purchases enable row level security;
alter table messages enable row level security;
alter table message_receivers enable row level security;
alter table muted_shops enable row level security;

grant select, insert, delete on message_prices to app_member;
create policy "owners and admin read the prices of messages" on message_prices for select to app_member
  using (private.is_admin() or exists (select 1 from memberships m where m.user_id = private.user_id() and m.role = 'owner'));
create policy "admin adds prices of messages" on message_prices for insert to app_member with check (private.is_admin());
create policy "admin deletes prices of messages" on message_prices for delete to app_member using (private.is_admin());

grant select, insert, update on message_stock to app_member;
create policy "manager sees how many are left" on message_stock for select to app_member using (private.manages_branch(branch_id));
create policy "admin gives messages" on message_stock for insert to app_member with check (private.is_admin());
create policy "admin changes how many are left" on message_stock for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select on message_purchases to app_member;
create policy "owner and admin read what was bought" on message_purchases for select to app_member using (private.pays_for(branch_id));

grant select, update (hidden) on messages to app_member;
create policy "manager reads sent messages" on messages for select to app_member using (private.manages_branch(branch_id));
create policy "admin hides messages" on messages for update to app_member using (private.is_admin()) with check (private.is_admin());

-- Phase 8, part 3: loyalty cards. Guests collect stamps, a full card gives a reward, and the shop pays for it.
-- Only the server writes here, after all checks (src/server/loyalty.ts). The staff may read its own shop.

-- ---------- The rules of a shop ----------
create table loyalty_rules (
  branch_id uuid primary key references branches (id) on delete cascade,
  earn_in text not null default 'both' check (earn_in in ('online', 'venue', 'both')),
  use_in text not null default 'both' check (use_in in ('online', 'venue', 'both')),
  goal integer not null default 8 check (goal between 3 and 12),
  min_spend integer not null default 1000 check (min_spend >= 0),
  kind text not null default 'amount' check (kind in ('amount', 'percent', 'dish')),
  value integer not null default 1000,
  dish_id uuid,
  need_code boolean not null default true,
  need_bill boolean not null default true,
  day_limit integer not null default 10 check (day_limit between 1 and 200),
  foreign key (dish_id, branch_id) references dishes (id, branch_id) on delete set null (dish_id),
  check (case kind when 'dish' then value = 0 when 'percent' then dish_id is null and value between 1 and 10000 else dish_id is null and value > 0 end)
);
comment on table loyalty_rules is 'Without a row the programme has not started yet, also when it is paid.';
comment on column loyalty_rules.earn_in is '"online": delivery and pickup, by itself when the money is received. "venue": the staff gives the stamp by hand.';
comment on column loyalty_rules.min_spend is 'The smallest bill for a stamp, in feninga, without delivery and after a promo code.';
comment on column loyalty_rules.value is 'For "amount" in feninga, for "percent" in hundredths of a percent, for "dish" zero.';
comment on column loyalty_rules.dish_id is 'Empty for "dish" when that dish was deleted. Then the reward cannot be used until the owner chooses another one.';
comment on column loyalty_rules.day_limit is 'Stamps by hand for each worker and day. The owner has no limit.';
create index loyalty_rules_dish on loyalty_rules (dish_id, branch_id);

-- ---------- Cards ----------
create table loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  no text not null unique check (no ~ '^[0-9]{8}$'),
  old text[] not null default '{}',
  secret uuid not null default gen_random_uuid(),
  customer_id uuid references customers (user_id) on delete set null,
  name text not null default '' check (length(name) <= 60),
  phone text not null default '' check (length(phone) <= 20),
  phone_key text not null default '' check (phone_key ~ '^[0-9]*$'),
  status text not null default 'active' check (status in ('active', 'blocked', 'removed')),
  stamps integer not null default 0 check (stamps >= 0),
  visits integer not null default 0 check (visits >= 0),
  redeemed integer not null default 0 check (redeemed >= 0),
  saved integer not null default 0 check (saved >= 0),
  last_at timestamptz,
  joined_at timestamptz not null default now(),
  unique (id, branch_id),
  check (customer_id is null or (name = '' and phone = '' and phone_key = ''))
);
comment on table loyalty_cards is 'One card for each guest and shop. A printed card has a name and phone, a card in the app has a customer.';
comment on column loyalty_cards.no is 'Seven digits and a check digit, so a typing mistake never finds another guest. Changes when a lost card is replaced.';
comment on column loyalty_cards.old is 'Earlier numbers. They do not work any more.';
comment on column loyalty_cards.secret is 'Makes the code on the phone of the guest, which changes every minute. Nobody but the server may read it.';
comment on column loyalty_cards.saved is 'The value of all used rewards, in feninga.';
create unique index loyalty_cards_customer on loyalty_cards (branch_id, customer_id) where status <> 'removed';
create unique index loyalty_cards_phone on loyalty_cards (branch_id, phone_key) where status <> 'removed' and phone_key <> '';
create index loyalty_cards_customer_id on loyalty_cards (customer_id);

-- ---------- The log ----------
create table loyalty_log (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  n integer not null default 0,
  at timestamptz not null default now(),
  card_id uuid,
  no text not null default '',
  what text not null check (what in ('stamp', 'manual', 'plus', 'minus', 'reward', 'back', 'new', 'block', 'open', 'swap', 'remove', 'undo', 'rules', 'refused')),
  role text not null check (role in ('auto', 'guest', 'staff', 'klopa')),
  user_id uuid references users (id) on delete set null,
  who text not null default '',
  change integer not null default 0,
  stamps integer,
  bill text not null default '' check (length(bill) <= 20),
  bill_key text not null default '',
  order_id uuid references orders (id) on delete set null,
  spent integer,
  value integer,
  why text not null default '' check (length(why) <= 200),
  ref integer,
  late boolean not null default false,
  undone boolean not null default false,
  unique (branch_id, n),
  foreign key (card_id, branch_id) references loyalty_cards (id, branch_id) on delete cascade
);
comment on table loyalty_log is 'Everything that happened with cards, also what was refused. A line never disappears and never changes, it can only be marked as undone.';
comment on column loyalty_log.n is 'A running number in the shop, so a missing line would be noticed.';
comment on column loyalty_log.no is 'The number of the card at that moment.';
comment on column loyalty_log.role is '"auto": from an order. "guest": in the cart. "staff": a person of the shop. "klopa": Admin.';
comment on column loyalty_log.stamps is 'On the card after this line.';
comment on column loyalty_log.bill_key is 'The number of the bill without spaces and signs, to find the same bill again.';
comment on column loyalty_log.why is 'A reason in words, or the name of a text for refused tries ("loy.no.code").';
comment on column loyalty_log.ref is 'For "undo": the number of the line that was taken back.';
create index loyalty_log_at on loyalty_log (branch_id, at desc);
create index loyalty_log_card on loyalty_log (card_id, branch_id);
create index loyalty_log_bill on loyalty_log (branch_id, bill_key) where bill_key <> '';
create index loyalty_log_order_id on loyalty_log (order_id);
create index loyalty_log_user_id on loyalty_log (user_id);

create function private.number_loyalty_log() returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('loyalty:' || new.branch_id, 0));
  new.n := coalesce((select max(l.n) from public.loyalty_log l where l.branch_id = new.branch_id), 0) + 1;
  return new;
end $$;
create trigger number_loyalty_log before insert on loyalty_log for each row execute function private.number_loyalty_log();

-- Also the server cannot change the past. A line goes only together with its whole shop.
create function private.keep_loyalty_log() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if pg_trigger_depth() > 1 then return old; end if;
  elsif to_jsonb(new) - array['undone', 'user_id', 'order_id'] = to_jsonb(old) - array['undone', 'user_id', 'order_id'] and (new.undone or not old.undone)
    and (new.user_id is null or new.user_id = old.user_id) and (new.order_id is null or new.order_id = old.order_id) then return new;
  end if;
  raise exception 'The loyalty log cannot be changed.' using errcode = '42501';
end $$;
create trigger keep_loyalty_log before update or delete on loyalty_log for each row execute function private.keep_loyalty_log();

-- ---------- Smaller lists ----------
create table loyalty_checked (
  branch_id uuid not null references branches (id) on delete cascade,
  alert text not null check (length(alert) <= 60),
  user_id uuid references users (id) on delete set null,
  at timestamptz not null default now(),
  primary key (branch_id, alert)
);
comment on table loyalty_checked is 'Warnings that the owner has looked at. The warnings themselves are counted from the log.';
create index loyalty_checked_user_id on loyalty_checked (user_id);

create table loyalty_staff (
  branch_id uuid not null references branches (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  phone text not null check (length(phone) between 6 and 20),
  phone_key text not null check (phone_key ~ '^[0-9]{6,18}$'),
  primary key (branch_id, user_id)
);
comment on table loyalty_staff is 'The private phone of a worker, if the owner wrote it down. The worker cannot use a card with the same phone.';
create index loyalty_staff_user_id on loyalty_staff (user_id);

-- ---------- Orders and promo codes ----------
alter table orders
  add column reward_card uuid references loyalty_cards (id) on delete set null,
  add column reward_stamps integer not null default 0 check (reward_stamps >= 0),
  add column reward_cut integer not null default 0 check (reward_cut >= 0),
  add column reward_back boolean not null default false,
  add column stamped boolean not null default false;
comment on column orders.reward_card is 'The card that paid the reward.';
comment on column orders.reward_stamps is 'Stamps that the reward took. Zero again when they went back to the card.';
comment on column orders.reward_cut is 'The value of the reward in feninga, already taken off "total".';
comment on column orders.reward_back is 'The shop declined the order or the customer cancelled it, so the stamps are back on the card.';
comment on column orders.stamped is 'This order gave a stamp.';
create index orders_reward_card on orders (reward_card);
grant select (reward_stamps, reward_cut, reward_back, stamped) on orders to app_member;

alter table promo_codes add column loyal boolean not null default false;
comment on column promo_codes.loyal is 'Only for guests with an active loyalty card of this shop.';
grant update (loyal) on promo_codes to app_member;

/* Has this person an active card here? By account or by phone number. Says nothing else about the card. */
create function private.has_card(branch uuid, guest uuid, guest_phone text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.loyalty_cards c left join public.customers x on x.user_id = c.customer_id
    where c.branch_id = branch and c.status = 'active' and (c.customer_id = guest or (guest_phone <> '' and guest_phone in (c.phone_key, x.phone_key))))
$$;
revoke execute on function private.has_card from public;
grant execute on function private.has_card to app_member;

-- ---------- The function can be switched off ----------
alter table shop_billing drop constraint shop_billing_functions_off_check,
  add constraint shop_billing_functions_off_check check (functions_off <@ array['daily', 'languages', 'cash', 'google', 'promotions', 'loyalty']);

-- ---------- Rights ----------
alter table loyalty_rules enable row level security;
alter table loyalty_cards enable row level security;
alter table loyalty_log enable row level security;
alter table loyalty_checked enable row level security;
alter table loyalty_staff enable row level security;

grant select (branch_id, earn_in, use_in, goal, min_spend, kind, value, dish_id) on loyalty_rules to anon, authenticated;
create policy "everybody reads the programme of an active shop" on loyalty_rules for select to anon, authenticated
  using (private.has_function(branch_id, 'loyalty') and exists (select 1 from branches b where b.id = branch_id));

grant select on loyalty_rules, loyalty_log, loyalty_checked, loyalty_staff to app_member;
grant select (id, branch_id, no, old, customer_id, status, stamps, visits, redeemed, saved, last_at, joined_at) on loyalty_cards to app_member;
create policy "staff read the rules" on loyalty_rules for select to app_member using (private.hosts_branch(branch_id));
create policy "staff read cards" on loyalty_cards for select to app_member using (private.hosts_branch(branch_id));
create policy "staff read the log" on loyalty_log for select to app_member using (private.hosts_branch(branch_id));
create policy "manager reads checked warnings" on loyalty_checked for select to app_member using (private.manages_branch(branch_id));
create policy "owner reads phones of workers" on loyalty_staff for select to app_member using (private.pays_for(branch_id));

-- Phase 8, part 6: marketing. A shop asks for a place on the home page, Klopa approves it, and the price goes on the invoice of that month.
-- Also: banners, free alerts for favourite shops, and the protection against advertising past Klopa. The rules are in src/core/marketing.ts and src/core/guard.ts.

-- ---------- What Klopa sells ----------
create table ad_settings (
  id boolean primary key default true check (id),
  days integer[] not null default '{7,14,30}' check (cardinality(days) = 3 and days[1] between 1 and 365 and days[2] > days[1] and days[3] > days[2] and days[3] <= 365),
  auto boolean not null default false,
  guest_town text references cities (id) on delete set null,
  rows text[] not null default '{brand,delivery,deals,featured}' check (cardinality(rows) = 4 and rows @> '{brand,featured,delivery,deals}'),
  alerts_on boolean not null default true,
  alert_days integer not null default 7 check (alert_days between 1 and 60),
  alert_cut integer not null default 10 check (alert_cut between 1 and 90),
  words text[] not null default array['direktno kod nas', 'bez aplikacije'] check (cardinality(words) <= 50)
);
comment on column ad_settings.days is 'The three lengths that shops can choose.';
comment on column ad_settings.auto is 'Requests are approved at once. Banners always wait for Admin.';
comment on column ad_settings.guest_town is 'Visitors without a town see the banners and rows of this town. Empty: the first position of every town.';
comment on column ad_settings.rows is 'The order of the rows on the home page. A town can have its own in ad_towns.';
comment on column ad_settings.words is 'Words that Admin forbids in texts of shops.';
insert into ad_settings (guest_town) select (select id from cities where id = 'tuzla');

create table ad_places (
  kind text primary key check (kind in ('banner', 'brand', 'featured', 'delivery', 'deals')),
  selling boolean not null default true,
  slots integer not null check (slots between 1 and 100),
  prices integer[] not null check (cardinality(prices) = 3 and 0 <= all (prices) and 1000000 > all (prices))
);
comment on table ad_places is 'Each kind of place: is it sold, how many positions one town has, and the price of the three lengths in feninga without VAT.';
insert into ad_places (kind, slots, prices) values
  ('banner', 3, '{5900,9900,17900}'), ('brand', 10, '{1500,2500,4500}'), ('featured', 6, '{2900,4900,8900}'), ('delivery', 5, '{1900,3500,5900}'), ('deals', 5, '{1900,3500,5900}');

create table ad_towns (
  city_id text primary key references cities (id) on delete cascade,
  banner_prices integer[] check (cardinality(banner_prices) = 3 and 0 <= all (banner_prices) and 1000000 > all (banner_prices)),
  rows text[] check (cardinality(rows) = 4 and rows @> '{brand,featured,delivery,deals}')
);
comment on table ad_towns is 'What is different in one town. Empty means the general price or order.';
insert into ad_towns (city_id, banner_prices)
select c.id, v.p::integer[] from (values ('tuzla', '{5900,9900,17900}'), ('sarajevo', '{7900,13900,24900}'), ('mostar', '{5900,9900,17900}'), ('banjaluka', '{6900,11900,20900}'), ('zenica', '{4900,8500,14900}')) v (id, p) join cities c on c.id = v.id;

-- ---------- Banners and places ----------
create table ad_banners (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid references branches (id) on delete cascade,
  city_id text references cities (id) on delete cascade,
  active boolean not null default true,
  title_bs text not null check (length(trim(title_bs)) between 2 and 40),
  title_en text not null default '' check (length(title_en) <= 40),
  text_bs text not null default '' check (length(text_bs) <= 70),
  text_en text not null default '' check (length(text_en) <= 70),
  art text not null default 'mixed' check (art ~ '^[a-z]{2,20}(:[a-z]{2,20})?$'),
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  photo bytea check (octet_length(photo) <= 60000),
  created_at timestamptz not null default now()
);
comment on column ad_banners.branch_id is 'Empty: a notice of Klopa itself, shown after the paid ones. Then city_id says where, and empty means everywhere.';
comment on column ad_banners.id is 'Part of the web address of the photo. A changed banner is a new row, so browsers may keep the old photo.';
create index ad_banners_branch_id on ad_banners (branch_id);
create index ad_banners_city_id on ad_banners (city_id);

create table ad_campaigns (
  id uuid primary key,
  branch_id uuid not null references branches (id) on delete cascade,
  kind text not null references ad_places (kind),
  pos integer not null check (pos between 1 and 100),
  days integer not null check (days between 1 and 365),
  price integer not null check (price between 0 and 999999),
  want_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  asked_at timestamptz not null default now(),
  answered_at timestamptz,
  from_at timestamptz,
  to_at timestamptz,
  paused_at timestamptz,
  stopped_at timestamptz,
  by_klopa boolean not null default false,
  note text not null default '' check (length(note) <= 80),
  reason text not null default '' check (length(reason) <= 160),
  banner_id uuid references ad_banners (id),
  check ((status = 'pending') = (answered_at is null)),
  check ((status = 'approved') = (from_at is not null and to_at is not null)),
  check (to_at >= from_at),
  check (paused_at is null or stopped_at is null),
  check ((kind = 'banner') = (banner_id is not null))
);
comment on table ad_campaigns is 'A request of a shop for a paid place, and after the approval the campaign itself. Price in feninga without VAT for all days together; 0 is a gift.';
comment on column ad_campaigns.pos is 'The position in the row of the town of the shop. In one town, one position belongs to one shop at a time.';
comment on column ad_campaigns.answered_at is 'The month of the approval is the month of the invoice.';
comment on column ad_campaigns.paused_at is 'The end moves by the length of the pause when the campaign goes on.';
comment on column ad_campaigns.note is 'Only for Klopa.';
create unique index ad_campaigns_one_request on ad_campaigns (branch_id, kind) where status = 'pending';
create index ad_campaigns_branch_id on ad_campaigns (branch_id, answered_at);
create index ad_campaigns_kind on ad_campaigns (kind, to_at);
create index ad_campaigns_banner_id on ad_campaigns (banner_id);

create table ad_counts (
  branch_id uuid not null references branches (id) on delete cascade,
  day date not null,
  kind text not null references ad_places (kind),
  views integer not null default 0 check (views >= 0),
  clicks integer not null default 0 check (clicks >= 0),
  primary key (branch_id, day, kind)
);
comment on table ad_counts is 'How often a paid place was seen and opened on one day. Nothing about the person.';

alter table orders add column via text check (via in ('banner', 'brand', 'featured', 'delivery', 'deals'));
comment on column orders.via is 'The customer came to the shop from this paid place. Empty for all other orders.';
create index orders_via on orders (branch_id, created_at) where via is not null;

-- ---------- Protection ----------
create table ad_blocks (
  branch_id uuid primary key references branches (id) on delete cascade,
  at timestamptz not null default now()
);
comment on table ad_blocks is 'Shops whose marketing Klopa stopped. They lose all paid places and cannot send messages or requests. Orders still work.';

create table ad_attempts (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  kind text not null check (kind in ('contact', 'promo', 'word', 'price')),
  place text not null check (place in ('name', 'desc', 'notice', 'dish', 'message', 'reply', 'banner')),
  text text not null check (length(text) <= 120),
  times integer not null default 1 check (times > 0),
  status text not null default 'open' check (status in ('open', 'ignored', 'warned', 'stopped')),
  at timestamptz not null default now(),
  answered_at timestamptz
);
comment on table ad_attempts is 'Texts that were refused, because they advertise past Klopa. The same again within a day only raises "times".';
create index ad_attempts_branch_id on ad_attempts (branch_id, at);
create index ad_attempts_open on ad_attempts (at) where status = 'open';

-- ---------- Alerts for favourite shops ----------
create table favourite_alerts (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  kind text not null check (kind in ('delivery', 'sale')),
  dishes uuid[] not null default '{}',
  at timestamptz not null default now()
);
comment on table favourite_alerts is 'Klopa told customers about free delivery or a discount of a favourite shop. The text is read from the zones and the menu, so it never promises more than the shop gives.';
create index favourite_alerts_branch_id on favourite_alerts (branch_id, at);
create table favourite_alert_receivers (
  alert_id uuid not null references favourite_alerts (id) on delete cascade,
  user_id uuid not null references customers (user_id) on delete cascade,
  primary key (alert_id, user_id)
);
create index favourite_alert_receivers_user_id on favourite_alert_receivers (user_id);

-- ---------- The function can be switched off ----------
alter table shop_billing drop constraint shop_billing_functions_off_check,
  add constraint shop_billing_functions_off_check check (functions_off <@ array['daily', 'languages', 'cash', 'google', 'promotions', 'loyalty', 'reports', 'messages', 'marketing']);
create or replace function private.has_function(branch uuid, name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.shop_billing x where x.branch_id = branch and name = any (x.functions_off))
    and (name in ('cash', 'messages', 'marketing') or exists (select 1 from public.subscription_lines l left join public.packages p on p.id = l.package
      where l.branch_id = branch and l.from_day <= (now() at time zone 'Europe/Sarajevo')::date and (l.to_day is null or l.to_day > (now() at time zone 'Europe/Sarajevo')::date)
        and case name when 'daily' then 'menu' when 'google' then 'reviews' when 'promotions' then 'campaigns' else name end = any (coalesce(p.services, array[l.service]))))
$$;

-- ---------- What visitors see ----------
/** Paid places that work at this moment. Says nothing about prices, dates or who asked. */
create function private.shown_ads() returns table (branch_id uuid, kind text, pos integer, banner_id uuid) language sql stable security definer set search_path = '' as $$
  select c.branch_id, c.kind, c.pos, c.banner_id from public.ad_campaigns c join public.branches b on b.id = c.branch_id
  where c.status = 'approved' and c.stopped_at is null and c.paused_at is null and c.from_at <= now() and c.to_at > now()
    and b.status = 'active' and b.listed and not exists (select 1 from public.ad_blocks x where x.branch_id = c.branch_id)
$$;
revoke all on function private.shown_ads from public;
grant execute on function private.shown_ads to anon, authenticated, app_member;

-- ---------- Rights ----------
-- Asking, counting, recording attempts and alerts is done by the server after it checked the person (src/server/marketing.ts, guard.ts, alerts.ts).
alter table ad_settings enable row level security;
alter table ad_places enable row level security;
alter table ad_towns enable row level security;
alter table ad_banners enable row level security;
alter table ad_campaigns enable row level security;
alter table ad_counts enable row level security;
alter table ad_blocks enable row level security;
alter table ad_attempts enable row level security;
alter table favourite_alerts enable row level security;
alter table favourite_alert_receivers enable row level security;

grant select (id, guest_town, rows) on ad_settings to anon, authenticated;
create policy "everybody reads the order of the rows" on ad_settings for select to anon, authenticated using (true);
grant select, update on ad_settings to app_member;
create policy "admin reads the settings of marketing" on ad_settings for select to app_member using (private.is_admin());
create policy "admin changes the settings of marketing" on ad_settings for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select, update on ad_places to app_member;
create policy "admin reads the prices of places" on ad_places for select to app_member using (private.is_admin());
create policy "admin changes the prices of places" on ad_places for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select (city_id, rows) on ad_towns to anon, authenticated;
create policy "everybody reads the order of a town" on ad_towns for select to anon, authenticated using (true);
grant select, insert, update on ad_towns to app_member;
create policy "admin reads what a town has" on ad_towns for select to app_member using (private.is_admin());
create policy "admin adds what a town has" on ad_towns for insert to app_member with check (private.is_admin());
create policy "admin changes what a town has" on ad_towns for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select on ad_banners to anon, authenticated;
create policy "everybody reads shown banners" on ad_banners for select to anon, authenticated
  using ((branch_id is null and active) or id in (select a.banner_id from private.shown_ads() a));
grant select, insert, update, delete on ad_banners to app_member;
create policy "manager and admin read banners" on ad_banners for select to app_member using (private.is_admin() or private.manages_branch(branch_id));
create policy "admin adds banners" on ad_banners for insert to app_member with check (private.is_admin());
create policy "admin changes banners" on ad_banners for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin deletes banners" on ad_banners for delete to app_member using (private.is_admin());

-- Without "note", which is only for Klopa. Admin reads it through the server.
grant select (id, branch_id, kind, pos, days, price, want_at, status, asked_at, answered_at, from_at, to_at, paused_at, stopped_at, by_klopa, reason, banner_id) on ad_campaigns to app_member;
grant insert, update on ad_campaigns to app_member;
create policy "owner and admin read campaigns" on ad_campaigns for select to app_member using (private.pays_for(branch_id));
create policy "admin adds campaigns" on ad_campaigns for insert to app_member with check (private.is_admin());
create policy "admin changes campaigns" on ad_campaigns for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select on ad_counts to app_member;
create policy "manager reads how often places were seen" on ad_counts for select to app_member using (private.manages_branch(branch_id));

grant select, insert, delete on ad_blocks to app_member;
create policy "manager reads a stop" on ad_blocks for select to app_member using (private.manages_branch(branch_id));
create policy "admin stops marketing" on ad_blocks for insert to app_member with check (private.is_admin());
create policy "admin allows marketing" on ad_blocks for delete to app_member using (private.is_admin());

grant select, update (status, answered_at) on ad_attempts to app_member;
create policy "admin reads attempts, the manager only answers" on ad_attempts for select to app_member
  using (private.is_admin() or (status in ('warned', 'stopped') and private.manages_branch(branch_id)));
create policy "admin answers attempts" on ad_attempts for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select on favourite_alerts to app_member;
create policy "manager reads alerts" on favourite_alerts for select to app_member using (private.manages_branch(branch_id));

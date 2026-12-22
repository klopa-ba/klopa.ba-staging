-- Phase 8, part 1: reviews, complaints, the Google link and private messages to the owner.
-- Customers have no rights here. The server writes for them after all checks (src/server/reviews.ts).

-- ---------- Reviews ----------
create table reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique,
  branch_id uuid not null,
  customer_id uuid references users (id) on delete set null,
  name text not null check (length(name) between 1 and 60),
  stars integer not null check (stars between 1 and 5),
  text text not null default '' check (length(text) <= 300),
  at timestamptz not null default now(),
  reply text not null default '' check (length(reply) <= 300),
  replied_at timestamptz,
  foreign key (order_id, branch_id) references orders (id, branch_id) on delete cascade,
  check ((reply = '') = (replied_at is null))
);
comment on table reviews is 'One for each completed order. Everybody can read it.';
comment on column reviews.name is 'As guests see it: the first name and one letter, "Ana M.". A copy.';
comment on column reviews.reply is 'The answer of the shop. It is written once.';
create index reviews_branch_id on reviews (branch_id, at desc);
create index reviews_customer_id on reviews (customer_id);
create index reviews_order on reviews (order_id, branch_id);

-- ---------- Complaints: from a customer to Klopa ----------
create table complaints (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique,
  branch_id uuid not null,
  customer_id uuid references users (id) on delete set null,
  subject text not null check (subject in ('missing', 'late', 'wrong', 'cash', 'quality', 'outside')),
  text text not null check (length(text) between 5 and 400),
  at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'progress', 'resolved')),
  resolution text not null default '' check (length(resolution) <= 400),
  answered_at timestamptz,
  foreign key (order_id, branch_id) references orders (id, branch_id) on delete cascade,
  check ((status = 'resolved') = (answered_at is not null)),
  check (status <> 'resolved' or length(resolution) >= 3)
);
comment on table complaints is 'One for each order. Klopa answers, and the customer sees the answer beside the order.';
comment on column complaints.subject is '"outside": the shop asked the customer to order without Klopa. The shop does not see this kind.';
create index complaints_status on complaints (status, at desc);
create index complaints_branch_id on complaints (branch_id, at desc);
create index complaints_customer_id on complaints (customer_id);
create index complaints_order on complaints (order_id, branch_id);

-- ---------- Google reviews ----------
create table google_reviews (
  branch_id uuid primary key references branches (id) on delete cascade,
  link text not null default '' check (link = '' or (link like 'https://%' and length(link) <= 500)),
  remind boolean not null default true
);
comment on table google_reviews is 'Where guests of a shop write a Google review. Without a row there is no link.';
comment on column google_reviews.remind is 'One notification in the app, an hour after a completed order.';

create table feedback (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  at timestamptz not null default now(),
  text text not null check (length(text) between 5 and 400),
  name text not null default '' check (length(name) <= 60),
  phone text not null default '' check (length(phone) <= 20)
);
comment on table feedback is 'Private messages of guests. Only the owner of the shop reads them, not even Klopa.';
create index feedback_branch_id on feedback (branch_id, at desc);

create table shop_counts (
  branch_id uuid not null references branches (id) on delete cascade,
  day date not null,
  what text not null check (what in ('rate', 'google')),
  n integer not null default 0 check (n >= 0),
  primary key (branch_id, day, what)
);
comment on table shop_counts is 'How many times in one day: "rate" opened the page "How was it?", "google" went on to Google. Nothing about the person.';

-- ---------- Lists that get one more entry ----------
alter table shop_billing drop constraint shop_billing_functions_off_check,
  add constraint shop_billing_functions_off_check check (functions_off <@ array['daily', 'languages', 'cash', 'google']);
alter table platform_settings drop constraint platform_settings_filters_off_check,
  add constraint platform_settings_filters_off_check check (filters_off <@ array['open', 'price', 'promo', 'prep', 'cuisine', 'halal', 'vegetarian', 'vegan', 'gluten_free', 'distance', 'free', 'delivery', 'rating']);

-- As before. "google" belongs to the paid service "reviews".
create or replace function private.has_function(branch uuid, name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.shop_billing x where x.branch_id = branch and name = any (x.functions_off))
    and (name = 'cash' or exists (select 1 from public.subscription_lines l left join public.packages p on p.id = l.package
      where l.branch_id = branch and l.from_day <= (now() at time zone 'Europe/Sarajevo')::date and (l.to_day is null or l.to_day > (now() at time zone 'Europe/Sarajevo')::date)
        and case name when 'daily' then 'menu' when 'google' then 'reviews' else name end = any (coalesce(p.services, array[l.service]))))
$$;

-- ---------- Rights ----------
alter table reviews enable row level security;
alter table complaints enable row level security;
alter table google_reviews enable row level security;
alter table feedback enable row level security;
alter table shop_counts enable row level security;

-- Guests see a review, but not whose order it was.
grant select (id, branch_id, name, stars, text, at, reply) on reviews to anon, authenticated;
create policy "everybody reads reviews of active shops" on reviews for select to anon, authenticated using (exists (select 1 from branches b where b.id = branch_id));
grant select (id, order_id, branch_id, name, stars, text, at, reply, replied_at), update (reply, replied_at) on reviews to app_member;
create policy "manager reads reviews" on reviews for select to app_member using (private.manages_branch(branch_id));
create policy "manager answers once" on reviews for update to app_member using (private.manages_branch(branch_id) and reply = '') with check (private.manages_branch(branch_id));

grant select, update (status, resolution, answered_at) on complaints to app_member;
create policy "admin reads complaints, the shop most of them" on complaints for select to app_member using (private.is_admin() or (private.manages_branch(branch_id) and subject <> 'outside'));
create policy "admin answers complaints" on complaints for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select on google_reviews to anon, authenticated;
create policy "everybody opens the link of an active shop" on google_reviews for select to anon, authenticated using (private.has_function(branch_id, 'google') and exists (select 1 from branches b where b.id = branch_id));
grant select, insert, update on google_reviews to app_member;
create policy "manager reads the link" on google_reviews for select to app_member using (private.manages_branch(branch_id));
create policy "manager adds the link" on google_reviews for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes the link" on google_reviews for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));

grant select on feedback to app_member;
create policy "only the owner reads messages" on feedback for select to app_member using (exists (select 1 from branches b where b.id = branch_id and private.is_owner(b.business_id)));

grant select on shop_counts to app_member;
create policy "manager reads the numbers" on shop_counts for select to app_member using (private.manages_branch(branch_id));

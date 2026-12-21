-- Phase 2: menus, opening hours, and shops made by Admin.

create table menu_categories (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  name_bs text not null check (length(trim(name_bs)) between 2 and 60),
  name_en text not null default '',
  position integer not null default 0,
  unique (id, branch_id)
);
create index menu_categories_branch_id on menu_categories (branch_id, position);

create table dishes (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null,
  category_id uuid not null,
  name_bs text not null check (length(trim(name_bs)) between 2 and 80),
  name_en text not null default '',
  description_bs text not null default '',
  description_en text not null default '',
  price integer not null check (price > 0 and price < 100000),
  available boolean not null default true,
  recommended boolean not null default false,
  allergens text[] not null default '{}' check (allergens <@ array['gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk', 'nuts',
    'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs']),
  labels text[] not null default '{}' check (labels <@ array['hot', 'vegetarian', 'vegan', 'gluten_free', 'new', 'for_two']),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The category must belong to the same shop. A category with dishes cannot be deleted.
  foreign key (category_id, branch_id) references menu_categories (id, branch_id),
  -- A label must not contradict an allergen. The same rule is in src/core/menu.ts.
  check (not ('vegetarian' = any (labels) and allergens && array['fish', 'crustaceans', 'molluscs'])),
  check (not ('vegan' = any (labels) and allergens && array['milk', 'eggs', 'fish', 'crustaceans', 'molluscs'])),
  check (not ('gluten_free' = any (labels) and allergens && array['gluten']))
);
comment on column dishes.price is 'In feninga: 12,50 KM = 1250';
create index dishes_branch_id on dishes (branch_id, position);
create index dishes_category_id on dishes (category_id);

create table opening_hours (
  branch_id uuid not null references branches (id) on delete cascade,
  weekday integer not null check (weekday between 0 and 6),
  opens time not null,
  closes time not null check (closes <> opens),
  primary key (branch_id, weekday)
);
comment on column opening_hours.weekday is '0 = Sunday. A day without a row is closed.';
comment on column opening_hours.closes is 'Earlier than "opens" means the next day, for example 18:00 to 02:00.';

create table closed_days (
  branch_id uuid not null references branches (id) on delete cascade,
  day date not null,
  label text not null default '',
  primary key (branch_id, day)
);

-- ---------- Rights ----------
create function private.manages_branch(branch uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_admin() or exists (select 1 from public.branches b join public.memberships m on m.business_id = b.business_id
     join public.users u on u.id = m.user_id
     where b.id = branch and m.user_id = private.user_id() and not u.disabled
       and (m.role = 'owner' or (m.role = 'manager' and m.branch_id = b.id))) $$;

-- Everybody who works in the shop may mark a dish as sold out, but nothing else on it.
create function private.set_dish_available(dish uuid, value boolean) returns boolean language sql volatile security definer set search_path = '' as
$$ with done as (update public.dishes set available = value where id = dish and private.sees_branch(branch_id) returning 1)
   select exists (select 1 from done) $$;

-- Only Admin decides if a shop is visible.
create function private.set_shop_status(branch uuid, new_status text, new_listed boolean) returns boolean language sql volatile security definer set search_path = '' as
$$ with done as (update public.branches set status = new_status, listed = new_listed where id = branch and private.is_admin() returning 1)
   select exists (select 1 from done) $$;

revoke all on function private.manages_branch, private.set_dish_available, private.set_shop_status from public;
grant execute on function private.manages_branch, private.set_dish_available, private.set_shop_status to app_member;

alter table menu_categories enable row level security;
alter table dishes enable row level security;
alter table opening_hours enable row level security;
alter table closed_days enable row level security;

-- Visitors read the menu of active shops that have the service "menu".
grant select on menu_categories, dishes, opening_hours, closed_days to anon, authenticated;
create policy "everybody reads menus of active shops" on menu_categories for select to anon, authenticated
  using (exists (select 1 from branches b join branch_services s on s.branch_id = b.id where b.id = menu_categories.branch_id and b.status = 'active' and s.service = 'menu'));
create policy "everybody reads dishes of active shops" on dishes for select to anon, authenticated
  using (exists (select 1 from branches b join branch_services s on s.branch_id = b.id where b.id = dishes.branch_id and b.status = 'active' and s.service = 'menu'));
create policy "everybody reads hours of active shops" on opening_hours for select to anon, authenticated
  using (exists (select 1 from branches b where b.id = branch_id and b.status = 'active'));
create policy "everybody reads closed days of active shops" on closed_days for select to anon, authenticated
  using (exists (select 1 from branches b where b.id = branch_id and b.status = 'active'));

grant select, insert, update, delete on menu_categories, dishes, opening_hours, closed_days to app_member;
create policy "staff read the menu" on menu_categories for select to app_member using (private.sees_branch(branch_id));
create policy "staff read dishes" on dishes for select to app_member using (private.sees_branch(branch_id));
create policy "staff read hours" on opening_hours for select to app_member using (private.sees_branch(branch_id));
create policy "staff read closed days" on closed_days for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds categories" on menu_categories for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes categories" on menu_categories for update to app_member
  using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));
create policy "manager deletes categories" on menu_categories for delete to app_member using (private.manages_branch(branch_id));
create policy "manager adds dishes" on dishes for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager changes dishes" on dishes for update to app_member
  using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));
create policy "manager deletes dishes" on dishes for delete to app_member using (private.manages_branch(branch_id));
create policy "manager adds hours" on opening_hours for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager deletes hours" on opening_hours for delete to app_member using (private.manages_branch(branch_id));
create policy "manager adds closed days" on closed_days for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager deletes closed days" on closed_days for delete to app_member using (private.manages_branch(branch_id));

-- The shop changes its own details. Its web address, status and visibility stay with Admin.
grant update (name, phone, address, description_bs, description_en) on branches to app_member;
create policy "manager changes shop details" on branches for update to app_member
  using (private.manages_branch(id)) with check (private.manages_branch(id));

-- Admin makes businesses, shops and owners.
grant insert on businesses, branches, branch_types, branch_services to app_member;
grant delete on branch_types, branch_services to app_member;
create policy "admin adds businesses" on businesses for insert to app_member with check (private.is_admin());
create policy "admin adds shops" on branches for insert to app_member with check (private.is_admin());
create policy "admin adds types" on branch_types for insert to app_member with check (private.is_admin());
create policy "admin removes types" on branch_types for delete to app_member using (private.is_admin());
create policy "admin adds services" on branch_services for insert to app_member with check (private.is_admin());
create policy "admin removes services" on branch_services for delete to app_member using (private.is_admin());
create policy "admin makes owners" on memberships for insert to app_member
  with check (role = 'owner' and private.is_admin() and not exists (select 1 from platform_admins a where a.user_id = memberships.user_id));
create policy "admin helps shop accounts" on users for update to app_member
  using (private.is_admin() and exists (select 1 from memberships m where m.user_id = users.id))
  with check (private.is_admin() and exists (select 1 from memberships m where m.user_id = users.id));

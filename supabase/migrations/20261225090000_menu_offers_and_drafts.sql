-- Phase 2: old price, highlight text, daily offer, and a draft of the menu.

-- ---------- Highlight and daily offer ----------
alter table dishes
  add column highlight_bs text not null default '' check (length(highlight_bs) <= 30),
  add column highlight_en text not null default '' check (length(highlight_en) <= 30),
  add column weekdays integer[] check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]),
  alter column category_id drop not null,
  add check ((weekdays is null) = (category_id is not null));
comment on column dishes.weekdays is 'Daily offer: only on these days (0 = Sunday), and without a category. Empty: a dish of the menu.';

-- ---------- Old price ----------
alter table dishes
  add column old_price integer,
  add check (old_price > price and old_price < 100000),
  add check (old_price is null or weekdays is null);
comment on column dishes.old_price is 'Shown crossed out. Never higher than the lowest regular price of the last 30 days.';

create table dish_prices (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid not null references dishes (id) on delete cascade,
  price integer not null,
  since timestamptz not null default clock_timestamp(),
  until timestamptz
);
comment on table dish_prices is 'Regular prices of a dish: the price, or the old price while it is reduced. Written only by a trigger.';
create index dish_prices_dish_id on dish_prices (dish_id);
insert into dish_prices (dish_id, price) select id, price from dishes;

-- ---------- Draft: a second copy of the menu that guests do not see ----------
create table menu_drafts (
  branch_id uuid primary key references branches (id) on delete cascade,
  started_at timestamptz not null default now()
);
comment on table menu_drafts is 'A row here: the owner or manager is preparing a new menu for this shop.';

create table menu_versions (
  branch_id uuid primary key references branches (id) on delete cascade,
  saved_at timestamptz not null default now(),
  menu jsonb not null
);
comment on table menu_versions is 'The menu as it was before the last draft was published. It can be brought back into a new draft.';

alter table menu_categories
  add column draft boolean not null default false,
  add column original_id uuid unique,
  add foreign key (original_id, branch_id) references menu_categories (id, branch_id) on delete cascade,
  add check (original_id is null or draft);
alter table dishes
  add column draft boolean not null default false,
  add column original_id uuid unique,
  add foreign key (original_id, branch_id) references dishes (id, branch_id) on delete cascade,
  add check (original_id is null or draft),
  add check (not (draft and weekdays is not null));
comment on column dishes.original_id is 'In a draft: the dish that guests see now. Empty: new in the draft.';

alter policy "everybody reads menus of active shops" on menu_categories
  using (not draft and exists (select 1 from branches b join branch_services s on s.branch_id = b.id where b.id = menu_categories.branch_id and b.status = 'active' and s.service = 'menu'));
alter policy "everybody reads dishes of active shops" on dishes
  using (not draft and exists (select 1 from branches b join branch_services s on s.branch_id = b.id where b.id = dishes.branch_id and b.status = 'active' and s.service = 'menu'));

-- ---------- PostgreSQL itself checks the old price ----------
create function private.check_old_price() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.old_price is not null and (tg_op = 'INSERT' or (new.price, new.old_price) is distinct from (old.price, old.old_price))
     and new.old_price > coalesce((select min(p.price) from public.dish_prices p
       where p.dish_id = coalesce(new.original_id, new.id) and (p.until is null or p.until > now() - interval '30 days')), 0) then
    raise exception 'The old price is higher than the price of the last 30 days.' using errcode = 'KL030';
  end if;
  return new;
end $$;
create trigger check_old_price before insert or update of price, old_price on dishes for each row execute function private.check_old_price();

create function private.remember_price() returns trigger language plpgsql security definer set search_path = '' as $$
declare regular integer := coalesce(new.old_price, new.price);
begin
  if new.draft or exists (select 1 from public.dish_prices p where p.dish_id = new.id and p.until is null and p.price = regular) then return null; end if;
  update public.dish_prices set until = clock_timestamp() where dish_id = new.id and until is null;
  insert into public.dish_prices (dish_id, price) values (new.id, regular);
  return null;
end $$;
create trigger remember_price after insert or update of price, old_price, draft on dishes for each row execute function private.remember_price();
revoke all on function private.check_old_price, private.remember_price from public;

-- ---------- Rights ----------
alter table dish_prices enable row level security;
alter table menu_drafts enable row level security;
alter table menu_versions enable row level security;
grant select on dish_prices to app_member;
create policy "staff read prices" on dish_prices for select to app_member using (exists (select 1 from dishes d where d.id = dish_id));
grant select, insert, delete on menu_drafts to app_member;
create policy "staff see that there is a draft" on menu_drafts for select to app_member using (private.sees_branch(branch_id));
create policy "manager starts a draft" on menu_drafts for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager ends a draft" on menu_drafts for delete to app_member using (private.manages_branch(branch_id));
grant select, insert, update on menu_versions to app_member;
create policy "manager reads the previous menu" on menu_versions for select to app_member using (private.manages_branch(branch_id));
create policy "manager saves the previous menu" on menu_versions for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager replaces the previous menu" on menu_versions for update to app_member using (private.manages_branch(branch_id)) with check (private.manages_branch(branch_id));

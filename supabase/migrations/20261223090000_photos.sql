-- Phase 2: photos of dishes, and one cover photo for each shop.
-- They are small (made smaller on the phone), so the database can hold them. See docs/ARCHITECTURE.md for the limit.

alter table dishes add unique (id, branch_id);

create table photos (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches (id) on delete cascade,
  dish_id uuid,
  small bytea not null check (octet_length(small) <= 130000),
  large bytea not null check (octet_length(large) <= 400000),
  created_at timestamptz not null default now(),
  -- The dish must belong to the same shop. Its photo is deleted with it.
  foreign key (dish_id, branch_id) references dishes (id, branch_id) on delete cascade
);
comment on column photos.id is 'Part of the web address. A new photo gets a new id, so browsers may keep the old one forever.';
comment on column photos.dish_id is 'Empty: the cover photo of the shop.';
create unique index photos_dish_id on photos (dish_id);
create unique index photos_cover on photos (branch_id) where dish_id is null;
create index photos_branch_id on photos (branch_id);

alter table photos enable row level security;
grant select on photos to anon, authenticated;
-- Whoever may read the dish may read its photo: the rules of "dishes" apply inside the policy too.
create policy "everybody reads photos of active shops" on photos for select to anon, authenticated
  using (exists (select 1 from branches b where b.id = photos.branch_id and b.status = 'active')
    and (dish_id is null or exists (select 1 from dishes d where d.id = photos.dish_id)));

grant select, insert, delete on photos to app_member;
create policy "staff read photos" on photos for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds photos" on photos for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager deletes photos" on photos for delete to app_member using (private.manages_branch(branch_id));

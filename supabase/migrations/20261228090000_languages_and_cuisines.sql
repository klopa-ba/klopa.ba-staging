-- The end of phase 2: menu in German and Turkish, cuisines, halal, food that is not on the menu, and the usual preparation time.

-- ---------- Languages of the menu. Bosnian and English are always there ----------
alter table branches
  add column languages text[] not null default '{}' check (languages <@ array['de', 'tr'] and cardinality(languages) <= 2),
  add column halal boolean not null default false,
  add column prep_minutes integer not null default 20 check (prep_minutes between 5 and 120);
comment on column branches.languages is 'More languages of the menu, beside Bosnian and English.';
comment on column branches.halal is 'All food in the shop is halal. The shop says so itself.';
comment on column branches.prep_minutes is 'Usual preparation time. Counts only for shops that take orders.';

alter table menu_categories add column translations jsonb not null default '{}' check (jsonb_typeof(translations) = 'object' and length(translations::text) <= 2000);
alter table dishes add column translations jsonb not null default '{}' check (jsonb_typeof(translations) = 'object' and length(translations::text) <= 4000);
comment on column menu_categories.translations is 'For example {"de": {"name": "Suppen"}}. A missing text is shown in English.';
comment on column dishes.translations is 'For example {"de": {"name": "Suppe", "desc": "Mit Brot"}}. A missing text is shown in English.';

-- ---------- Cuisines, and food that a shop has beside the menu ----------
create table cuisine_types (
  id text primary key,
  name_bs text not null,
  name_en text not null default '',
  position integer not null default 0,
  active boolean not null default true
);
comment on table cuisine_types is 'Where the food comes from. A filter on the home page.';
insert into cuisine_types (id, name_bs, name_en, position) values
  ('bosnian', 'Bosanska', 'Bosnian', 1), ('balkan', 'Balkanska', 'Balkan', 2), ('italian', 'Italijanska', 'Italian', 3), ('mediterranean', 'Mediteranska', 'Mediterranean', 4),
  ('turkish', 'Turska', 'Turkish', 5), ('american', 'Američka', 'American', 6), ('asian', 'Azijska', 'Asian', 7), ('mexican', 'Meksička', 'Mexican', 8), ('international', 'Internacionalna', 'International', 9);

create table branch_cuisines (
  branch_id uuid not null references branches (id) on delete cascade,
  cuisine_id text not null references cuisine_types (id) on delete cascade,
  primary key (branch_id, cuisine_id)
);
create index branch_cuisines_cuisine_id on branch_cuisines (cuisine_id);
create table branch_foods (
  branch_id uuid not null references branches (id) on delete cascade,
  food_id text not null references food_types (id) on delete cascade,
  primary key (branch_id, food_id)
);
comment on table branch_foods is 'Food and drink that the shop has but that is not on its menu. Dishes on the menu are recognised by themselves.';
create index branch_foods_food_id on branch_foods (food_id);

-- ---------- Rights ----------
alter table cuisine_types enable row level security;
alter table branch_cuisines enable row level security;
alter table branch_foods enable row level security;

grant select on cuisine_types, branch_cuisines, branch_foods to anon, authenticated;
grant select (languages, halal, prep_minutes) on branches to anon, authenticated;
create policy "everybody reads active cuisines" on cuisine_types for select to anon, authenticated using (active);
create policy "everybody reads cuisines of active shops" on branch_cuisines for select to anon, authenticated
  using (exists (select 1 from branches b where b.id = branch_id and b.status = 'active'));
create policy "everybody reads food of active shops" on branch_foods for select to anon, authenticated
  using (exists (select 1 from branches b where b.id = branch_id and b.status = 'active'));

grant select, insert, update, delete on cuisine_types to app_member;
create policy "members read cuisines" on cuisine_types for select to app_member using (true);
create policy "admin adds cuisines" on cuisine_types for insert to app_member with check (private.is_admin());
create policy "admin changes cuisines" on cuisine_types for update to app_member using (private.is_admin()) with check (private.is_admin());
create policy "admin deletes cuisines" on cuisine_types for delete to app_member using (private.is_admin());

grant update (languages, halal, prep_minutes) on branches to app_member;
grant select, insert, delete on branch_cuisines, branch_foods to app_member;
create policy "staff read cuisines" on branch_cuisines for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds cuisines" on branch_cuisines for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager removes cuisines" on branch_cuisines for delete to app_member using (private.manages_branch(branch_id));
create policy "staff read food" on branch_foods for select to app_member using (private.sees_branch(branch_id));
create policy "manager adds food" on branch_foods for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager removes food" on branch_foods for delete to app_member using (private.manages_branch(branch_id));

-- The shop now chooses its own business types. "manages_branch" is true for Admin too.
drop policy "admin adds types" on branch_types;
drop policy "admin removes types" on branch_types;
create policy "manager adds types" on branch_types for insert to app_member with check (private.manages_branch(branch_id));
create policy "manager removes types" on branch_types for delete to app_member using (private.manages_branch(branch_id));

-- ---------- More filters that Admin can switch off ----------
alter table platform_settings drop constraint platform_settings_filters_off_check,
  add constraint platform_settings_filters_off_check check (filters_off <@ array['open', 'price', 'promo', 'prep', 'cuisine', 'halal', 'vegetarian', 'vegan', 'gluten_free']);

-- ---------- The invented test shops get the same values as in the prototype ----------
update branches b set prep_minutes = v.prep, halal = v.halal from (values
  ('pizzeria-roma', 25, false), ('kafe-panonika', 15, false), ('soni-han', 20, true), ('kod-nane', 20, true)) as v (slug, prep, halal)
  where b.slug = v.slug and b.id::text like '00000000-0000-4000-8000-%';
insert into branch_cuisines (branch_id, cuisine_id) select b.id, v.cuisine from branches b join (values
  ('pizzeria-roma', 'italian'), ('kafe-panonika', 'international'), ('soni-han', 'bosnian'), ('soni-han', 'balkan'), ('kod-nane', 'bosnian')) as v (slug, cuisine)
  on v.slug = b.slug where b.id::text like '00000000-0000-4000-8000-%';

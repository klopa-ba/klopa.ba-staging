-- Invented delivery zones of two test shops, and the driver's screen of Soni Han. Runs once: on a new database, and on one from phase 5.
insert into delivery_maps (branch_id, lat, lng, rings)
select s.branch::uuid, s.lat, s.lng, (
  select jsonb_object_agg(z.n, (select jsonb_agg(jsonb_build_array(round((s.lat + z.km / 111.2 * cos(radians(c * 30)))::numeric, 5), round((s.lng + z.km / (111.2 * cos(radians(s.lat))) * sin(radians(c * 30)))::numeric, 5)) order by c) from generate_series(0, 11) c))
  from (values ('1', 1.2), ('2', 2.4), ('3', 4.0)) as z (n, km) where z.n <= s.last)
from (values ('00000000-0000-4000-8000-000000000101', 44.5388, 18.6741, '3'), ('00000000-0000-4000-8000-000000000103', 44.5402, 18.6655, '2')) as s (branch, lat, lng, last)
join branch_services x on x.branch_id = s.branch::uuid and x.service = 'delivery' on conflict do nothing;

insert into delivery_zones (branch_id, number, fee, min_order, minutes, free_from)
select v.branch::uuid, v.number, v.fee, v.least, v.minutes, v.free from (values
  ('00000000-0000-4000-8000-000000000101', 1, 200, 1000, 10, 3000), ('00000000-0000-4000-8000-000000000101', 2, 300, 1500, 15, 4000), ('00000000-0000-4000-8000-000000000101', 3, 500, 2000, 25, null),
  ('00000000-0000-4000-8000-000000000103', 1, 150, 800, 8, 2500), ('00000000-0000-4000-8000-000000000103', 2, 300, 1200, 15, null), ('00000000-0000-4000-8000-000000000103', 3, 400, 1500, 20, null)
) as v (branch, number, fee, least, minutes, free) where exists (select 1 from delivery_maps m where m.branch_id = v.branch::uuid) on conflict do nothing;

-- Not when the shop already chose its own steps.
insert into order_rules (branch_id, workflow, screens) select id, 'full', '{driver}' from branches where id = '00000000-0000-4000-8000-000000000103' on conflict do nothing;

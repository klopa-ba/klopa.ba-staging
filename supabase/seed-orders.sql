-- Sizes, extras, ingredients, tables and invented past orders of the test shops, taken from the prototype.
-- Runs once: on a new database, and on one from phase 3. What a shop already has is not changed.
insert into option_groups (id, branch_id, name_bs, name_en, kind, choices, position) values
  ('00000000-0000-4000-8000-000000004001', '00000000-0000-4000-8000-000000000101', 'Veličina', 'Size', 'single', '[{"id":"00000000-0000-4000-8000-000000005001","name_bs":"Mala (25 cm)","name_en":"Small (25 cm)","price":0},{"id":"00000000-0000-4000-8000-000000005002","name_bs":"Srednja (32 cm)","name_en":"Medium (32 cm)","price":350},{"id":"00000000-0000-4000-8000-000000005003","name_bs":"Porodična (45 cm)","name_en":"Family (45 cm)","price":900}]', 1),
  ('00000000-0000-4000-8000-000000004002', '00000000-0000-4000-8000-000000000101', 'Dodaci', 'Extras', 'multi', '[{"id":"00000000-0000-4000-8000-000000005004","name_bs":"Dodatni sir","name_en":"Extra cheese","price":150},{"id":"00000000-0000-4000-8000-000000005005","name_bs":"Pureća šunka","name_en":"Turkey ham","price":200},{"id":"00000000-0000-4000-8000-000000005006","name_bs":"Šampinjoni","name_en":"Mushrooms","price":100},{"id":"00000000-0000-4000-8000-000000005007","name_bs":"Masline","name_en":"Olives","price":100},{"id":"00000000-0000-4000-8000-000000005008","name_bs":"Pavlaka","name_en":"Sour cream","price":100}]', 2),
  ('00000000-0000-4000-8000-000000004003', '00000000-0000-4000-8000-000000000102', 'Mlijeko', 'Milk', 'single', '[{"id":"00000000-0000-4000-8000-000000005032","name_bs":"Obično","name_en":"Regular","price":0},{"id":"00000000-0000-4000-8000-000000005033","name_bs":"Bez laktoze","name_en":"Lactose-free","price":50},{"id":"00000000-0000-4000-8000-000000005034","name_bs":"Zobeno","name_en":"Oat","price":100}]', 3),
  ('00000000-0000-4000-8000-000000004004', '00000000-0000-4000-8000-000000000103', 'Porcija', 'Portion', 'single', '[{"id":"00000000-0000-4000-8000-000000005038","name_bs":"Mala","name_en":"Small","price":0},{"id":"00000000-0000-4000-8000-000000005039","name_bs":"Velika","name_en":"Large","price":400}]', 4),
  ('00000000-0000-4000-8000-000000004005', '00000000-0000-4000-8000-000000000103', 'Uz to', 'Add', 'multi', '[{"id":"00000000-0000-4000-8000-000000005040","name_bs":"Kajmak","name_en":"Kajmak cream","price":200},{"id":"00000000-0000-4000-8000-000000005041","name_bs":"Ajvar","name_en":"Ajvar","price":150},{"id":"00000000-0000-4000-8000-000000005042","name_bs":"Luk","name_en":"Onion","price":0},{"id":"00000000-0000-4000-8000-000000005043","name_bs":"Dodatni somun","name_en":"Extra somun bread","price":100}]', 5),
  ('00000000-0000-4000-8000-000000004006', '00000000-0000-4000-8000-000000000105', 'Prilog', 'Side', 'single', '[{"id":"00000000-0000-4000-8000-000000005071","name_bs":"Blitva s krompirom","name_en":"Chard with potatoes","price":0},{"id":"00000000-0000-4000-8000-000000005072","name_bs":"Pomfrit","name_en":"Fries","price":0},{"id":"00000000-0000-4000-8000-000000005073","name_bs":"Salata","name_en":"Salad","price":0}]', 6);

update dishes d set groups = v.groups::uuid[], parts = v.parts::jsonb from (values
  ('00000000-0000-4000-8000-000000003001', '{00000000-0000-4000-8000-000000004001,00000000-0000-4000-8000-000000004002}', '[{"id":"00000000-0000-4000-8000-000000005009","name_bs":"bosiljak","name_en":"basil"}]'),
  ('00000000-0000-4000-8000-000000003002', '{00000000-0000-4000-8000-000000004001,00000000-0000-4000-8000-000000004002}', '[{"id":"00000000-0000-4000-8000-000000005010","name_bs":"šunka","name_en":"ham"},{"id":"00000000-0000-4000-8000-000000005011","name_bs":"šampinjoni","name_en":"mushrooms"}]'),
  ('00000000-0000-4000-8000-000000003003', '{00000000-0000-4000-8000-000000004001,00000000-0000-4000-8000-000000004002}', '[{"id":"00000000-0000-4000-8000-000000005012","name_bs":"gorgonzola","name_en":"gorgonzola"}]'),
  ('00000000-0000-4000-8000-000000003004', '{00000000-0000-4000-8000-000000004001,00000000-0000-4000-8000-000000004002}', '[{"id":"00000000-0000-4000-8000-000000005013","name_bs":"feferoni","name_en":"chillies"},{"id":"00000000-0000-4000-8000-000000005014","name_bs":"sudžuk","name_en":"sudžuk"}]'),
  ('00000000-0000-4000-8000-000000003005', '{00000000-0000-4000-8000-000000004001,00000000-0000-4000-8000-000000004002}', '[{"id":"00000000-0000-4000-8000-000000005015","name_bs":"kajmak","name_en":"kajmak"},{"id":"00000000-0000-4000-8000-000000005016","name_bs":"pečena paprika","name_en":"roasted pepper"}]'),
  ('00000000-0000-4000-8000-000000003006', '{00000000-0000-4000-8000-000000004001,00000000-0000-4000-8000-000000004002}', '[{"id":"00000000-0000-4000-8000-000000005017","name_bs":"tikvice","name_en":"courgette"},{"id":"00000000-0000-4000-8000-000000005018","name_bs":"šampinjoni","name_en":"mushrooms"},{"id":"00000000-0000-4000-8000-000000005019","name_bs":"kukuruz","name_en":"sweetcorn"},{"id":"00000000-0000-4000-8000-000000005020","name_bs":"masline","name_en":"olives"}]'),
  ('00000000-0000-4000-8000-000000003007', '{00000000-0000-4000-8000-000000004001,00000000-0000-4000-8000-000000004002}', '[{"id":"00000000-0000-4000-8000-000000005021","name_bs":"crveni luk","name_en":"red onion"},{"id":"00000000-0000-4000-8000-000000005022","name_bs":"masline","name_en":"olives"}]'),
  ('00000000-0000-4000-8000-000000003008', '{00000000-0000-4000-8000-000000004002}', '[{"id":"00000000-0000-4000-8000-000000005023","name_bs":"šunka","name_en":"ham"},{"id":"00000000-0000-4000-8000-000000005024","name_bs":"gljive","name_en":"mushrooms"}]'),
  ('00000000-0000-4000-8000-000000003009', '{}', '[{"id":"00000000-0000-4000-8000-000000005025","name_bs":"slanina","name_en":"bacon"},{"id":"00000000-0000-4000-8000-000000005026","name_bs":"parmezan","name_en":"parmesan"}]'),
  ('00000000-0000-4000-8000-000000003014', '{}', '[{"id":"00000000-0000-4000-8000-000000005027","name_bs":"krutoni","name_en":"croutons"},{"id":"00000000-0000-4000-8000-000000005028","name_bs":"parmezan","name_en":"parmesan"}]'),
  ('00000000-0000-4000-8000-000000003015', '{}', '[{"id":"00000000-0000-4000-8000-000000005029","name_bs":"crveni luk","name_en":"red onion"},{"id":"00000000-0000-4000-8000-000000005030","name_bs":"masline","name_en":"olives"},{"id":"00000000-0000-4000-8000-000000005031","name_bs":"feta","name_en":"feta"}]'),
  ('00000000-0000-4000-8000-000000003026', '{00000000-0000-4000-8000-000000004003}', '[]'),
  ('00000000-0000-4000-8000-000000003027', '{00000000-0000-4000-8000-000000004003}', '[]'),
  ('00000000-0000-4000-8000-000000003028', '{00000000-0000-4000-8000-000000004003}', '[]'),
  ('00000000-0000-4000-8000-000000003029', '{00000000-0000-4000-8000-000000004003}', '[]'),
  ('00000000-0000-4000-8000-000000003031', '{00000000-0000-4000-8000-000000004003}', '[]'),
  ('00000000-0000-4000-8000-000000003036', '{}', '[{"id":"00000000-0000-4000-8000-000000005035","name_bs":"rukola","name_en":"rocket"},{"id":"00000000-0000-4000-8000-000000005036","name_bs":"sir","name_en":"cheese"}]'),
  ('00000000-0000-4000-8000-000000003040', '{}', '[{"id":"00000000-0000-4000-8000-000000005037","name_bs":"plazma keks","name_en":"crushed biscuits"}]'),
  ('00000000-0000-4000-8000-000000003046', '{00000000-0000-4000-8000-000000004004,00000000-0000-4000-8000-000000004005}', '[{"id":"00000000-0000-4000-8000-000000005044","name_bs":"luk","name_en":"onion"},{"id":"00000000-0000-4000-8000-000000005045","name_bs":"somun","name_en":"flatbread"}]'),
  ('00000000-0000-4000-8000-000000003047', '{00000000-0000-4000-8000-000000004005}', '[{"id":"00000000-0000-4000-8000-000000005046","name_bs":"luk","name_en":"onion"},{"id":"00000000-0000-4000-8000-000000005047","name_bs":"somun","name_en":"flatbread"}]'),
  ('00000000-0000-4000-8000-000000003048', '{00000000-0000-4000-8000-000000004005}', '[{"id":"00000000-0000-4000-8000-000000005048","name_bs":"luk","name_en":"onion"}]'),
  ('00000000-0000-4000-8000-000000003049', '{00000000-0000-4000-8000-000000004005}', '[{"id":"00000000-0000-4000-8000-000000005049","name_bs":"paprika","name_en":"pepper"},{"id":"00000000-0000-4000-8000-000000005050","name_bs":"luk","name_en":"onion"}]'),
  ('00000000-0000-4000-8000-000000003050', '{00000000-0000-4000-8000-000000004005}', '[]'),
  ('00000000-0000-4000-8000-000000003051', '{00000000-0000-4000-8000-000000004005}', '[]'),
  ('00000000-0000-4000-8000-000000003052', '{00000000-0000-4000-8000-000000004005}', '[{"id":"00000000-0000-4000-8000-000000005051","name_bs":"suho meso","name_en":"smoked beef"},{"id":"00000000-0000-4000-8000-000000005052","name_bs":"luk","name_en":"onion"}]'),
  ('00000000-0000-4000-8000-000000003053', '{}', '[{"id":"00000000-0000-4000-8000-000000005053","name_bs":"pavlaka","name_en":"sour cream"},{"id":"00000000-0000-4000-8000-000000005054","name_bs":"bamija","name_en":"okra"}]'),
  ('00000000-0000-4000-8000-000000003056', '{}', '[{"id":"00000000-0000-4000-8000-000000005055","name_bs":"krastavac","name_en":"cucumber"},{"id":"00000000-0000-4000-8000-000000005056","name_bs":"paprika","name_en":"pepper"},{"id":"00000000-0000-4000-8000-000000005057","name_bs":"sir","name_en":"cheese"}]'),
  ('00000000-0000-4000-8000-000000003071', '{}', '[{"id":"00000000-0000-4000-8000-000000005058","name_bs":"pavlaka","name_en":"sour cream"},{"id":"00000000-0000-4000-8000-000000005059","name_bs":"bijeli luk","name_en":"garlic"}]'),
  ('00000000-0000-4000-8000-000000003074', '{}', '[{"id":"00000000-0000-4000-8000-000000005060","name_bs":"pavlaka","name_en":"sour cream"},{"id":"00000000-0000-4000-8000-000000005061","name_bs":"bamija","name_en":"okra"}]'),
  ('00000000-0000-4000-8000-000000003077', '{}', '[{"id":"00000000-0000-4000-8000-000000005062","name_bs":"krastavac","name_en":"cucumber"},{"id":"00000000-0000-4000-8000-000000005063","name_bs":"paprika","name_en":"pepper"},{"id":"00000000-0000-4000-8000-000000005064","name_bs":"sir","name_en":"cheese"}]'),
  ('00000000-0000-4000-8000-000000003089', '{}', '[{"id":"00000000-0000-4000-8000-000000005065","name_bs":"krastavac","name_en":"cucumber"},{"id":"00000000-0000-4000-8000-000000005066","name_bs":"paprika","name_en":"pepper"},{"id":"00000000-0000-4000-8000-000000005067","name_bs":"sir","name_en":"cheese"}]'),
  ('00000000-0000-4000-8000-000000003090', '{}', '[{"id":"00000000-0000-4000-8000-000000005068","name_bs":"crveni luk","name_en":"red onion"},{"id":"00000000-0000-4000-8000-000000005069","name_bs":"masline","name_en":"olives"},{"id":"00000000-0000-4000-8000-000000005070","name_bs":"feta","name_en":"feta"}]'),
  ('00000000-0000-4000-8000-000000003091', '{00000000-0000-4000-8000-000000004006}', '[]')
) as v (id, groups, parts) where d.id = v.id::uuid and not d.draft and d.groups = '{}' and d.parts = '[]';

insert into order_rules (branch_id, workflow, screens) values ('00000000-0000-4000-8000-000000000101', 'full', '{waiter,kitchen}'), ('00000000-0000-4000-8000-000000000102', 'simple', '{}');

with new as (insert into floor_plans (branch_id, floors) values ('00000000-0000-4000-8000-000000000102', '[{"id":"sala","name":"Sala","sections":[],"objects":[]}]') on conflict do nothing returning branch_id)
insert into shop_tables (branch_id, floor_id, area, position, id, name, seats, shape, x, y, w, h)
select new.branch_id, v.* from new, (values
  ('sala', 'Sala', 1, 't1', '1', 2, 'square', 100, 100, 110, 110),
  ('sala', 'Sala', 2, 't2', '2', 2, 'square', 280, 100, 110, 110),
  ('sala', 'Sala', 3, 't3', '3', 2, 'square', 460, 100, 110, 110),
  ('sala', 'Sala', 4, 't4', '4', 2, 'square', 640, 100, 110, 110),
  ('sala', 'Sala', 5, 't5', '5', 2, 'square', 100, 280, 110, 110),
  ('sala', 'Sala', 6, 't6', '6', 2, 'square', 280, 280, 110, 110),
  ('sala', 'Sala', 7, 't7', '7', 4, 'square', 460, 280, 110, 110),
  ('sala', 'Sala', 8, 't8', '8', 4, 'square', 640, 280, 110, 110)
) as v;

with made as (
  insert into orders (branch_id, number, kind, source, table_id, table_name, area, status, total, prep, created_at, taken_at, taken_name, due_at, closed_at, by_timer)
  select v.branch::uuid, v.number, 'order', v.source, t.id, t.name, t.area, v.status, 0, v.prep, a.at, a.at + interval '1 minute', 'Test osoblje', a.at + make_interval(mins => v.prep + 1), a.at + make_interval(mins => v.prep + 1), true
  from (values
    ('00000000-0000-4000-8000-000000000101', 1001, 'guest', 't6', 3, '12:40', 20, 'completed'), ('00000000-0000-4000-8000-000000000101', 1002, 'staff', 't1', 3, '19:05', 15, 'completed'), ('00000000-0000-4000-8000-000000000101', 1003, 'guest', 't14', 2, '20:10', 30, 'completed'),
    ('00000000-0000-4000-8000-000000000101', 1004, 'guest', 't8', 2, '20:30', 20, 'completed'), ('00000000-0000-4000-8000-000000000101', 1005, 'guest', 't23', 1, '13:15', 20, 'completed'), ('00000000-0000-4000-8000-000000000101', 1006, 'staff', 't7', 1, '18:45', 15, 'completed'),
    ('00000000-0000-4000-8000-000000000102', 1001, 'guest', 't2', 2, '09:10', 10, 'completed'), ('00000000-0000-4000-8000-000000000102', 1002, 'guest', 't5', 1, '10:25', 10, 'completed')
  ) as v (branch, number, source, table_id, days, hour, prep, status)
  join shop_tables t on t.branch_id = v.branch::uuid and t.id = v.table_id
  cross join lateral (select ((now() at time zone 'Europe/Sarajevo')::date - v.days + v.hour::time) at time zone 'Europe/Sarajevo' as at) a
  returning id, branch_id, number, created_at, taken_at, closed_at
), items as (
  insert into order_items (order_id, branch_id, position, dish_id, name_bs, name_en, qty, unit, allergens)
  select m.id, m.branch_id, d.n, d.id, d.name_bs, d.name_en, 1 + (m.number + d.n) % 2, d.price, d.allergens
  from made m cross join lateral (select x.*, row_number() over (order by x.position) as n from (select * from dishes d where d.branch_id = m.branch_id and not d.draft and d.weekdays is null order by (d.position * 7 + m.number * 3) % 11, d.position limit 2 + m.number % 2) x) d
)
insert into order_log (order_id, branch_id, at, what, status)
  select id, branch_id, created_at, 'status', 'new' from made union all select id, branch_id, taken_at, 'status', 'preparing' from made union all select id, branch_id, closed_at, 'status', 'completed' from made;
update orders o set total = (select sum(i.qty * i.unit) from order_items i where i.order_id = o.id) where o.total = 0 and o.kind = 'order';

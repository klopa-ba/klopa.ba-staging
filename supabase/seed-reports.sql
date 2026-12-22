-- Invented orders of the last two months, so that the reports of three test shops have something to show. Runs once.
-- They have the numbers K-1 to K-1000. Real orders begin with K-1001. Days with a closed cash page stay as they are.
with slots as materialized (
  select s.branch, x.day, s.tables, s.pickup, gen_random_uuid() as id, random() as way, random() as part, random() as spot, random() as fate, random() as wait, random() as cook, random() as drive, random() as who, random() as promo,
    s.early
  from (values
    ('00000000-0000-4000-8000-000000000101'::uuid, 7.0, 0.40, 0.65, false), ('00000000-0000-4000-8000-000000000102'::uuid, 5.0, 1.0, 1.0, true), ('00000000-0000-4000-8000-000000000103'::uuid, 5.0, 0.0, 0.40, false)
  ) as s (branch, base, tables, pickup, early)
  join branches b on b.id = s.branch
  cross join generate_series(1, 61) as back
  cross join lateral (select (now() at time zone 'Europe/Sarajevo')::date - back as day) x
  cross join lateral generate_series(1, round(s.base * (array[1.15, 0.7, 0.75, 0.85, 0.95, 1.4, 1.5])[extract(dow from x.day)::integer + 1] * (1.12 - back / 300.0))::integer + (back * 7) % 3 - 1) as g
  where not exists (select 1 from cash_days c where c.branch_id = s.branch and c.day = x.day)
), placed as materialized (
  select s.*, case when s.way < s.tables then 'tables' when s.way < s.pickup or z.number is null then 'pickup' else 'delivery' end as channel, z.number as zone, z.fee, z.minutes, z.free_from, m.lat, m.lng, t.id as table_id, t.name as table_name, t.area,
    s.day + make_interval(secs => (3600 * case when s.early then 8.5 + 9 * s.spot when s.part < 0.36 then 11.6 + 2.8 * s.spot when s.part < 0.88 then 17.6 + 3.9 * s.spot else 14.4 + 3.2 * s.spot end)::integer) as clock
  from slots s
  left join delivery_maps m on m.branch_id = s.branch
  left join lateral (select z.* from delivery_zones z where m.branch_id is not null and z.branch_id = s.branch and jsonb_exists(m.rings, z.number::text) order by md5(z.number || s.id::text) limit 1) z on true
  left join lateral (select t.id, t.name, t.area from shop_tables t where t.branch_id = s.branch order by md5(t.id || s.id::text) limit 1) t on true
), timed as materialized (
  select p.*, p.clock at time zone 'Europe/Sarajevo' as at, p.who < 0.8 as by_guest,
    case when p.fate < 0.94 then 'completed' when p.fate < 0.975 or p.channel = 'tables' then 'rejected' when p.fate < 0.99 or p.channel = 'delivery' then 'cancelled' else 'noshow' end as status
  from placed p join opening_hours h on h.branch_id = p.branch and h.weekday = extract(dow from p.day)
  where (p.channel <> 'tables' or p.table_id is not null) and p.clock::time >= h.opens::time and (h.closes::time <= h.opens::time or p.clock::time < h.closes::time)
), food as materialized (
  select o.id, d.dish_id, d.name_bs, d.name_en, d.price, d.allergens, d.n, 1 + (d.luck < 0.25)::integer + (d.luck < 0.07)::integer as qty
  from timed o cross join lateral (
    select y.*, row_number() over (order by y.score desc) as n from (
      select d.id as dish_id, d.name_bs, d.name_en, d.price, d.allergens, r.luck, power(r.luck, 1 + abs(hashtext(d.name_bs)) % 9) as score
      from dishes d cross join lateral (select ('x' || substr(md5(d.id::text || o.id::text), 1, 7))::bit(28)::integer / 268435456.0 as luck) r
      where d.branch_id = o.branch and not d.draft and d.weekdays is null
    ) y order by y.score desc limit 1 + (o.cook * 3)::integer
  ) d
), sums as (
  select id, sum(qty * price) as food from food group by id
), priced as materialized (
  select o.*, s.food, case when o.channel = 'delivery' and s.food < coalesce(o.free_from, 100000000) then o.fee else 0 end as ride_fee,
    case when o.by_guest and o.promo < 0.08 and o.branch = '00000000-0000-4000-8000-000000000101' and s.food >= 1500 then least(500, round(s.food / 10.0))::integer else 0 end as cut,
    row_number() over (partition by o.branch order by o.at) as number,
    o.at + make_interval(secs => (case when o.by_guest then 30 + 200 * o.wait else 0 end)::integer) as taken
  from timed o join sums s on s.id = o.id
), ended as materialized (
  select p.*, p.taken + make_interval(mins => (9 + 16 * p.cook + case when p.part >= 0.36 and p.part < 0.88 then 5 else 0 end)::integer) as ready from priced p where p.number <= 1000
), made as (
  insert into orders (id, branch_id, number, kind, channel, source, table_id, table_name, area, name, phone, phone_key, status, reason, total, prep, created_at, taken_at, taken_name, due_at, closed_at, paid_at, address, lat, lng, zone, zone_minutes, fee, code, code_cut)
  select e.id, e.branch, e.number, 'order', e.channel, case when e.by_guest then 'guest' else 'staff' end,
    case when e.channel = 'tables' then e.table_id end, case when e.channel = 'tables' then e.table_name else '' end, case when e.channel = 'tables' then e.area else '' end,
    case when e.channel = 'tables' then '' else n.name end, case when e.channel = 'tables' then '' else n.phone end, case when e.channel = 'tables' then '' else replace(n.phone, ' ', '') end,
    e.status, case when e.status = 'rejected' then (array['busy', 'missing', 'closing'])[1 + (e.cook * 2.9)::integer % 3] end, e.food + e.ride_fee - e.cut, 25, e.at,
    case when e.status in ('completed', 'noshow') then e.taken end, case when e.status in ('completed', 'noshow') then 'Test osoblje' else '' end, case when e.status in ('completed', 'noshow') then e.taken + interval '25 minutes' end,
    f.closed, case when e.status = 'completed' and e.channel <> 'tables' then f.closed end,
    case when e.channel = 'delivery' then 'Izmišljena ulica ' || (1 + (e.spot * 40)::integer) else '' end, case when e.channel = 'delivery' then e.lat + (e.zone * 0.006) end, case when e.channel = 'delivery' then e.lng end,
    case when e.channel = 'delivery' then e.zone end, case when e.channel = 'delivery' then e.minutes else 0 end, e.ride_fee, case when e.cut > 0 then 'DOBRODOSLI' else '' end, e.cut
  from ended e
  cross join lateral (select case when e.status in ('completed', 'noshow') then e.ready + make_interval(mins => (case e.channel when 'tables' then 2 when 'pickup' then 3 + 9 * e.drive else 4 + e.minutes * (0.7 + 0.8 * e.drive) end)::integer) else e.at + make_interval(secs => (40 + 160 * e.wait)::integer) end as closed) f
  cross join lateral (select v.name, v.phone from (values (0, 'Amra Test', '061 700 401'), (1, 'Edin Test', '061 700 402'), (2, 'Lejla Test', '061 700 403'), (3, 'Haris Test', '061 700 404'), (4, 'Maja Test', '061 700 405'), (5, 'Tarik Test', '061 700 406'), (6, 'Ena Test', '061 700 407'), (7, 'Vedad Test', '061 700 408')) as v (n, name, phone) where v.n = least(7, (e.who * 8)::integer)) n
  returning id, branch_id, created_at, taken_at, closed_at, status
), items as (
  insert into order_items (order_id, branch_id, position, dish_id, name_bs, name_en, qty, unit, allergens)
  select f.id, e.branch, f.n, f.dish_id, f.name_bs, f.name_en, f.qty, f.price, f.allergens from food f join ended e on e.id = f.id
)
insert into order_log (order_id, branch_id, at, what, status)
  select id, branch, at, 'status', 'new' from ended
  union all select id, branch, taken, 'status', 'preparing' from ended where status in ('completed', 'noshow')
  union all select e.id, e.branch, e.ready, 'status', 'ready' from ended e where e.status in ('completed', 'noshow') and exists (select 1 from order_rules r where r.branch_id = e.branch and r.workflow = 'full')
  union all select id, branch_id, closed_at, 'status', status from made;

-- How often the menus of these shops were opened. Days that were already counted stay as they are.
insert into shop_counts (branch_id, day, what, n)
select o.branch_id, (o.created_at at time zone 'Europe/Sarajevo')::date, w.what, case w.what when 'menu' then count(*) filter (where o.source = 'guest') + sum(2 + o.number % 5) else count(*) filter (where o.source = 'guest' and o.channel = 'tables') end
from orders o cross join (values ('menu'), ('qr')) as w (what)
where o.number <= 1000 and o.branch_id in ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000103')
group by 1, 2, 3 having w.what = 'menu' or count(*) filter (where o.source = 'guest' and o.channel = 'tables') > 0 on conflict do nothing;

-- The bell of the staff would show all these old orders as new. It starts from now.
insert into shop_seen (user_id, branch_id)
select distinct m.user_id, b.id from memberships m join branches b on b.business_id = m.business_id and (m.branch_id is null or m.branch_id = b.id)
where b.id in ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000103')
on conflict (user_id, branch_id) do update set seen_at = greatest(shop_seen.seen_at, excluded.seen_at);

-- Invented loyalty programmes and printed cards of the test shops, as in the prototype. They work when the shop has the service "Vjernost gostiju".
insert into loyalty_rules (branch_id, goal, min_spend, kind, value, dish_id, earn_in, use_in)
select v.branch::uuid, v.goal, v.least, v.kind, v.value, d.id, v.earn_in, v.use_in from (values
  ('00000000-0000-4000-8000-000000000101', 8, 1000, 'amount', 1000, null, 'both', 'both'),
  ('00000000-0000-4000-8000-000000000102', 6, 500, 'dish', 0, '00000000-0000-4000-8000-000000003037', 'both', 'both'),
  ('00000000-0000-4000-8000-000000000103', 10, 800, 'dish', 0, '00000000-0000-4000-8000-000000003046', 'both', 'both'),
  ('00000000-0000-4000-8000-000000000104', 8, 1000, 'percent', 2000, null, 'both', 'venue')
) as v (branch, goal, least, kind, value, dish, earn_in, use_in) join branches b on b.id = v.branch::uuid left join dishes d on d.id = v.dish::uuid and d.branch_id = b.id on conflict do nothing;

-- Cards without the app: shop, number, name, phone, opened so many days ago.
insert into loyalty_cards (id, branch_id, no, name, phone, phone_key, joined_at)
select v.id::uuid, v.branch::uuid, v.no, v.name, v.phone, replace(v.phone, ' ', ''), now() - make_interval(days => v.days) from (values
  ('00000000-0000-4000-8000-000000009001', '00000000-0000-4000-8000-000000000101', '48217731', 'Adnan Kurtović', '061 700 310', 9),
  ('00000000-0000-4000-8000-000000009002', '00000000-0000-4000-8000-000000000101', '30562847', 'Senada Husić', '062 700 311', 24),
  ('00000000-0000-4000-8000-000000009003', '00000000-0000-4000-8000-000000000101', '71940688', 'Mirza Alić', '061 700 312', 17),
  ('00000000-0000-4000-8000-000000009004', '00000000-0000-4000-8000-000000000104', '62085311', 'Hajra Selimović', '062 700 313', 20),
  ('00000000-0000-4000-8000-000000009005', '00000000-0000-4000-8000-000000000102', '59371021', 'Jasmin Tokić', '061 700 314', 12)
) as v (id, branch, no, name, phone, days) where exists (select 1 from branches b where b.id = v.branch::uuid) on conflict do nothing;

-- The first card looks suspicious on purpose: one worker, always the smallest bill, and tries that were refused.
with lines (card, days, hour, what, who, bill, spent, why) as (values
  (1, 9, 13.0, 'new', 'Dino Kovač', '', null, ''), (1, 8, 21.0, 'manual', 'Dino Kovač', 'R-2188', 1000, ''), (1, 6, 22.0, 'manual', 'Dino Kovač', 'R-2231', 1000, ''), (1, 4, 20.5, 'manual', 'Dino Kovač', 'R-2291', 1050, ''),
  (1, 4, 21.0, 'refused', 'Dino Kovač', 'R-2291', null, 'loy.no.bill'), (1, 3, 0.6, 'manual', 'Dino Kovač', 'R-2319', 1000, ''), (1, 2, 21.0, 'manual', 'Dino Kovač', 'R-2350', 1000, ''), (1, 2, 22.0, 'refused', 'Dino Kovač', 'R-2350', null, 'loy.no.today'), (1, 1, 21.5, 'refused', 'Dino Kovač', 'R-2350', null, 'loy.no.bill'),
  (2, 24, 13.0, 'new', 'Lana Perić', '', null, ''), (2, 24, 13.5, 'manual', 'Lana Perić', 'R-1840', 2300, ''), (2, 15, 19.0, 'manual', 'Lana Perić', 'R-2010', 3150, ''), (2, 5, 14.0, 'manual', 'Lana Perić', 'R-2262', 1800, ''),
  (3, 17, 13.0, 'new', 'Lana Perić', '', null, ''), (3, 17, 18.0, 'manual', 'Lana Perić', 'R-1975', 2700, ''), (3, 7, 20.0, 'manual', 'Dino Kovač', 'R-2209', 3400, ''),
  (4, 20, 12.0, 'new', 'Nejra Zukić', '', null, ''), (4, 20, 12.5, 'manual', 'Nejra Zukić', '1104', 1600, ''), (4, 10, 13.0, 'manual', 'Faris Begić', '1188', 2100, ''),
  (5, 12, 8.5, 'new', 'Ema Delić', '', null, ''), (5, 12, 9.0, 'manual', 'Ema Delić', '4471', 750, ''), (5, 5, 9.5, 'manual', 'Vedran Jurić', '4602', 800, '')
), ready as (
  select l.*, c.id as card_id, c.branch_id, c.no, (((now() at time zone 'Europe/Sarajevo')::date - l.days) + make_interval(mins => round(l.hour * 60)::integer)) at time zone 'Europe/Sarajevo' as at
  from lines l join loyalty_cards c on c.id = ('00000000-0000-4000-8000-00000000900' || l.card)::uuid
)
insert into loyalty_log (branch_id, at, card_id, no, what, role, who, change, stamps, bill, bill_key, spent, why, late)
select branch_id, at, card_id, no, what, 'staff', who, case what when 'manual' then 1 else 0 end, case when what <> 'refused' then count(*) filter (where what = 'manual') over (partition by card_id order by at) end,
  bill, lower(replace(bill, '-', '')), spent, why, what = 'manual' and hour < 8 from ready order by at;

update loyalty_cards c set stamps = x.n, visits = x.n, last_at = x.last from (select card_id, count(*)::integer as n, max(at) as last from loyalty_log where what = 'manual' group by card_id) x where x.card_id = c.id and c.stamps = 0;

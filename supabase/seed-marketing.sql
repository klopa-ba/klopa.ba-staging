-- Invented places on the home page of the test shops, as gifts, so no invoice changes. One request waits for Admin.
-- Towns come from seed.sql on a new database, so what a town has is added here as well.
insert into ad_towns (city_id, banner_prices)
select c.id, v.p::integer[] from (values ('tuzla', '{5900,9900,17900}'), ('sarajevo', '{7900,13900,24900}'), ('mostar', '{5900,9900,17900}'), ('banjaluka', '{6900,11900,20900}'), ('zenica', '{4900,8500,14900}')) as v (id, p)
join cities c on c.id = v.id on conflict do nothing;
update ad_settings set guest_town = 'tuzla' where guest_town is null and exists (select 1 from cities where id = 'tuzla');

insert into ad_banners (id, branch_id, title_bs, title_en, text_bs, text_en, art, color)
select v.id::uuid, v.branch::uuid, v.t1, v.t2, v.x1, v.x2, v.art, v.color from (values
  ('00000000-0000-4000-8000-0000000ad001', '00000000-0000-4000-8000-000000000101', 'Pizza iz peći na drva', 'Pizza from a wood oven', 'Tijesto odmara cijeli dan.', 'The dough rests all day.', 'pizza', '#f6c66a'),
  ('00000000-0000-4000-8000-0000000ad002', '00000000-0000-4000-8000-000000000104', 'Ručak kao kod nane', 'Lunch like at grandma''s', 'Svaki dan svježe kuhano.', 'Freshly cooked every day.', 'dolma', '#c5d6a4')
) as v (id, branch, t1, t2, x1, x2, art, color) join branches b on b.id = v.branch::uuid on conflict do nothing;
-- A notice of Klopa itself.
insert into ad_banners (id, branch_id, title_bs, title_en, text_bs, text_en, art, color) values
  ('00000000-0000-4000-8000-0000000ad009', null, 'Spremite sitno', 'Have your change ready', 'Plaćate gotovinom, tek kad hrana stigne.', 'Pay in cash, only once the food arrives.', 'wrap', '#f3c2cf') on conflict do nothing;

insert into ad_campaigns (id, branch_id, kind, pos, days, price, want_at, asked_at, status, answered_at, from_at, to_at, by_klopa, note, banner_id)
select v.id::uuid, v.branch::uuid, v.kind, v.pos, 60, 0, now(), now(), 'approved', now(), now(), now() + interval '60 days', true, 'Poklon za probu', v.banner::uuid from (values
  ('00000000-0000-4000-8000-0000000ac001', '00000000-0000-4000-8000-000000000101', 'banner', 1, '00000000-0000-4000-8000-0000000ad001'),
  ('00000000-0000-4000-8000-0000000ac002', '00000000-0000-4000-8000-000000000104', 'banner', 1, '00000000-0000-4000-8000-0000000ad002'),
  ('00000000-0000-4000-8000-0000000ac003', '00000000-0000-4000-8000-000000000102', 'brand', 1, null),
  ('00000000-0000-4000-8000-0000000ac004', '00000000-0000-4000-8000-000000000101', 'brand', 2, null),
  ('00000000-0000-4000-8000-0000000ac005', '00000000-0000-4000-8000-000000000103', 'featured', 1, null),
  ('00000000-0000-4000-8000-0000000ac006', '00000000-0000-4000-8000-000000000104', 'featured', 1, null),
  ('00000000-0000-4000-8000-0000000ac007', '00000000-0000-4000-8000-000000000101', 'delivery', 1, null) -- no test shop has a reduced dish, so the row "deals" stays empty
) as v (id, branch, kind, pos, banner) join branches b on b.id = v.branch::uuid on conflict do nothing;

insert into ad_campaigns (id, branch_id, kind, pos, days, price, want_at)
select '00000000-0000-4000-8000-0000000ac009', id, 'delivery', 2, 7, 1900, now() from branches where id = '00000000-0000-4000-8000-000000000103' on conflict do nothing;

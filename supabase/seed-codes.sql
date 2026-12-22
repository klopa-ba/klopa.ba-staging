-- Invented promo codes of the test shops, as in the prototype. Guests see them when the shop has the service "Akcije i kodovi".
insert into promo_codes (branch_id, code, kind, value, min_order, most, once, shown, place, until)
select v.branch::uuid, v.code, v.kind, v.value, v.least, v.most, v.once, v.shown, v.place, (now() at time zone 'Europe/Sarajevo')::date + 90 from (values
  ('00000000-0000-4000-8000-000000000101', 'DOBRODOSLI', 'percent', 1000, 1500, 500, true, true, 'online'),
  ('00000000-0000-4000-8000-000000000101', 'ROMA5', 'amount', 500, 4000, null, false, false, 'both'),
  ('00000000-0000-4000-8000-000000000101', 'SVRATI', 'percent', 1500, 2000, 800, false, true, 'venue'),
  ('00000000-0000-4000-8000-000000000103', 'SOMUN', 'amount', 300, 2500, null, true, true, 'online')
) as v (branch, code, kind, value, least, most, once, shown, place) where exists (select 1 from branches b where b.id = v.branch::uuid) on conflict do nothing;

insert into shop_notices (branch_id, text_bs, text_en)
select id, 'Petkom i subotom peć radi do ponoći.', 'On Fridays and Saturdays the oven runs until midnight.' from branches where id = '00000000-0000-4000-8000-000000000101' on conflict do nothing;

-- Invented reviews of the test shops. They belong to the invented orders from supabase/seed-orders.sql, so they have no customer.
insert into reviews (order_id, branch_id, name, stars, text, at, reply, replied_at)
select o.id, o.branch_id, v.name, v.stars, v.text, o.closed_at + interval '2 hours', v.reply, case when v.reply <> '' then o.closed_at + interval '20 hours' end
from (values
  ('00000000-0000-4000-8000-000000000101', 1001, 'Test A.', 5, 'Tijesto odlično, stiglo brzo na sto.', 'Hvala vam! Vidimo se opet.'),
  ('00000000-0000-4000-8000-000000000101', 1002, 'Test B.', 4, 'Sve ukusno, samo malo duže čekanje.', 'Hvala na strpljenju, petkom je najveća gužva.'),
  ('00000000-0000-4000-8000-000000000101', 1003, 'Test C.', 5, '', ''),
  ('00000000-0000-4000-8000-000000000101', 1005, 'Test D.', 3, 'Pizza je bila hladna na rubovima.', ''),
  ('00000000-0000-4000-8000-000000000102', 1001, 'Test E.', 5, 'Najbolja kafa u gradu.', 'Hvala!'),
  ('00000000-0000-4000-8000-000000000102', 1002, 'Test F.', 5, 'Doručak svaka pohvala.', '')
) as v (branch, number, name, stars, text, reply)
join orders o on o.branch_id = v.branch::uuid and o.number = v.number and o.status = 'completed' and o.customer_id is null and o.taken_name = 'Test osoblje'
on conflict do nothing;

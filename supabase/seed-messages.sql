-- A few messages as a gift for the test shops, so sending can be tried without buying.
insert into message_stock (branch_id, left_count)
select b.id, v.n from (values ('00000000-0000-4000-8000-000000000101', 5), ('00000000-0000-4000-8000-000000000102', 3), ('00000000-0000-4000-8000-000000000103', 2)) as v (branch, n)
join branches b on b.id = v.branch::uuid
on conflict do nothing;

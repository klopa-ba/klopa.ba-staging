-- Two kinds of reports. "complaints": from a customer to the shop, about an order. The shop answers.
-- "klopa_cases": from a customer or a shop to Klopa, about the platform. Klopa answers.

create table klopa_cases (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('customer', 'shop')),
  user_id uuid references users (id) on delete set null,
  branch_id uuid references branches (id) on delete cascade,
  order_id uuid unique,
  topic text not null,
  text text not null check (length(trim(text)) >= 5 and length(text) <= 1000),
  at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'progress', 'resolved')),
  taken_by uuid references users (id),
  resolution text not null default '' check (length(resolution) <= 400),
  answered_at timestamptz,
  foreign key (order_id, branch_id) references orders (id, branch_id) on delete cascade,
  check (case source when 'customer' then topic in ('outside', 'site', 'account', 'other') else topic in ('site', 'orders', 'guest', 'billing', 'account', 'other') end),
  check (source = 'customer' or (branch_id is not null and order_id is null)),
  check ((topic = 'outside') = (order_id is not null)),
  check (order_id is null or branch_id is not null),
  check ((status = 'resolved') = (answered_at is not null)),
  check (status <> 'resolved' or length(resolution) >= 3)
);
comment on table klopa_cases is 'Reports to Klopa: problems of shops, and problems of customers with the platform. Klopa takes them, answers and closes them.';
comment on column klopa_cases.topic is '"outside": the shop asked the customer to order without Klopa. No shop ever sees what a customer sent to Klopa. "billing" is only for the owner.';
comment on column klopa_cases.resolution is 'The last answer that the sender sees. The earlier ones are in klopa_case_steps.';
comment on column klopa_cases.answered_at is 'When it was solved.';
create index klopa_cases_status on klopa_cases (status, at desc);
create index klopa_cases_branch_id on klopa_cases (branch_id, at desc);
create index klopa_cases_user_id on klopa_cases (user_id);
create index klopa_cases_taken_by on klopa_cases (taken_by);
create index klopa_cases_order on klopa_cases (order_id, branch_id);

-- Every step stays: nobody changes or deletes one.
create table klopa_case_steps (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references klopa_cases (id) on delete cascade,
  user_id uuid not null references users (id),
  at timestamptz not null default clock_timestamp(),
  step text not null check (step in ('take', 'answer', 'note', 'done', 'reopen')),
  text text not null default '' check (length(text) <= 400),
  check (step = 'take' or length(trim(text)) >= 3)
);
comment on table klopa_case_steps is 'What Klopa did about a report. The sender sees only the answers ("answer" and "done").';
create index klopa_case_steps_case_id on klopa_case_steps (case_id, at);
create index klopa_case_steps_user_id on klopa_case_steps (user_id);

create table complaint_steps (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references complaints (id) on delete cascade,
  user_id uuid not null references users (id),
  at timestamptz not null default clock_timestamp(),
  step text not null check (step in ('take', 'answer', 'note', 'done', 'reopen')),
  text text not null default '' check (length(text) <= 400),
  check (step = 'take' or length(trim(text)) >= 3)
);
comment on table complaint_steps is 'What the shop did about a complaint. The customer sees only the answers ("answer" and "done").';
create index complaint_steps_complaint_id on complaint_steps (complaint_id, at);
create index complaint_steps_user_id on complaint_steps (user_id);

-- "Outside Klopa" was a kind of complaint. It moves to the reports for Klopa, with its answer, so the table of the shop has nothing that the shop may not see.
insert into klopa_cases (id, source, user_id, branch_id, order_id, topic, text, at, status, resolution, answered_at)
  select id, 'customer', customer_id, branch_id, order_id, 'outside', text, at, status, resolution, answered_at from complaints where subject = 'outside';
delete from complaints where subject = 'outside';
alter table complaints drop constraint complaints_subject_check;
alter table complaints add constraint complaints_subject_check check (subject in ('missing', 'late', 'wrong', 'cash', 'quality', 'handover', 'other'));
comment on table complaints is 'What a customer reported about an order, one for each order. The shop answers, and Klopa only counts them. Complaints from before this table of steps were answered by Klopa and have no steps.';
comment on column complaints.subject is '"handover": pickup or delivery. An order outside Klopa is in klopa_cases.';

-- ---------- Rights ----------
alter table klopa_cases enable row level security;
alter table klopa_case_steps enable row level security;
alter table complaint_steps enable row level security;

drop policy "admin reads complaints, the shop most of them" on complaints;
drop policy "admin answers complaints" on complaints;
create policy "manager and admin read complaints" on complaints for select to app_member using (private.manages_branch(branch_id));
create policy "manager answers complaints, admin does not" on complaints for update to app_member
  using (private.manages_branch(branch_id) and not private.is_admin()) with check (private.manages_branch(branch_id) and not private.is_admin());

-- The rows of "complaints" and "klopa_cases" inside these rules are already only the ones that the person may see.
grant select, insert on complaint_steps to app_member;
create policy "who sees the complaint sees its steps" on complaint_steps for select to app_member using (exists (select 1 from complaints c where c.id = complaint_id));
create policy "manager adds steps, admin does not" on complaint_steps for insert to app_member
  with check (user_id = private.user_id() and not private.is_admin() and exists (select 1 from complaints c where c.id = complaint_id));

grant select, insert (source, user_id, branch_id, topic, text), update (status, taken_by, resolution, answered_at) on klopa_cases to app_member;
create policy "admin reads all, the shop its own" on klopa_cases for select to app_member
  using (private.is_admin() or (source = 'shop' and case when topic = 'billing' then private.pays_for(branch_id) else private.manages_branch(branch_id) end));
create policy "the shop reports to klopa" on klopa_cases for insert to app_member
  with check (source = 'shop' and user_id = private.user_id() and not private.is_admin() and case when topic = 'billing' then private.pays_for(branch_id) else private.manages_branch(branch_id) end);
create policy "only admin answers cases" on klopa_cases for update to app_member using (private.is_admin()) with check (private.is_admin());

grant select, insert on klopa_case_steps to app_member;
create policy "admin reads all steps, the shop the answers" on klopa_case_steps for select to app_member
  using (private.is_admin() or (step in ('answer', 'done') and exists (select 1 from klopa_cases c where c.id = case_id)));
create policy "only admin adds steps to cases" on klopa_case_steps for insert to app_member with check (private.is_admin() and user_id = private.user_id());

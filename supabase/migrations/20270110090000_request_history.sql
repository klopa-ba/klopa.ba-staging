-- Requests keep their history: who asked and in which role, what was there before, who answered, when, why, and what was published.
-- For about a minute the old version of the app cannot save or answer a request with this. It gets an error, the step is undone, and nothing is lost.

-- The role of this person in this shop, at this moment.
create function private.role_in(branch uuid) returns text language sql stable security definer set search_path = '' as
$$ select coalesce(
     (select m.role from public.branches b join public.memberships m on m.business_id = b.business_id
        where b.id = branch and m.user_id = private.user_id() and (m.branch_id is null or m.branch_id = b.id) order by (m.role = 'owner') desc limit 1),
     case when private.is_admin() then 'admin' end) $$;
revoke all on function private.role_in from public;
grant execute on function private.role_in to app_member;

-- ---------- Requests for services: every one stays, and at most one waits ----------
alter table service_requests drop constraint service_requests_pkey;
alter table service_requests
  add column id uuid primary key default gen_random_uuid(),
  add column status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'replaced')),
  add column role text check (role in ('owner', 'manager', 'admin')),
  add column services_before text[],
  add column listed_before boolean,
  add column package_before text check (package_before = '' or package_before ~ '^[a-z]{2,20}$'),
  add column package_published text check (package_published = '' or package_published ~ '^[a-z]{2,20}$'),
  add column decided_by uuid references users (id),
  add column decided_at timestamptz,
  add column reason text not null default '' check (length(reason) <= 300),
  add constraint service_requests_decided check ((status = 'pending') = (decided_at is null) and (status = 'pending') = (decided_by is null)),
  add constraint service_requests_reason check (status <> 'rejected' or length(trim(reason)) >= 3),
  add constraint service_requests_shop unique (id, branch_id);
comment on table service_requests is 'What a shop asked for. Rows are never deleted, and an answered one never changes.';
comment on column service_requests.role is 'Null: from before it was saved, and not certain.';
comment on column service_requests.services_before is 'What was published when the shop asked. Null: from before it was saved.';
comment on column service_requests.package_before is 'Null: from before it was saved, or somebody asked who does not see prices.';
comment on column service_requests.decided_by is 'Admin, or for a replaced one the person whose request took its place.';
create unique index service_requests_one_waiting on service_requests (branch_id) where status = 'pending';
create index service_requests_branch_id on service_requests (branch_id, at desc);
create index service_requests_decided_by on service_requests (decided_by);

-- Every change of a role makes a new row in memberships. So a role that began before the request is certainly the role of that moment.
update service_requests r set role = (
  select m.role from memberships m join branches b on b.business_id = m.business_id
  where b.id = r.branch_id and m.user_id = r.user_id and (m.branch_id is null or m.branch_id = b.id) and m.created_at <= r.at and m.role in ('owner', 'manager')
  order by (m.role = 'owner') desc limit 1);

-- The reason of a refusal is for those who may ask, not for every worker.
drop policy "staff see the request" on service_requests;
drop policy "manager asks for services" on service_requests;
drop policy "manager changes the request" on service_requests;
drop policy "admin closes the request" on service_requests;
revoke insert, update, delete on service_requests from app_member;
grant insert (branch_id, services, listed, package, user_id, role, services_before, listed_before, package_before) on service_requests to app_member;
grant update (status, decided_by, decided_at, reason, package_published) on service_requests to app_member;
create policy "managers see requests" on service_requests for select to app_member using (private.manages_branch(branch_id));
create policy "manager asks for services" on service_requests for insert to app_member
  with check (private.manages_branch(branch_id) and user_id = private.user_id() and role = private.role_in(branch_id));
create policy "a new request replaces the waiting one" on service_requests for update to app_member
  using (status = 'pending' and private.manages_branch(branch_id))
  with check (status = 'replaced' and decided_by = private.user_id() and reason = '' and package_published is null and private.manages_branch(branch_id));
create policy "admin answers requests" on service_requests for update to app_member
  using (status = 'pending' and private.is_admin()) with check (private.is_admin() and decided_by = private.user_id());

-- ---------- What was published: by whom, and for which request ----------
alter table service_history
  add column user_id uuid references users (id),
  add column request_id uuid,
  add column complete boolean not null default false,
  add constraint service_history_request foreign key (request_id, branch_id) references service_requests (id, branch_id);
alter table service_history alter column complete set default true;
comment on column service_history.user_id is 'Null: from before it was saved, and not certain.';
comment on column service_history.request_id is 'Null: published without a request, or not known when complete is false.';
comment on column service_history.complete is 'False: from before people and requests were saved here.';
create index service_history_user_id on service_history (user_id);
create index service_history_request_id on service_history (request_id, branch_id);

-- The line in the activity was written in the same step, so it has exactly the same time.
update service_history h set user_id = (select min(l.user_id::text)::uuid from audit_log l where l.branch_id = h.branch_id and l.action = 'shop_services' and l.at = h.at having count(distinct l.user_id) = 1);

drop policy "admin writes the history" on service_history;
create policy "admin writes the history" on service_history for insert to app_member with check (private.is_admin() and user_id = private.user_id() and complete);

-- ---------- Requests for the subscription ----------
alter table plan_requests
  add column package_before text check (package_before = '' or package_before ~ '^[a-z]{2,20}$'),
  add column answered_by uuid references users (id),
  add column reason text not null default '' check (length(reason) <= 300),
  add constraint plan_requests_reason check (status <> 'rejected' or answered_by is null or length(trim(reason)) >= 3);
comment on column plan_requests.user_id is 'Always an owner, because only owners may ask.';
comment on column plan_requests.package_before is 'Null: from before it was saved.';
comment on column plan_requests.answered_by is 'Null: it waits, or it is from before this was saved.';
create index plan_requests_answered_by on plan_requests (answered_by);
grant insert (package_before) on plan_requests to app_member;
grant update (answered_by, reason) on plan_requests to app_member;
drop policy "admin answers" on plan_requests;
create policy "admin answers" on plan_requests for update to app_member
  using (status = 'pending' and private.is_admin()) with check (private.is_admin() and answered_by = private.user_id());

-- ---------- Applications of new shops ----------
alter table applications
  add column decided_by uuid references users (id),
  add column reason text not null default '' check (length(reason) <= 300),
  add column cleared_at timestamptz,
  drop constraint applications_name_check,
  drop constraint applications_owner_check,
  add constraint applications_name_check check (cleared_at is not null or length(trim(name)) between 2 and 60),
  add constraint applications_owner_check check (cleared_at is not null or length(trim(owner)) between 2 and 60),
  add constraint applications_reason check (status <> 'rejected' or decided_by is null or cleared_at is not null or length(trim(reason)) >= 3),
  add constraint applications_cleared check (cleared_at is null or (status <> 'new' and concat(name, owner, company, phone, address, description, reason) = ''));
comment on column applications.decided_by is 'Null: it waits, or it is from before this was saved and not certain.';
comment on column applications.reason is 'Only for Klopa. The applicant hears the answer by phone.';
comment on column applications.cleared_at is 'When Admin deleted the personal data. Date, town and decision stay.';
create index applications_decided_by on applications (decided_by);

-- The shop was made from the application, so whoever made it also decided.
update applications a set decided_by = (select min(l.user_id::text)::uuid from audit_log l where l.branch_id = a.branch_id and l.action = 'shop_created' having count(distinct l.user_id) = 1) where a.status = 'accepted';

grant update (decided_by, reason) on applications to app_member;
drop policy "admin decides on applications" on applications;
create policy "admin decides on applications" on applications for update to app_member
  using (status = 'new' and private.is_admin()) with check (private.is_admin() and decided_by = private.user_id());

-- Deleting takes away what a person can be recognised by. The decision stays.
drop policy "admin deletes decided applications" on applications;
revoke delete on applications from app_member;
create function private.clear_application(application uuid) returns boolean language sql volatile security definer set search_path = '' as
$$ with done as (update public.applications set name = '', owner = '', company = '', phone = '', address = '', description = '', reason = '', cleared_at = now()
     where id = application and status <> 'new' and cleared_at is null and private.is_admin() returning 1)
   select exists (select 1 from done) $$;
revoke all on function private.clear_application from public;
grant execute on function private.clear_application to app_member;

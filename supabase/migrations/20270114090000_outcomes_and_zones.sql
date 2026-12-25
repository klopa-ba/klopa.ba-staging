-- An accepted order cannot be declined any more: when it fails, it gets its own outcome with a reason. And every delivery zone can be switched on and off.

-- ---------- Orders that failed after the shop accepted them ----------
alter table orders drop constraint orders_status_check, drop constraint orders_reason_check, drop constraint orders_issue_type_check;
alter table orders
  add constraint orders_status_check check (status in ('new', 'accepted', 'preparing', 'ready', 'delivering', 'completed', 'rejected', 'unfulfilled', 'cancelled', 'noshow')),
  add constraint orders_reason_check check (reason in ('missing', 'zone', 'busy', 'closing', 'delivery', 'other')),
  add constraint orders_issue_type_check check (issue_type in ('noAnswer', 'absent', 'wrongAddress', 'refused', 'payment', 'other'));

-- Until now an order at a table that was "not completed" stayed completed, with a note. Reports counted it as a sale.
update orders set status = 'unfulfilled', reason = 'other', reason_text = issue, issue = '' where kind = 'order' and channel = 'tables' and status = 'completed' and issue <> '';

alter table orders add constraint orders_unfulfilled check (status <> 'unfulfilled' or (reason is not null and (reason <> 'other' or length(trim(reason_text)) >= 3)));
comment on column orders.status is 'rejected: the shop said no to a new order. unfulfilled: the shop accepted it but could not do it. noshow: the customer did not take it or did not pay. cancelled: by the customer, before the shop answered.';
comment on column orders.reason is 'Why the shop declined or did not fulfil the order. The customer sees it.';
comment on column orders.issue_type is 'What went wrong with the customer. The customer sees the kind, but not the text in "issue".';

drop index orders_open;
create index orders_open on orders (branch_id) where status not in ('completed', 'rejected', 'unfulfilled', 'cancelled', 'noshow');

/* How often a code was used. Orders that the shop refused or did not fulfil, and cancelled ones, do not count. */
create or replace function private.code_uses(branch uuid, wanted text) returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.orders o where o.branch_id = branch and o.code = wanted and o.code <> '' and o.status not in ('rejected', 'unfulfilled', 'cancelled')
$$;

-- ---------- Zones ----------
-- The rights of the table also cover the new column. Zones that are on the map today stay on.
alter table delivery_zones add column enabled boolean not null default true;
comment on column delivery_zones.enabled is 'The shop delivers in a zone only when it is switched on and has a border on the published map. Prices are kept while it is off.';

-- One invoice for all shops of a company. Admin switches it on for each company. Invoices that were already sent stay as they are.

create table business_billing (
  business_id uuid primary key references businesses (id) on delete cascade,
  together boolean not null default false,
  company text not null default '' check (length(company) <= 80),
  address text not null default '' check (length(address) <= 100),
  jib text not null default '' check (jib ~ '^([0-9]{13})?$'),
  vat_no text not null default '' check (vat_no ~ '^([0-9]{12})?$'),
  email text not null default '' check (length(email) <= 120),
  check (not together or (length(trim(company)) >= 2 and jib <> ''))
);
comment on table business_billing is 'The company on the shared invoice of its shops. Only Admin sees it. Without a row, every shop gets its own invoice.';
comment on column business_billing.together is 'The next invoices are made for the whole company. Changes nothing on invoices that exist.';
alter table business_billing enable row level security;
revoke all on business_billing from anon, authenticated;
grant select, insert, update on business_billing to app_member;
create policy "only admin reads billing of companies" on business_billing for select to app_member using (private.is_admin());
create policy "only admin adds billing of companies" on business_billing for insert to app_member with check (private.is_admin());
create policy "only admin changes billing of companies" on business_billing for update to app_member using (private.is_admin()) with check (private.is_admin());

-- An invoice belongs either to one shop or to one company.
alter table invoices alter column branch_id drop not null;
alter table invoices add column business_id uuid references businesses (id);
alter table invoices add column shops jsonb;
alter table invoices add constraint invoices_one_buyer check (num_nonnulls(branch_id, business_id) = 1);
alter table invoices add constraint invoices_shops check ((shops is not null) = (business_id is not null and status <> 'draft'));
alter table invoices add constraint invoices_business_month unique (business_id, month);
comment on table invoices is 'One for each shop and month, or one for all shops of a company. A draft has only lines. Sending adds the number, the days, the amounts and both companies, and then nothing of it changes any more. Not a fiscal receipt.';
comment on column invoices.business_id is 'Only on a shared invoice. Then each line says its shop, or none when it is for the whole company.';
comment on column invoices.shops is 'Only on a shared invoice that was sent: the shops with their names of that day.';

create table invoice_shops (
  branch_id uuid not null references branches (id),
  month text not null,
  invoice_id uuid not null references invoices (id) on delete cascade,
  primary key (branch_id, month)
);
comment on table invoice_shops is 'Which shops are on an invoice. The key makes sure that no shop is billed twice for a month, alone or with its company.';
create index invoice_shops_invoice on invoice_shops (invoice_id);
insert into invoice_shops (branch_id, month, invoice_id) select branch_id, month, id from invoices;
alter table invoice_shops enable row level security;
revoke all on invoice_shops from anon, authenticated;
grant select, insert on invoice_shops to app_member;

drop policy "owner reads invoices that were sent, admin all" on invoices;
create policy "owner reads invoices that were sent, admin all" on invoices for select to app_member
  using (private.is_admin() or (status <> 'draft' and case when business_id is null then private.pays_for(branch_id) else private.is_owner(business_id) end));
-- The query below sees only invoices that this person may read.
create policy "whoever reads the invoice sees its shops" on invoice_shops for select to app_member using (exists (select 1 from invoices i where i.id = invoice_id));
create policy "admin prepares the shops of an invoice" on invoice_shops for insert to app_member
  with check (private.is_admin() and exists (select 1 from invoices i where i.id = invoice_id and i.month = invoice_shops.month and i.status = 'draft'
    and (i.branch_id = invoice_shops.branch_id or i.business_id = (select b.business_id from branches b where b.id = invoice_shops.branch_id))));

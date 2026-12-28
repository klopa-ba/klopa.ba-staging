-- The answer to a reservation or an order also goes to the guest by email.

alter table bookings
  add column email text not null default '' check (length(email) <= 120),
  add column lang text not null default 'bs' check (lang in ('bs', 'en'));
comment on column bookings.email is 'Only if the guest wants the answer by email. The shop cannot read it, and it is deleted 30 days after the visit.';
comment on column bookings.lang is 'The language of the guest, for the email.';
alter table customers add column lang text not null default 'bs' check (lang in ('bs', 'en'));
comment on column customers.lang is 'The language of the last order, for emails.';
create index bookings_email_at on bookings (at) where email <> '';

-- No new rights: staff may read only the columns that were listed for them, and these are not among them.

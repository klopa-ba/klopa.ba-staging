-- Forgotten password: a confirmed email for owners and staff, and the codes that are sent by email.

create table password_emails (
  user_id uuid primary key references users (id) on delete cascade,
  email text not null check (char_length(email) between 3 and 120),
  confirmed_at timestamptz not null default now()
);
comment on table password_emails is 'Where an owner or staff member gets the code for a forgotten password. Several accounts may have the same address. Customers use the email of their account.';

create table email_codes (
  user_id uuid not null references users (id) on delete cascade,
  use text not null check (use in ('email', 'password')),
  email text not null check (char_length(email) between 3 and 120),
  hash text not null,
  tries integer not null default 0,
  until timestamptz not null,
  primary key (user_id, use)
);
comment on table email_codes is 'The last code for confirming an email or for a new password. Works once, for 10 minutes and 5 tries.';
comment on column email_codes.hash is 'Only a scrypt hash. Nobody can read the code from it.';

-- Closed for everybody except the server, like passwords and sessions.
alter table password_emails enable row level security;
alter table email_codes enable row level security;

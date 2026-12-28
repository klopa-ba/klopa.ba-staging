-- The newsletter of Klopa: customers who agreed get it by email, and every email has a link to stop it.

alter table customers
  add column news_at timestamptz,
  add column news_key uuid not null default gen_random_uuid() unique;
comment on column customers.news_at is 'When this person agreed to the newsletter. Empty: no newsletter. Apart from "offers", which are only messages of shops inside the app.';
comment on column customers.news_key is 'The secret part of the link that stops the newsletter without signing in.';

create table newsletters (
  id uuid primary key,
  title_bs text not null check (length(trim(title_bs)) between 3 and 80),
  text_bs text not null check (length(trim(text_bs)) between 10 and 3000),
  title_en text not null default '' check (length(title_en) <= 80),
  text_en text not null default '' check (length(text_en) <= 3000),
  branch_id uuid references branches (id) on delete set null,
  user_id uuid not null references users (id),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  check ((title_en = '') = (text_en = ''))
);
comment on table newsletters is 'Written by Admin. Without started_at it is a draft. After that nobody can change or delete it.';
comment on column newsletters.branch_id is 'The button opens this shop. Empty: the home page.';
create index newsletters_created_at on newsletters (created_at desc);
create index newsletters_branch_id on newsletters (branch_id);
create index newsletters_user_id on newsletters (user_id);

create table newsletter_receivers (
  newsletter_id uuid not null references newsletters (id) on delete cascade,
  user_id uuid not null references customers (user_id) on delete cascade,
  sent_at timestamptz,
  tries integer not null default 0,
  primary key (newsletter_id, user_id)
);
comment on table newsletter_receivers is 'Who gets it. Without sent_at the person still waits. Only numbers are shown, never names.';
create index newsletter_receivers_user_id on newsletter_receivers (user_id);
create index newsletter_receivers_sent_at on newsletter_receivers (sent_at);

-- Only the server works with them, after it checked that the person is Admin (src/server/newsletter.ts).
alter table newsletters enable row level security;
alter table newsletter_receivers enable row level security;

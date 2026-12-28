-- Instagram and Facebook of a shop. Only the name of the page is saved, so a link never leads to another site.
alter table branches
  add column instagram text not null default '' check (instagram ~ '^[A-Za-z0-9._-]{0,60}$'),
  add column facebook text not null default '' check (facebook ~ '^[A-Za-z0-9._-]{0,60}$');
comment on column branches.instagram is 'Name of the page, without @ and without the address. Empty: not shown.';
comment on column branches.facebook is 'Name of the page, without the address. Empty: not shown.';
grant select (instagram, facebook) on branches to anon, authenticated;
grant update (instagram, facebook) on branches to app_member;

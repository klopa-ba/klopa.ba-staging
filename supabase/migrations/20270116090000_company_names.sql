-- Admin can correct the name of a company. Names of people could already be changed (see accounts.sql).
grant update (name) on businesses to app_member;
create policy "admin renames businesses" on businesses for update to app_member using (private.is_admin()) with check (private.is_admin());

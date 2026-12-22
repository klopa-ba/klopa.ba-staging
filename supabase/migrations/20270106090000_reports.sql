-- Reports. They are read from the orders themselves, so nothing is stored twice.
-- New here: how often a menu was opened, and the switch of Admin for the page "Izvještaji".

alter table shop_counts drop constraint shop_counts_what_check,
  add constraint shop_counts_what_check check (what in ('rate', 'google', 'menu', 'qr'));
comment on table shop_counts is 'How many times in one day: "menu" opened the menu, "qr" of those with the code of a table, "rate" opened the page "How was it?", "google" went on to Google. Nothing about the person.';

alter table shop_billing drop constraint shop_billing_functions_off_check,
  add constraint shop_billing_functions_off_check check (functions_off <@ array['daily', 'languages', 'cash', 'google', 'promotions', 'loyalty', 'reports']);

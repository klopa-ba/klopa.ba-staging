-- Requests for a paid place keep who asked, who answered, and what was asked beside what was approved. Before, an approval with changes overwrote the request.
alter table ad_campaigns
  add column asked_by uuid references users (id),
  add column answered_by uuid references users (id),
  add column automatic boolean not null default false,
  add column asked jsonb,
  add column approved jsonb;
comment on column ad_campaigns.asked_by is 'Null: made by Klopa, or from before it was saved and not certain.';
comment on column ad_campaigns.answered_by is 'Null: it waits, it was approved automatically, or it is from before it was saved.';
comment on column ad_campaigns.asked is 'pos, days and price as the shop asked. Null: made by Klopa, or not known.';
comment on column ad_campaigns.approved is 'pos, days and price at the moment of the approval. Later changes are only in the activity.';
create index ad_campaigns_asked_by on ad_campaigns (asked_by);
create index ad_campaigns_answered_by on ad_campaigns (answered_by);

-- The line in the activity was written in the same step, so it has exactly the same time.
update ad_campaigns c set asked_by = (select min(l.user_id::text)::uuid from audit_log l where l.branch_id = c.branch_id and l.action = 'ad_asked' and l.at = c.asked_at having count(distinct l.user_id) = 1) where not by_klopa;
-- A request that waits or was refused has never been changed.
update ad_campaigns set asked = jsonb_build_object('pos', pos, 'days', days, 'price', price) where not by_klopa and status <> 'approved';

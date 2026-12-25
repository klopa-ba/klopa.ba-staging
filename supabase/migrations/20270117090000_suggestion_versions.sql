-- Longer change suggestions, and in which version of the change log a suggestion was done.

alter table suggestions
  drop constraint suggestions_text_check, drop constraint suggestions_why_check, drop constraint suggestions_outcome_check,
  add constraint suggestions_text_check check (length(trim(text)) between 3 and 10000),
  add constraint suggestions_why_check check (length(why) <= 10000),
  add constraint suggestions_outcome_check check (length(outcome) <= 10000),
  add column version integer,
  add constraint suggestions_version_check check (version is null or (version >= 1 and status = 'done'));
comment on column suggestions.version is 'The number in the change log (src/i18n/changes.ts) with which it was done.';
grant update (version) on suggestions to app_member;

alter table suggestion_events
  drop constraint suggestion_events_after_check, drop constraint suggestion_events_what_check,
  add constraint suggestion_events_after_check check (length(after) <= 10000),
  add constraint suggestion_events_what_check check (what in ('comment', 'type', 'priority', 'status', 'text', 'why', 'outcome', 'version'));

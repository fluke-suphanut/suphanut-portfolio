-- Reverses supabase/migrations/20261216000000_round_a.sql: drops projects.short_title and profile.linkedin_url.
-- Run it by hand (psql -v ON_ERROR_STOP=1 -f ...); db:migrate never applies it. Afterwards the Round A seed
-- fails, because it writes both columns: re-seed with the seed of the revision you roll back to.
begin;

alter table profile
  drop constraint profile_linkedin_url_https,
  drop column linkedin_url;

alter table projects
  drop constraint projects_short_title_len,
  drop column short_title;

commit;

-- Round A (content-pack 2026-12-16, PM decision `portfolio-card-short-titles`, PRD item A-03).
-- projects.short_title: the title on the Works card only; the dialog, View all, the Playground and the CV keep
--   the full title. At most 26 characters, so it fits the card's two lines (content-pack "Short card titles").
-- profile.linkedin_url: the third contact icon. Same value as the CV header.
-- Core PostgreSQL only, runs unchanged on local PostgreSQL 15+ and Supabase. Existing rows get their full title
-- (or no LinkedIn) until the seed sets the real values.
begin;

alter table projects add column short_title text;
update projects set short_title = left(title, 26);
alter table projects
  alter column short_title set not null,
  add constraint projects_short_title_len check (char_length(short_title) between 1 and 26);

alter table profile
  add column linkedin_url text,
  add constraint profile_linkedin_url_https check (linkedin_url is null or linkedin_url ~ '^https://([a-z]+\.)?linkedin\.com/in/[A-Za-z0-9_-]+/?$');

commit;

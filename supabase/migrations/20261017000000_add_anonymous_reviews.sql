-- Isolated relational-testing preparation only. Do not apply to production
-- without a separately approved cutover.
alter table public.reviews
  add column if not exists anonymous_display boolean not null default false;

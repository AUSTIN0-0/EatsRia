begin;

alter table public.products
  add column if not exists media jsonb not null default '[]'::jsonb;

commit;

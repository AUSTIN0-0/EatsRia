-- Eats Ria: run once in the Supabase SQL Editor (new project). Creates kv_store + payment-proofs bucket.

begin;

create table if not exists public.kv_store_ace761ff (
  key text primary key,
  value jsonb not null
);

alter table public.kv_store_ace761ff enable row level security;

-- The Edge Function uses SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS.
-- Browser clients must not access this table directly.
revoke all privileges on table public.kv_store_ace761ff from public;
revoke all privileges on table public.kv_store_ace761ff from anon;
revoke all privileges on table public.kv_store_ace761ff from authenticated;

commit;


begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'payment-proofs',
  'payment-proofs',
  false,
  2097152,
  array['image/jpeg', 'image/png']
)
on conflict (id) do nothing;

commit;

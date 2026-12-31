begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'payment-qr-codes',
  'payment-qr-codes',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table if exists public.business_settings
  add column if not exists gcash_qr_path text not null default '',
  add column if not exists metrobank_qr_path text not null default '',
  add column if not exists maribank_qr_path text not null default '';

commit;

begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'order-reference-images',
  'order-reference-images',
  false,
  10485760,
  array['image/jpeg', 'image/png']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if to_regclass('public.cart_items') is not null then
    alter table public.cart_items
      add column if not exists reference_image_path text not null default '';
  end if;

  if to_regclass('public.order_items') is not null then
    alter table public.order_items
      add column if not exists reference_image_path text not null default '';
  end if;
end
$$;

commit;

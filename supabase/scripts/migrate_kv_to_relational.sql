-- EATS Ria KV-to-relational backfill.
--
-- This file is intentionally outside supabase/migrations. Review backups and
-- run it manually with a privileged database session only after the relational
-- schema migration has been approved. It does not delete or update KV records,
-- Auth users, or Storage objects. The script is designed to be rerunnable.
--
-- For a dry run, replace the final COMMIT with ROLLBACK.

begin;

create or replace function pg_temp.try_uuid(input text)
returns uuid
language plpgsql
immutable
as $$
begin
  return input::uuid;
exception when others then
  return null;
end;
$$;

create or replace function pg_temp.try_timestamptz(input text)
returns timestamptz
language plpgsql
stable
as $$
begin
  return input::timestamptz;
exception when others then
  return null;
end;
$$;

create or replace function pg_temp.try_date(input text)
returns date
language plpgsql
immutable
as $$
begin
  return input::date;
exception when others then
  return null;
end;
$$;

create or replace function pg_temp.try_time(input text)
returns time
language plpgsql
immutable
as $$
begin
  return input::time;
exception when others then
  return null;
end;
$$;

create or replace function pg_temp.try_bigint(input text)
returns bigint
language plpgsql
immutable
as $$
begin
  return input::bigint;
exception when others then
  return null;
end;
$$;

create or replace function pg_temp.try_integer(input text)
returns integer
language plpgsql
immutable
as $$
begin
  return input::integer;
exception when others then
  return null;
end;
$$;

create or replace function pg_temp.try_numeric(input text)
returns numeric
language plpgsql
immutable
as $$
begin
  return input::numeric;
exception when others then
  return null;
end;
$$;

-- Never collapse separate legacy records onto one relational primary key.
do $$
begin
  if exists (
    select 1
    from public.kv_store_ace761ff
    where key like 'order:%'
      and coalesce(value->>'id', '') <> ''
    group by value->>'id'
    having count(*) > 1
  ) then
    raise exception
      'Duplicate legacy order IDs detected. Resolve them explicitly before backfill.';
  end if;

  if exists (
    select 1
    from public.kv_store_ace761ff k
    cross join lateral jsonb_array_elements(
      case when k.key = 'catalog' and jsonb_typeof(k.value) = 'array'
        then k.value else '[]'::jsonb end
    ) product(value)
    where pg_temp.try_bigint(product.value->>'id') is not null
    group by product.value->>'id'
    having count(*) > 1
  ) then
    raise exception
      'Duplicate product IDs detected in the KV catalog. Resolve them before backfill.';
  end if;

  if exists (
    select 1
    from public.kv_store_ace761ff
    where key like 'order:%'
      and pg_temp.try_uuid(value->>'checkoutRequestId') is not null
    group by pg_temp.try_uuid(value->>'checkoutRequestId')
    having count(*) > 1
  ) then
    raise exception
      'Duplicate checkout request IDs detected. Resolve them before backfill.';
  end if;
end;
$$;

-- Profiles are imported only when their UUID still exists in Supabase Auth.
insert into public.profiles (
  user_id,
  role,
  email,
  full_name,
  contact,
  photo_url,
  active,
  terms_accepted_at,
  created_at,
  updated_at
)
select
  auth_user.id,
  case when upper(coalesce(k.value->>'role', 'CUSTOMER')) = 'ADMIN'
    then 'ADMIN' else 'CUSTOMER' end,
  coalesce(nullif(k.value->>'email', ''), auth_user.email, ''),
  coalesce(nullif(k.value->>'fullName', ''), auth_user.raw_user_meta_data->>'full_name', 'Customer'),
  coalesce(k.value->>'contact', ''),
  coalesce(k.value->>'photo', ''),
  coalesce((k.value->>'active')::boolean, true),
  pg_temp.try_timestamptz(k.value->>'termsAcceptedAt'),
  coalesce(pg_temp.try_timestamptz(k.value->>'createdAt'), auth_user.created_at, now()),
  coalesce(pg_temp.try_timestamptz(k.value->>'updatedAt'), now())
from public.kv_store_ace761ff k
join auth.users auth_user
  on auth_user.id = pg_temp.try_uuid(coalesce(k.value->>'userId', split_part(k.key, ':', 2)))
where k.key like 'profile:%'
on conflict (user_id) do update set
  role = excluded.role,
  email = excluded.email,
  full_name = excluded.full_name,
  contact = excluded.contact,
  photo_url = excluded.photo_url,
  active = excluded.active,
  terms_accepted_at = excluded.terms_accepted_at,
  updated_at = excluded.updated_at;

-- Addresses retain their old mixed-type IDs in legacy_id. If malformed legacy
-- data marks multiple defaults, only the first one remains default.
with source_addresses as (
  select
    address.value,
    address.ordinality,
    p.user_id,
    p.full_name,
    p.contact,
    p.created_at,
    p.updated_at,
    coalesce((address.value->>'isDefault')::boolean, false) as requested_default,
    row_number() over (
      partition by p.user_id
      order by
        coalesce((address.value->>'isDefault')::boolean, false) desc,
        address.ordinality
    ) as default_rank
  from public.kv_store_ace761ff k
  join public.profiles p
    on p.user_id = pg_temp.try_uuid(split_part(k.key, ':', 2))
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end
  ) with ordinality as address(value, ordinality)
  where k.key like 'addresses:%'
)
insert into public.addresses (
  id,
  user_id,
  legacy_id,
  label,
  full_name,
  contact,
  house,
  street,
  barangay,
  city,
  province,
  postal_code,
  notes,
  is_default,
  created_at,
  updated_at
)
select
  coalesce(pg_temp.try_uuid(source.value->>'id'), gen_random_uuid()),
  source.user_id,
  coalesce(source.value->>'id', source.ordinality::text),
  coalesce(nullif(source.value->>'label', ''), 'Home'),
  coalesce(nullif(source.value->>'fullName', ''), source.full_name),
  coalesce(nullif(source.value->>'contact', ''), source.contact),
  coalesce(source.value->>'house', ''),
  coalesce(source.value->>'street', ''),
  coalesce(source.value->>'barangay', ''),
  coalesce(source.value->>'city', ''),
  coalesce(source.value->>'province', ''),
  coalesce(source.value->>'postalCode', ''),
  coalesce(source.value->>'notes', ''),
  source.requested_default and source.default_rank = 1,
  coalesce(pg_temp.try_timestamptz(source.value->>'createdAt'), source.created_at),
  coalesce(pg_temp.try_timestamptz(source.value->>'updatedAt'), source.updated_at)
from source_addresses source
on conflict (user_id, legacy_id) do update set
  label = excluded.label,
  full_name = excluded.full_name,
  contact = excluded.contact,
  house = excluded.house,
  street = excluded.street,
  barangay = excluded.barangay,
  city = excluded.city,
  province = excluded.province,
  postal_code = excluded.postal_code,
  notes = excluded.notes,
  is_default = excluded.is_default,
  updated_at = excluded.updated_at;

-- Category names come from both the category map and all product snapshots.
with category_names as (
  select entry.key as name
  from public.kv_store_ace761ff k
  cross join lateral jsonb_each(
    case when jsonb_typeof(k.value) = 'object' then k.value else '{}'::jsonb end
  ) entry
  where k.key = 'categories'
  union
  select product.value->>'category'
  from public.kv_store_ace761ff k
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end
  ) product(value)
  where k.key = 'catalog'
  union
  select item.value->>'category'
  from public.kv_store_ace761ff k
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(k.value->'items') = 'array'
      then k.value->'items' else '[]'::jsonb end
  ) item(value)
  where k.key like 'order:%'
  union
  select item.value->>'category'
  from public.kv_store_ace761ff k
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end
  ) item(value)
  where k.key like 'cart:%'
)
insert into public.categories (name, slug, enabled, display_order)
select
  name,
  trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'))
    || '-' || substr(md5(name), 1, 8),
  coalesce((
    select (settings.value->>name)::boolean
    from public.kv_store_ace761ff settings
    where settings.key = 'categories'
  ), true),
  row_number() over (order by name)::integer - 1
from category_names
where coalesce(name, '') <> ''
on conflict (name) do update set enabled = excluded.enabled;

-- Current catalog products retain their numeric IDs.
insert into public.products (
  id,
  category_id,
  name,
  description,
  base_price,
  image_url,
  tag,
  available,
  stock
)
select
  pg_temp.try_bigint(product.value->>'id'),
  category.id,
  coalesce(nullif(product.value->>'name', ''), 'Migrated product'),
  coalesce(product.value->>'description', ''),
  coalesce(pg_temp.try_numeric(product.value->>'price'), 0),
  coalesce(product.value->>'image', ''),
  nullif(product.value->>'tag', ''),
  coalesce((product.value->>'available')::boolean, true),
  pg_temp.try_integer(product.value->>'stock')
from public.kv_store_ace761ff k
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end
) product(value)
join public.categories category on category.name = product.value->>'category'
where k.key = 'catalog'
  and pg_temp.try_bigint(product.value->>'id') is not null
on conflict (id) do update set
  category_id = excluded.category_id,
  name = excluded.name,
  description = excluded.description,
  base_price = excluded.base_price,
  image_url = excluded.image_url,
  tag = excluded.tag,
  available = excluded.available,
  stock = excluded.stock;

-- Preserve historical products that no longer exist in the current catalog.
with historical_products as (
  select item.value
  from public.kv_store_ace761ff k
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(k.value->'items') = 'array'
      then k.value->'items' else '[]'::jsonb end
  ) item(value)
  where k.key like 'order:%'
  union all
  select item.value
  from public.kv_store_ace761ff k
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end
  ) item(value)
  where k.key like 'cart:%'
)
insert into public.products (
  id,
  category_id,
  name,
  description,
  base_price,
  image_url,
  available
)
select distinct on (pg_temp.try_bigint(item->>'id'))
  pg_temp.try_bigint(item->>'id'),
  category.id,
  coalesce(nullif(item->>'name', ''), 'Historical product'),
  coalesce(item->>'description', 'Migrated historical product snapshot'),
  coalesce(pg_temp.try_numeric(item->>'price'), 0),
  coalesce(item->>'image', ''),
  false
from historical_products
join public.categories category on category.name = historical_products.item->>'category'
where pg_temp.try_bigint(item->>'id') is not null
on conflict (id) do nothing;

-- Existing product flavor arrays become relational product options.
insert into public.product_options (
  product_id,
  option_type,
  name,
  price_delta,
  enabled,
  display_order
)
select
  pg_temp.try_bigint(product.value->>'id'),
  'FLAVOR',
  flavor.value,
  0,
  true,
  flavor.ordinality::integer - 1
from public.kv_store_ace761ff k
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end
) product(value)
cross join lateral jsonb_array_elements_text(
  case when jsonb_typeof(product.value->'flavors') = 'array'
    then product.value->'flavors' else '[]'::jsonb end
) with ordinality flavor(value, ordinality)
where k.key = 'catalog'
  and exists (
    select 1 from public.products p
    where p.id = pg_temp.try_bigint(product.value->>'id')
  )
on conflict (product_id, option_type, name) do update set
  enabled = excluded.enabled,
  display_order = excluded.display_order;

-- Explicit legacy product IDs do not advance an identity sequence by
-- themselves. Move each identity sequence beyond its imported maximum.
select setval(
  pg_get_serial_sequence('public.categories', 'id'),
  greatest(coalesce((select max(id) from public.categories), 1), 1),
  true
);
select setval(
  pg_get_serial_sequence('public.products', 'id'),
  greatest(coalesce((select max(id) from public.products), 1), 1),
  true
);
select setval(
  pg_get_serial_sequence('public.product_options', 'id'),
  greatest(coalesce((select max(id) from public.product_options), 1), 1),
  true
);

-- One cart per authenticated profile.
insert into public.carts (user_id)
select distinct p.user_id
from public.kv_store_ace761ff k
join public.profiles p
  on p.user_id = pg_temp.try_uuid(split_part(k.key, ':', 2))
where k.key like 'cart:%'
on conflict (user_id) do update set updated_at = now();

insert into public.cart_items (
  cart_id,
  product_id,
  legacy_signature,
  quantity,
  quoted_unit_price,
  flavor,
  size,
  frosting,
  design,
  message,
  instructions,
  theme,
  colors,
  personalized_for,
  reference_name,
  customization_fee
)
select
  cart.id,
  product.id,
  md5(concat_ws(
    '|',
    product.id::text,
    item.value->>'flavor',
    item.value->>'size',
    item.value->>'frosting',
    item.value->>'design',
    item.value->>'message'
  )),
  greatest(coalesce(pg_temp.try_integer(item.value->>'quantity'), 1), 1),
  greatest(coalesce(pg_temp.try_numeric(item.value->>'price'), product.base_price), 0),
  coalesce(item.value->>'flavor', ''),
  coalesce(item.value->>'size', ''),
  coalesce(item.value->>'frosting', ''),
  coalesce(item.value->>'design', ''),
  coalesce(item.value->>'message', ''),
  coalesce(item.value->>'instructions', ''),
  coalesce(item.value->>'theme', ''),
  coalesce(item.value->>'colors', ''),
  coalesce(item.value->>'personalizedFor', ''),
  coalesce(item.value->>'referenceName', ''),
  greatest(coalesce(pg_temp.try_numeric(item.value->>'customizationFee'), 0), 0)
from public.kv_store_ace761ff k
join public.profiles profile
  on profile.user_id = pg_temp.try_uuid(split_part(k.key, ':', 2))
join public.carts cart on cart.user_id = profile.user_id
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(k.value) = 'array' then k.value else '[]'::jsonb end
) item(value)
join public.products product
  on product.id = pg_temp.try_bigint(item.value->>'id')
where k.key like 'cart:%'
on conflict (cart_id, legacy_signature) do update set
  quantity = excluded.quantity,
  quoted_unit_price = excluded.quoted_unit_price,
  flavor = excluded.flavor,
  size = excluded.size,
  frosting = excluded.frosting,
  design = excluded.design,
  message = excluded.message,
  instructions = excluded.instructions,
  theme = excluded.theme,
  colors = excluded.colors,
  personalized_for = excluded.personalized_for,
  reference_name = excluded.reference_name,
  customization_fee = excluded.customization_fee;

-- Orders keep EATS-* IDs and snapshot data. guest-* owners remain text only.
with source_orders as (
  select
    k.key,
    k.value,
    coalesce(nullif(k.value->>'userId', ''), split_part(k.key, ':', 2)) as owner_key
  from public.kv_store_ace761ff k
  where k.key like 'order:%'
)
insert into public.orders (
  id,
  customer_user_id,
  legacy_owner_key,
  checkout_request_id,
  customer_name,
  customer_email,
  customer_contact,
  address_snapshot,
  legacy_date,
  preferred_date,
  preferred_time,
  total,
  fulfillment,
  courier,
  fulfillment_info,
  status,
  notes,
  created_at,
  updated_at
)
select
  source.value->>'id',
  profile.user_id,
  source.owner_key,
  pg_temp.try_uuid(source.value->>'checkoutRequestId'),
  coalesce(nullif(source.value->>'customerName', ''), 'Customer'),
  coalesce(source.value->>'email', ''),
  coalesce(source.value->>'contact', ''),
  coalesce(source.value->>'address', ''),
  coalesce(source.value->>'date', ''),
  pg_temp.try_date(source.value->>'preferredDate'),
  pg_temp.try_time(source.value->>'preferredTime'),
  greatest(coalesce(pg_temp.try_numeric(source.value->>'total'), 0), 0),
  case when source.value->>'fulfillment' = 'Personal Pickup'
    then 'Personal Pickup' else 'Delivery' end,
  case when source.value->>'courier' in (
    'Grab', 'inDrive', 'Lalamove', 'JoyRide', 'EATS Ria Delivery', 'Not applicable'
  ) then source.value->>'courier' else 'Not applicable' end,
  coalesce(nullif(source.value->>'fulfillmentInfo', ''), source.value->>'address', 'Not provided'),
  case when source.value->>'status' in (
    'ORDER CONFIRMED', 'PREPARING', 'READY FOR PICKUP / DELIVERY', 'COMPLETED', 'CANCELLED'
  ) then source.value->>'status' else 'ORDER CONFIRMED' end,
  coalesce(source.value->>'notes', ''),
  coalesce(
    pg_temp.try_timestamptz(source.value->>'createdAt'),
    pg_temp.try_timestamptz(source.value->>'date'),
    now()
  ),
  coalesce(
    pg_temp.try_timestamptz(source.value->>'updatedAt'),
    pg_temp.try_timestamptz(source.value->>'createdAt'),
    now()
  )
from source_orders source
left join public.profiles profile
  on profile.user_id = pg_temp.try_uuid(source.owner_key)
where coalesce(source.value->>'id', '') <> ''
on conflict (id) do update set
  customer_user_id = excluded.customer_user_id,
  legacy_owner_key = excluded.legacy_owner_key,
  checkout_request_id = excluded.checkout_request_id,
  customer_name = excluded.customer_name,
  customer_email = excluded.customer_email,
  customer_contact = excluded.customer_contact,
  address_snapshot = excluded.address_snapshot,
  legacy_date = excluded.legacy_date,
  preferred_date = excluded.preferred_date,
  preferred_time = excluded.preferred_time,
  total = excluded.total,
  fulfillment = excluded.fulfillment,
  courier = excluded.courier,
  fulfillment_info = excluded.fulfillment_info,
  status = excluded.status,
  notes = excluded.notes,
  updated_at = excluded.updated_at;

insert into public.order_items (
  order_id,
  line_number,
  product_id,
  product_name,
  category_name,
  product_image_url,
  unit_price,
  quantity,
  flavor,
  size,
  frosting,
  design,
  message,
  instructions,
  theme,
  colors,
  personalized_for,
  reference_name,
  customization_fee,
  created_at
)
select
  orders.id,
  item.ordinality::integer,
  product.id,
  coalesce(nullif(item.value->>'name', ''), product.name),
  coalesce(item.value->>'category', category.name, ''),
  coalesce(item.value->>'image', product.image_url, ''),
  greatest(coalesce(pg_temp.try_numeric(item.value->>'price'), product.base_price, 0), 0),
  greatest(coalesce(pg_temp.try_integer(item.value->>'quantity'), 1), 1),
  coalesce(item.value->>'flavor', ''),
  coalesce(item.value->>'size', ''),
  coalesce(item.value->>'frosting', ''),
  coalesce(item.value->>'design', ''),
  coalesce(item.value->>'message', ''),
  coalesce(item.value->>'instructions', ''),
  coalesce(item.value->>'theme', ''),
  coalesce(item.value->>'colors', ''),
  coalesce(item.value->>'personalizedFor', ''),
  coalesce(item.value->>'referenceName', ''),
  greatest(coalesce(pg_temp.try_numeric(item.value->>'customizationFee'), 0), 0),
  orders.created_at
from public.kv_store_ace761ff k
join public.orders orders on orders.id = k.value->>'id'
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(k.value->'items') = 'array'
    then k.value->'items' else '[]'::jsonb end
) with ordinality item(value, ordinality)
left join public.products product
  on product.id = pg_temp.try_bigint(item.value->>'id')
left join public.categories category on category.id = product.category_id
where k.key like 'order:%'
on conflict (order_id, line_number) do update set
  product_id = excluded.product_id,
  product_name = excluded.product_name,
  category_name = excluded.category_name,
  product_image_url = excluded.product_image_url,
  unit_price = excluded.unit_price,
  quantity = excluded.quantity,
  flavor = excluded.flavor,
  size = excluded.size,
  frosting = excluded.frosting,
  design = excluded.design,
  message = excluded.message,
  instructions = excluded.instructions,
  theme = excluded.theme,
  colors = excluded.colors,
  personalized_for = excluded.personalized_for,
  reference_name = excluded.reference_name,
  customization_fee = excluded.customization_fee;

insert into public.payments (
  order_id,
  method,
  status,
  amount,
  created_at,
  updated_at
)
select
  orders.id,
  case when k.value->>'paymentMethod' in ('GCash', 'Metrobank', 'Maribank', 'COD/COP')
    then k.value->>'paymentMethod' else 'GCash' end,
  case when k.value->>'paymentStatus' in (
    'PENDING', 'FOR VERIFICATION', 'PAID', 'FAILED', 'REFUNDED', 'COD/COP'
  ) then k.value->>'paymentStatus' else 'PENDING' end,
  orders.total,
  orders.created_at,
  orders.updated_at
from public.kv_store_ace761ff k
join public.orders orders on orders.id = k.value->>'id'
where k.key like 'order:%'
on conflict (order_id) do update set
  method = excluded.method,
  status = excluded.status,
  amount = excluded.amount,
  updated_at = excluded.updated_at;

insert into public.payment_proofs (
  payment_id,
  storage_bucket,
  storage_path,
  original_filename,
  mime_type,
  byte_size,
  uploaded_at
)
select
  payment.id,
  'payment-proofs',
  k.value->>'paymentProofPath',
  coalesce(k.value->>'proofName', ''),
  storage.metadata->>'mimetype',
  pg_temp.try_bigint(storage.metadata->>'size'),
  coalesce(storage.created_at, payment.created_at)
from public.kv_store_ace761ff k
join public.orders orders on orders.id = k.value->>'id'
join public.payments payment on payment.order_id = orders.id
left join storage.objects storage
  on storage.bucket_id = 'payment-proofs'
  and storage.name = k.value->>'paymentProofPath'
where k.key like 'order:%'
  and coalesce(k.value->>'paymentProofPath', '') <> ''
on conflict (payment_id) do update set
  storage_path = excluded.storage_path,
  original_filename = excluded.original_filename,
  mime_type = excluded.mime_type,
  byte_size = excluded.byte_size;

insert into public.reviews (
  id,
  product_id,
  user_id,
  legacy_user_id,
  order_id,
  display_name,
  rating,
  review_text,
  photo_data_or_url,
  status,
  created_at,
  updated_at
)
select
  coalesce(pg_temp.try_uuid(k.value->>'id'), gen_random_uuid()),
  product.id,
  profile.user_id,
  coalesce(nullif(k.value->>'userId', ''), split_part(k.key, ':', 3)),
  orders.id,
  coalesce(nullif(k.value->>'displayName', ''), profile.full_name, 'Customer'),
  least(greatest(coalesce(pg_temp.try_integer(k.value->>'rating'), 1), 1), 5),
  coalesce(k.value->>'text', ''),
  coalesce(k.value->>'photo', ''),
  case when k.value->>'status' = 'HIDDEN' then 'HIDDEN' else 'PUBLISHED' end,
  coalesce(pg_temp.try_timestamptz(k.value->>'createdAt'), now()),
  coalesce(
    pg_temp.try_timestamptz(k.value->>'updatedAt'),
    pg_temp.try_timestamptz(k.value->>'createdAt'),
    now()
  )
from public.kv_store_ace761ff k
join public.products product
  on product.id = pg_temp.try_bigint(
    coalesce(k.value->>'productId', split_part(k.key, ':', 2))
  )
left join public.profiles profile
  on profile.user_id = pg_temp.try_uuid(
    coalesce(k.value->>'userId', split_part(k.key, ':', 3))
  )
left join public.orders orders on orders.id = k.value->>'orderId'
where k.key like 'review:%'
on conflict (product_id, legacy_user_id) do update set
  user_id = excluded.user_id,
  order_id = excluded.order_id,
  display_name = excluded.display_name,
  rating = excluded.rating,
  review_text = excluded.review_text,
  photo_data_or_url = excluded.photo_data_or_url,
  status = excluded.status,
  updated_at = excluded.updated_at;

insert into public.business_settings (
  id,
  business_name,
  contact,
  email,
  address,
  description,
  gcash,
  metrobank,
  maribank,
  cod_enabled,
  pateros_delivery_enabled,
  delivery_notes,
  cancellation_policy,
  processing_policy,
  admin_name,
  admin_email,
  order_notifications,
  payment_notifications,
  customer_updates,
  admin_photo_url,
  website_logo_url,
  business_cover_photo_url
)
select
  1,
  coalesce(nullif(value->>'businessName', ''), 'EATS Ria'),
  coalesce(value->>'contact', ''),
  coalesce(value->>'email', ''),
  coalesce(value->>'address', ''),
  coalesce(value->>'description', ''),
  coalesce(value->>'gcash', ''),
  coalesce(value->>'metrobank', ''),
  coalesce(value->>'maribank', ''),
  coalesce((value->>'cod')::boolean, true),
  coalesce((value->>'paterosDelivery')::boolean, true),
  coalesce(value->>'deliveryNotes', ''),
  coalesce(value->>'cancellation', ''),
  coalesce(value->>'processing', ''),
  coalesce(value->>'adminName', ''),
  coalesce(value->>'adminEmail', ''),
  coalesce((value->>'orderNotifications')::boolean, true),
  coalesce((value->>'paymentNotifications')::boolean, true),
  coalesce((value->>'customerUpdates')::boolean, true),
  coalesce(value->>'adminPhoto', ''),
  coalesce(value->>'websiteLogo', ''),
  coalesce(value->>'businessCoverPhoto', '')
from public.kv_store_ace761ff
where key = 'business-settings'
on conflict (id) do update set
  business_name = excluded.business_name,
  contact = excluded.contact,
  email = excluded.email,
  address = excluded.address,
  description = excluded.description,
  gcash = excluded.gcash,
  metrobank = excluded.metrobank,
  maribank = excluded.maribank,
  cod_enabled = excluded.cod_enabled,
  pateros_delivery_enabled = excluded.pateros_delivery_enabled,
  delivery_notes = excluded.delivery_notes,
  cancellation_policy = excluded.cancellation_policy,
  processing_policy = excluded.processing_policy,
  admin_name = excluded.admin_name,
  admin_email = excluded.admin_email,
  order_notifications = excluded.order_notifications,
  payment_notifications = excluded.payment_notifications,
  customer_updates = excluded.customer_updates,
  admin_photo_url = excluded.admin_photo_url,
  website_logo_url = excluded.website_logo_url,
  business_cover_photo_url = excluded.business_cover_photo_url;

insert into public.business_couriers (
  settings_id,
  courier_name,
  enabled,
  display_order
)
select
  1,
  trim(courier.value),
  true,
  courier.ordinality::integer - 1
from public.kv_store_ace761ff k
cross join lateral regexp_split_to_table(
  coalesce(k.value->>'couriers', ''),
  '\s*,\s*'
) with ordinality courier(value, ordinality)
where k.key = 'business-settings'
  and trim(courier.value) <> ''
  and exists (select 1 from public.business_settings where id = 1)
on conflict (settings_id, courier_name) do update set
  enabled = excluded.enabled,
  display_order = excluded.display_order;

commit;

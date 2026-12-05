-- Read-only validation report for the EATS Ria KV-to-relational backfill.
-- Run after the schema and backfill in a privileged SQL session.
-- Every statement below is SELECT-only.

-- High-level source and destination counts.
select 'profiles_with_auth_user' as entity,
  count(*) filter (
    where exists (
      select 1 from auth.users u
      where u.id::text = coalesce(k.value->>'userId', split_part(k.key, ':', 2))
    )
  ) as kv_count,
  (select count(*) from public.profiles) as relational_count
from public.kv_store_ace761ff k
where k.key like 'profile:%';

select 'addresses' as entity,
  coalesce(sum(jsonb_array_length(
    case when jsonb_typeof(value) = 'array' then value else '[]'::jsonb end
  )), 0) as kv_count,
  (select count(*) from public.addresses) as relational_count
from public.kv_store_ace761ff
where key like 'addresses:%';

select 'products' as entity,
  coalesce(jsonb_array_length(
    case when jsonb_typeof(value) = 'array' then value else '[]'::jsonb end
  ), 0) as kv_catalog_count,
  (select count(*) from public.products) as relational_count_including_historical
from public.kv_store_ace761ff
where key = 'catalog';

select 'orders' as entity,
  count(*) as kv_count,
  (select count(*) from public.orders) as relational_count
from public.kv_store_ace761ff
where key like 'order:%';

select 'order_items' as entity,
  coalesce(sum(jsonb_array_length(
    case when jsonb_typeof(value->'items') = 'array'
      then value->'items' else '[]'::jsonb end
  )), 0) as kv_count,
  (select count(*) from public.order_items) as relational_count
from public.kv_store_ace761ff
where key like 'order:%';

select 'payments' as entity,
  count(*) as expected_from_orders,
  (select count(*) from public.payments) as relational_count
from public.kv_store_ace761ff
where key like 'order:%';

select 'payment_proofs' as entity,
  count(*) filter (where coalesce(value->>'paymentProofPath', '') <> '') as kv_count,
  (select count(*) from public.payment_proofs) as relational_count
from public.kv_store_ace761ff
where key like 'order:%';

select 'reviews' as entity,
  count(*) as kv_count,
  (select count(*) from public.reviews) as relational_count
from public.kv_store_ace761ff
where key like 'review:%';

-- KV profiles that cannot be linked safely to auth.users.
select
  k.key,
  k.value->>'userId' as stored_user_id,
  k.value->>'email' as stored_email
from public.kv_store_ace761ff k
where k.key like 'profile:%'
  and not exists (
    select 1
    from auth.users u
    where u.id::text = coalesce(k.value->>'userId', split_part(k.key, ':', 2))
  );

-- Auth identities without a relational profile. Review expected system/test
-- accounts before cutover; requireUser should create legitimate missing rows.
select u.id, u.email, u.created_at
from auth.users u
left join public.profiles profiles on profiles.user_id = u.id
where profiles.user_id is null
order by u.created_at;

-- Guest and unresolved order ownership mapping.
select
  count(*) filter (where customer_user_id is not null) as registered_orders,
  count(*) filter (
    where customer_user_id is null and legacy_owner_key like 'guest-%'
  ) as guest_orders,
  count(*) filter (
    where customer_user_id is null
      and coalesce(legacy_owner_key, '') not like 'guest-%'
  ) as unresolved_non_guest_orders
from public.orders;

-- Checkout request IDs must remain globally unique for relational idempotency.
select checkout_request_id, count(*) as duplicate_count
from public.orders
where checkout_request_id is not null
group by checkout_request_id
having count(*) > 1;

-- Order totals must match migrated line totals.
select
  orders.id,
  orders.total as stored_total,
  coalesce(sum(items.unit_price * items.quantity), 0) as calculated_total,
  orders.total - coalesce(sum(items.unit_price * items.quantity), 0) as difference
from public.orders orders
left join public.order_items items on items.order_id = orders.id
group by orders.id, orders.total
having orders.total <> coalesce(sum(items.unit_price * items.quantity), 0)
order by orders.id;

-- Each order should have exactly one payment after the initial migration.
select orders.id, count(payments.id) as payment_count
from public.orders orders
left join public.payments payments on payments.order_id = orders.id
group by orders.id
having count(payments.id) <> 1
order by orders.id;

-- Relational proof rows whose private Storage object is absent.
select
  proofs.id,
  payments.order_id,
  proofs.storage_bucket,
  proofs.storage_path
from public.payment_proofs proofs
join public.payments payments on payments.id = proofs.payment_id
left join storage.objects object
  on object.bucket_id = proofs.storage_bucket
  and object.name = proofs.storage_path
where object.id is null;

-- Storage proof objects that have not been referenced by a relational proof.
select object.name, object.created_at, object.metadata
from storage.objects object
left join public.payment_proofs proofs
  on proofs.storage_bucket = object.bucket_id
  and proofs.storage_path = object.name
where object.bucket_id = 'payment-proofs'
  and proofs.id is null
order by object.name;

-- Reviews that no longer point to their claimed completed purchase.
select
  reviews.id,
  reviews.product_id,
  reviews.user_id,
  reviews.order_id
from public.reviews reviews
left join public.orders orders on orders.id = reviews.order_id
left join public.order_items items
  on items.order_id = reviews.order_id
  and items.product_id = reviews.product_id
where reviews.order_id is not null
group by reviews.id, reviews.product_id, reviews.user_id, reviews.order_id, orders.status
having orders.id is null
  or orders.status <> 'COMPLETED'
  or count(items.id) = 0;

-- No user may have multiple default addresses.
select user_id, count(*) as default_count
from public.addresses
where is_default
group by user_id
having count(*) > 1;

-- Useful business totals for comparison with the current admin dashboard.
select
  count(*) as completed_order_count,
  coalesce(sum(total), 0) as completed_sales
from public.orders
where status = 'COMPLETED';

select
  status,
  count(*) as order_count,
  coalesce(sum(total), 0) as order_total
from public.orders
group by status
order by status;

select
  payments.method,
  payments.status,
  count(*) as payment_count,
  coalesce(sum(payments.amount), 0) as payment_total
from public.payments
group by payments.method, payments.status
order by payments.method, payments.status;

-- Confirm that the original KV source remains present.
select
  count(*) as kv_row_count,
  min(key) as first_key,
  max(key) as last_key
from public.kv_store_ace761ff;

begin;

alter table public.orders
  add column if not exists is_guest boolean not null default false,
  add column if not exists guest_access_token_hash text,
  add column if not exists guest_access_expires_at timestamptz;

create unique index if not exists orders_guest_access_token_hash_idx
  on public.orders (guest_access_token_hash)
  where guest_access_token_hash is not null;

alter table public.orders
  drop constraint if exists orders_guest_access_consistency;
alter table public.orders
  add constraint orders_guest_access_consistency check (
    not is_guest or (
      customer_user_id is null
      and guest_access_token_hash is not null
      and guest_access_expires_at is not null
    )
  );

create table if not exists public.guest_checkout_rate_limits (
  bucket_hash text primary key,
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 1 check (attempt_count > 0),
  updated_at timestamptz not null default now()
);

alter table public.guest_checkout_rate_limits enable row level security;
revoke all on table public.guest_checkout_rate_limits from anon, authenticated;
grant all on table public.guest_checkout_rate_limits to service_role;

create or replace function public.eats_ria_take_guest_checkout_slot(
  p_bucket_hash text,
  p_max_attempts integer default 5,
  p_window_seconds integer default 900
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempt_count integer;
begin
  if
    p_bucket_hash is null
    or length(p_bucket_hash) <> 64
    or p_max_attempts < 1
    or p_window_seconds < 60
  then
    return false;
  end if;

  insert into public.guest_checkout_rate_limits (
    bucket_hash,
    window_started_at,
    attempt_count,
    updated_at
  )
  values (p_bucket_hash, now(), 1, now())
  on conflict (bucket_hash) do update
  set
    window_started_at = case
      when guest_checkout_rate_limits.window_started_at
        <= now() - make_interval(secs => p_window_seconds)
      then now()
      else guest_checkout_rate_limits.window_started_at
    end,
    attempt_count = case
      when guest_checkout_rate_limits.window_started_at
        <= now() - make_interval(secs => p_window_seconds)
      then 1
      else guest_checkout_rate_limits.attempt_count + 1
    end,
    updated_at = now()
  returning attempt_count into v_attempt_count;

  return v_attempt_count <= p_max_attempts;
end;
$$;

revoke all on function public.eats_ria_take_guest_checkout_slot(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.eats_ria_take_guest_checkout_slot(text, integer, integer)
  to service_role;

create or replace function public.eats_ria_create_guest_order(
  p_checkout_request_id uuid,
  p_guest_access_token_hash text,
  p_guest_access_expires_at timestamptz,
  p_legacy_owner_key text,
  p_customer_name text,
  p_customer_email text,
  p_customer_contact text,
  p_address_snapshot text,
  p_preferred_date date,
  p_preferred_time time,
  p_total numeric,
  p_fulfillment text,
  p_courier text,
  p_fulfillment_info text,
  p_notes text,
  p_items jsonb,
  p_payment_method text,
  p_payment_status text,
  p_proof_path text default null,
  p_proof_name text default '',
  p_proof_mime_type text default null,
  p_proof_byte_size bigint default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id text :=
    'EATS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
  v_payment_id uuid;
begin
  if
    p_checkout_request_id is null
    or p_guest_access_token_hash !~ '^[0-9a-f]{64}$'
    or p_guest_access_expires_at <= now()
    or p_total <= 0
    or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) = 0
  then
    raise exception 'Invalid guest order payload.';
  end if;

  insert into public.orders (
    id,
    customer_user_id,
    legacy_owner_key,
    checkout_request_id,
    customer_name,
    customer_email,
    customer_contact,
    address_snapshot,
    preferred_date,
    preferred_time,
    total,
    fulfillment,
    courier,
    fulfillment_info,
    status,
    notes,
    is_guest,
    guest_access_token_hash,
    guest_access_expires_at
  )
  values (
    v_order_id,
    null,
    p_legacy_owner_key,
    p_checkout_request_id,
    p_customer_name,
    p_customer_email,
    p_customer_contact,
    p_address_snapshot,
    p_preferred_date,
    p_preferred_time,
    p_total,
    p_fulfillment,
    p_courier,
    p_fulfillment_info,
    case when p_payment_method = 'COD/COP' then 'PENDING ADMIN CONFIRMATION'
         else 'PENDING PAYMENT VERIFICATION' end,
    p_notes,
    true,
    p_guest_access_token_hash,
    p_guest_access_expires_at
  );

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
    customization_fee
  )
  select
    v_order_id,
    item.line_number,
    item.product_id,
    item.product_name,
    item.category_name,
    item.product_image_url,
    item.unit_price,
    item.quantity,
    item.flavor,
    item.size,
    item.frosting,
    item.design,
    item.message,
    item.instructions,
    item.theme,
    item.colors,
    item.personalized_for,
    item.reference_name,
    item.customization_fee
  from jsonb_to_recordset(p_items) as item(
    line_number integer,
    product_id bigint,
    product_name text,
    category_name text,
    product_image_url text,
    unit_price numeric,
    quantity integer,
    flavor text,
    size text,
    frosting text,
    design text,
    message text,
    instructions text,
    theme text,
    colors text,
    personalized_for text,
    reference_name text,
    customization_fee numeric
  );

  insert into public.payments (
    order_id,
    method,
    status,
    amount
  )
  values (
    v_order_id,
    p_payment_method,
    p_payment_status,
    p_total
  )
  returning id into v_payment_id;

  if p_proof_path is not null then
    insert into public.payment_proofs (
      payment_id,
      storage_bucket,
      storage_path,
      original_filename,
      mime_type,
      byte_size
    )
    values (
      v_payment_id,
      'payment-proofs',
      p_proof_path,
      p_proof_name,
      p_proof_mime_type,
      p_proof_byte_size
    );
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.eats_ria_create_guest_order(
  uuid,
  text,
  timestamptz,
  text,
  text,
  text,
  text,
  text,
  date,
  time,
  numeric,
  text,
  text,
  text,
  text,
  jsonb,
  text,
  text,
  text,
  text,
  text,
  bigint
) from public, anon, authenticated;

grant execute on function public.eats_ria_create_guest_order(
  uuid,
  text,
  timestamptz,
  text,
  text,
  text,
  text,
  text,
  date,
  time,
  numeric,
  text,
  text,
  text,
  text,
  jsonb,
  text,
  text,
  text,
  text,
  text,
  bigint
) to service_role;

comment on column public.orders.guest_access_token_hash is
  'SHA-256 hash of the guest tracking secret; the plaintext token is never stored.';
comment on table public.guest_checkout_rate_limits is
  'Hashed, short-window anti-abuse counters used only by the Edge Function.';
comment on function public.eats_ria_create_guest_order is
  'Creates the guest order, line items, payment, and proof metadata in one transaction.';

commit;

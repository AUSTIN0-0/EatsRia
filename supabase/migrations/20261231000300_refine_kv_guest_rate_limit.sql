begin;

create or replace function public.eats_ria_take_kv_guest_checkout_slot(
  p_bucket_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_attempt_count integer;
begin
  if p_bucket_hash is null or p_bucket_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid guest checkout rate-limit bucket';
  end if;

  delete from public.kv_guest_checkout_rate_limits
    where updated_at < v_now - interval '1 day';

  insert into public.kv_guest_checkout_rate_limits (
    bucket_hash,
    window_started_at,
    attempt_count,
    updated_at
  )
  values (p_bucket_hash, v_now, 1, v_now)
  on conflict (bucket_hash) do update
    set window_started_at = case
          when public.kv_guest_checkout_rate_limits.window_started_at
            <= v_now - interval '15 minutes'
          then v_now
          else public.kv_guest_checkout_rate_limits.window_started_at
        end,
        attempt_count = case
          when public.kv_guest_checkout_rate_limits.window_started_at
            <= v_now - interval '15 minutes'
          then 1
          else public.kv_guest_checkout_rate_limits.attempt_count + 1
        end,
        updated_at = v_now
  returning attempt_count into v_attempt_count;

  return v_attempt_count <= 5;
end;
$function$;

create or replace function public.eats_ria_create_kv_guest_order(
  p_checkout_request_id uuid,
  p_guest_token_hash text,
  p_bucket_hash text,
  p_order_key text,
  p_order jsonb,
  p_expires_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_existing public.kv_guest_order_access%rowtype;
  v_order jsonb;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if p_guest_token_hash is null
    or p_guest_token_hash !~ '^[0-9a-f]{64}$'
    or p_bucket_hash is null
    or p_bucket_hash !~ '^[0-9a-f]{64}$'
    or p_order is null
    or p_order_key is distinct from (
      'order:guest-' || p_guest_token_hash || ':' || (p_order ->> 'id')
    )
    or p_order ->> 'userId' is distinct from ('guest-' || p_guest_token_hash)
    or p_order ->> 'checkoutRequestId' is distinct from p_checkout_request_id::text
    or p_order ->> 'id' !~ '^EATS-[0-9A-F]{32}$'
    or p_order ->> 'id' is distinct from (
      'EATS-' || pg_catalog.upper(
        pg_catalog.replace(p_checkout_request_id::text, '-', '')
      )
    )
    or p_order ->> 'isGuest' is distinct from 'true'
    or p_order ? 'guestAccessToken'
    or p_order ? 'paymentProofData'
    or p_expires_at is null
    or p_expires_at <= v_now
    or p_expires_at > v_now + interval '31 days'
  then
    raise exception 'Invalid guest checkout payload';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_checkout_request_id::text, 0)
  );

  select *
    into v_existing
    from public.kv_guest_order_access
    where checkout_request_id = p_checkout_request_id;

  if found then
    if v_existing.guest_token_hash <> p_guest_token_hash
      or v_existing.guest_access_expires_at <= v_now
    then
      return pg_catalog.jsonb_build_object('error', 'checkout_conflict');
    end if;

    select value
      into v_order
      from public.kv_store_ace761ff
      where key = v_existing.order_key;

    if v_order is null then
      return pg_catalog.jsonb_build_object('error', 'checkout_conflict');
    end if;
    return pg_catalog.jsonb_build_object(
      'order', v_order,
      'created', false
    );
  end if;

  insert into public.kv_store_ace761ff (key, value)
  values (p_order_key, p_order);

  insert into public.kv_guest_order_access (
    checkout_request_id,
    guest_token_hash,
    order_id,
    order_key,
    guest_access_expires_at
  )
  values (
    p_checkout_request_id,
    p_guest_token_hash,
    p_order ->> 'id',
    p_order_key,
    p_expires_at
  );

  return pg_catalog.jsonb_build_object(
    'order', p_order,
    'created', true
  );
end;
$function$;

revoke all on function public.eats_ria_take_kv_guest_checkout_slot(text)
  from public, anon, authenticated;
grant execute on function public.eats_ria_take_kv_guest_checkout_slot(text)
  to service_role;
revoke all on function public.eats_ria_create_kv_guest_order(
  uuid, text, text, text, jsonb, timestamptz
) from public, anon, authenticated;
grant execute on function public.eats_ria_create_kv_guest_order(
  uuid, text, text, text, jsonb, timestamptz
) to service_role;

commit;

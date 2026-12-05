-- ISOLATED EATS-Ria-Testing ONLY. Never apply to production without a
-- verified full backup, staged KV→relational migration, and cutover plan.
-- Intended after the 20261018 guest checkout migration.
begin;

-- Two pending states distinguish downpayment verification from COD/COP approval.
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (
  status in (
    'PENDING PAYMENT VERIFICATION', 'PENDING ADMIN CONFIRMATION',
    'ORDER CONFIRMED', 'PREPARING', 'READY FOR PICKUP / DELIVERY',
    'COMPLETED', 'CANCELLED'
  )
);

alter table public.orders
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references public.profiles(user_id) on delete set null;

-- `amount` retains its historical meaning: TOTAL ORDER VALUE.
-- Verified downpayment is distinct from a fully paid order.
alter table public.payments
  add column if not exists required_downpayment_amount numeric(12,2)
    not null default 0 check (required_downpayment_amount >= 0),
  add column if not exists verified_downpayment_amount numeric(12,2)
    not null default 0 check (verified_downpayment_amount >= 0);
alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments add constraint payments_status_check check (
  status in (
    'PENDING', 'FOR VERIFICATION', 'DOWNPAYMENT VERIFIED',
    'PAID', 'FAILED', 'REFUNDED', 'COD/COP'
  )
);

-- Preserve historical payment records without claiming previously-verified funds.
-- Future order creations compute the exact minimum at checkout.
comment on column public.payments.required_downpayment_amount is
  'Required 10% of order total for online methods, zero for COD/COP.';
comment on column public.payments.verified_downpayment_amount is
  'Actual downpayment manually verified by an authorized administrator.';

-- Enforce pending→confirmed transitions in PostgreSQL, not just the admin UI.
create or replace function public.eats_ria_protect_order_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_method text;
  v_payment_status text;
  v_verified numeric;
  v_minimum numeric;
begin
  if tg_op = 'INSERT' then
    if new.status not in (
      'PENDING PAYMENT VERIFICATION', 'PENDING ADMIN CONFIRMATION'
    ) then
      raise exception 'New orders must wait for administrator approval.';
    end if;
    return new;
  end if;

  if old.status in (
    'PENDING PAYMENT VERIFICATION', 'PENDING ADMIN CONFIRMATION'
  ) and new.status not in (
    old.status, 'CANCELLED'
  ) then
    if new.status <> 'ORDER CONFIRMED' or
       new.approved_by is null or new.approved_at is null then
      raise exception 'Only an approved order can leave the pending state.';
    end if;
    select p.method, p.status, p.verified_downpayment_amount,
           ceil(new.total * 0.10 * 100) / 100
      into v_method, v_payment_status, v_verified, v_minimum
      from public.payments p
      where p.order_id = new.id;
    if not found then
      raise exception 'Payment record must exist before confirmation.';
    end if;
    if v_method = 'COD/COP' then
      if old.status <> 'PENDING ADMIN CONFIRMATION' or
         v_payment_status <> 'COD/COP' then
        raise exception 'COD/COP requires administrator order approval.';
      end if;
    elsif old.status <> 'PENDING PAYMENT VERIFICATION' or
          v_payment_status not in ('DOWNPAYMENT VERIFIED','PAID') or
          v_verified < v_minimum then
      raise exception 'Verified 10 percent downpayment required to confirm.';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.eats_ria_protect_order_approval() from public, anon, authenticated;

drop trigger if exists eats_ria_order_approval_guard on public.orders;
create trigger eats_ria_order_approval_guard
before insert or update of status on public.orders
for each row execute function public.eats_ria_protect_order_approval();

-- One trusted admin-only transaction verifies the actual amount and confirms.
create or replace function public.eats_ria_admin_confirm_order(
  p_order_id text,
  p_owner_key text,
  p_admin_user_id uuid,
  p_verified_downpayment_amount numeric default 0
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_minimum numeric;
begin
  if not exists (
    select 1 from public.profiles
    where user_id = p_admin_user_id and role = 'ADMIN' and active = true
  ) then
    raise exception 'Authorized administrator account required.';
  end if;
  if p_verified_downpayment_amount is null or
     p_verified_downpayment_amount < 0 then
    raise exception 'Invalid verified amount.';
  end if;

  select * into v_order from public.orders
    where id = p_order_id and legacy_owner_key = p_owner_key
    for update;
  if not found then raise exception 'Order not found.'; end if;
  if v_order.status not in (
    'PENDING PAYMENT VERIFICATION', 'PENDING ADMIN CONFIRMATION'
  ) then
    raise exception 'Only pending orders may be approved.';
  end if;

  select * into v_payment from public.payments
    where order_id = p_order_id for update;
  if not found then raise exception 'Order payment not found.'; end if;

  v_minimum := ceil(v_order.total * 0.10 * 100) / 100;
  if v_payment.method = 'COD/COP' then
    if v_order.status <> 'PENDING ADMIN CONFIRMATION' or
       p_verified_downpayment_amount <> 0 then
      raise exception 'COD/COP is exempt from downpayment.';
    end if;
    update public.payments
      set required_downpayment_amount = 0,
          verified_downpayment_amount = 0
      where id = v_payment.id;
  else
    if v_order.status <> 'PENDING PAYMENT VERIFICATION' or
       p_verified_downpayment_amount < v_minimum or
       p_verified_downpayment_amount > v_order.total then
      raise exception 'Verified downpayment does not meet the required 10 percent.';
    end if;
    if v_payment.status not in ('FOR VERIFICATION', 'PENDING') then
      raise exception 'Payment is not awaiting verification.';
    end if;
    if not exists (
      select 1 from public.payment_proofs
      where payment_id = v_payment.id
    ) then
      raise exception 'Cannot verify an online payment without saved proof.';
    end if;
    update public.payments
      set required_downpayment_amount = v_minimum,
          verified_downpayment_amount = p_verified_downpayment_amount,
          status = case when p_verified_downpayment_amount >= v_order.total
            then 'PAID' else 'DOWNPAYMENT VERIFIED' end,
          verified_at = now(),
          verified_by = p_admin_user_id
      where id = v_payment.id;
  end if;

  update public.orders
    set status = 'ORDER CONFIRMED',
        approved_at = now(),
        approved_by = p_admin_user_id
    where id = p_order_id;
  return true;
end;
$$;
revoke all on function public.eats_ria_admin_confirm_order(text,text,uuid,numeric)
  from public, anon, authenticated;
grant execute on function public.eats_ria_admin_confirm_order(text,text,uuid,numeric)
  to service_role;

-- Reapply the guest creation function with pending status and deposit accounting.
-- This also works if guest migration v18 was already installed in Testing.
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
    amount,
    required_downpayment_amount
  )
  values (
    v_order_id,
    p_payment_method,
    p_payment_status,
    p_total,
    case when p_payment_method = 'COD/COP' then 0
         else ceil(p_total * 0.10 * 100) / 100 end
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
  uuid,text,timestamptz,text,text,text,text,text,date,time,numeric,
  text,text,text,text,jsonb,text,text,text,text,text,bigint
) from public, anon, authenticated;
grant execute on function public.eats_ria_create_guest_order(
  uuid,text,timestamptz,text,text,text,text,text,date,time,numeric,
  text,text,text,text,jsonb,text,text,text,text,text,bigint
) to service_role;

commit;

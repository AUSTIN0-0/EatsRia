-- PHASE 3A (REVIEW ONLY - TESTING PROJECT ONLY). Promotes the reviewed STEP_355N_D
-- authenticated checkout function into the migration set, adapted for Phase 2 columns.
-- Apply AFTER migration 19 (payments.required_downpayment_amount, pending statuses)
-- and AFTER 20261120000000_add_tax_and_fee_columns.sql. Never run against production.
-- Changes vs the source file:
--   * stores subtotal / tax_rate / tax_amount (VAT-inclusive, 12%) / delivery_fee / rush fields
--   * rejects order_type <> 'REGULAR' (rush is feature-flagged off and has no migration yet)
--   * rejects a courier on Personal Pickup orders with a clear error
-- Downpayment stays 10% of total for every fulfillment type (unchanged).
begin;

create or replace function public.eats_ria_create_authenticated_order(
  p_actor_user_id uuid,
  p_checkout_request_id uuid,
  p_order jsonb,
  p_items jsonb,
  p_payment_method text,
  p_proof_path text default null,
  p_proof_name text default '',
  p_proof_mime_type text default null,
  p_proof_byte_size bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_role text;
  v_actor_active boolean;
  v_customer_user_id uuid;
  v_owner_key text;
  v_existing public.orders%rowtype;
  v_order_id text;
  v_item jsonb;
  v_item_count integer;
  v_index integer := 0;
  v_product record;
  v_product_id bigint;
  v_quantity integer;
  v_flavor text;
  v_size text;
  v_frosting text;
  v_design text;
  v_option_type text;
  v_option_name text;
  v_configured_count integer;
  v_option_delta numeric;
  v_option_total numeric;
  v_customizable boolean;
  v_customization_fee numeric;
  v_unit_price numeric;
  v_total numeric := 0;
  v_rows jsonb := '[]'::jsonb;
  v_payment_id uuid;
  v_payment_status text;
  v_order_status text;
  v_preferred_date date;
  v_preferred_time time;
begin
  if p_actor_user_id is null or p_checkout_request_id is null or
     jsonb_typeof(p_order) is distinct from 'object' or
     jsonb_typeof(p_items) is distinct from 'array' or
     p_payment_method not in ('GCash','Metrobank','Maribank','COD/COP') then
    raise exception 'Invalid checkout request.';
  end if;

  select role, active into v_actor_role, v_actor_active
    from public.profiles where user_id = p_actor_user_id;
  if v_actor_role not in ('CUSTOMER','ADMIN') or v_actor_active is distinct from true then
    raise exception 'Active authenticated account required.';
  end if;

  v_owner_key := p_order->>'legacy_owner_key';
  v_customer_user_id := nullif(p_order->>'customer_user_id','')::uuid;
  if v_owner_key is null or length(v_owner_key) not between 1 and 120 then
    raise exception 'Invalid order ownership.';
  end if;
  if v_actor_role = 'CUSTOMER' and
     (v_customer_user_id is distinct from p_actor_user_id or
      v_owner_key <> p_actor_user_id::text) then
    raise exception 'Customer order ownership mismatch.';
  end if;
  if v_customer_user_id is not null and not exists (
    select 1 from public.profiles where user_id = v_customer_user_id
  ) then
    raise exception 'Customer account does not exist.';
  end if;

  -- Serializes concurrent retries for this request. The unique index is a second defense.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_checkout_request_id::text, 0)
  );
  select * into v_existing from public.orders
    where checkout_request_id = p_checkout_request_id;
  if found then
    if v_actor_role = 'CUSTOMER' and (
       v_existing.legacy_owner_key is distinct from v_owner_key or
       v_existing.customer_user_id is distinct from p_actor_user_id) then
      raise exception 'Checkout request ID belongs to a different account.';
    end if;
    return pg_catalog.jsonb_build_object('order_id',v_existing.id,'created',false);
  end if;

  if length(btrim(coalesce(p_order->>'customer_name',''))) not between 1 and 120 or
     coalesce(p_order->>'customer_contact','') !~ '^[0-9]{11}$' or
     length(coalesce(p_order->>'customer_email','')) > 254 or
     length(coalesce(p_order->>'address_snapshot','')) > 500 or
     length(coalesce(p_order->>'fulfillment_info','')) not between 1 and 500 or
     length(coalesce(p_order->>'notes','')) > 2000 or
     length(coalesce(p_order->>'legacy_date','')) > 80 or
     p_order->>'fulfillment' not in ('Delivery','Personal Pickup') or
     p_order->>'courier' not in (
       'Grab','inDrive','Lalamove','JoyRide','EATS Ria Delivery','Not applicable'
     ) or
     (p_order->>'fulfillment' = 'Delivery' and
      length(btrim(coalesce(p_order->>'address_snapshot',''))) = 0) then
    raise exception 'Invalid order contact, schedule or fulfillment.';
  end if;
  -- Rush orders need the separate rush migration (order_type + fee). Until it exists,
  -- refuse them instead of silently creating a regular order without the rush fee.
  if coalesce(p_order->>'order_type','REGULAR') <> 'REGULAR' then
    raise exception 'Rush checkout is not enabled.';
  end if;
  if p_order->>'fulfillment' = 'Personal Pickup' and p_order->>'courier' <> 'Not applicable' then
    raise exception 'Pickup orders cannot use a courier.';
  end if;
  v_preferred_date := nullif(p_order->>'preferred_date','')::date;
  v_preferred_time := nullif(p_order->>'preferred_time','')::time;
  if v_preferred_date is null or v_preferred_time is null then
    raise exception 'Preferred date and time are required.';
  end if;
  v_item_count := pg_catalog.jsonb_array_length(p_items);
  if v_item_count not between 1 and 20 then
    raise exception 'Checkout must contain 1 to 20 order items.';
  end if;

  for v_item in select value from pg_catalog.jsonb_array_elements(p_items)
  loop
    v_index := v_index + 1;
    if pg_catalog.jsonb_typeof(v_item) is distinct from 'object' or
       coalesce(v_item->>'product_id','') !~ '^[0-9]{1,18}$' or
       coalesce(v_item->>'quantity','') !~ '^[0-9]{1,2}$' then
      raise exception 'Invalid product identifier or quantity.';
    end if;
    v_product_id := (v_item->>'product_id')::bigint;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity not between 1 and 20 then
      raise exception 'Invalid product quantity.';
    end if;

    select p.id, p.name, p.base_price, p.image_url, p.available, p.stock,
           c.name as category_name, c.enabled as category_enabled
    into v_product
      from public.products p
      join public.categories c on c.id = p.category_id
      where p.id = v_product_id
      for share of p, c;
    if not found or v_product.available is distinct from true or
       v_product.category_enabled is distinct from true or
       (v_product.stock is not null and v_quantity > v_product.stock) then
      raise exception 'Selected product is unavailable.';
    end if;

    v_size := coalesce(nullif(v_item->>'size',''),'6 inch');
    v_flavor := coalesce(nullif(v_item->>'flavor',''),'Vanilla');
    v_frosting := coalesce(nullif(v_item->>'frosting',''),'Creamy Frosting');
    v_design := coalesce(nullif(v_item->>'design',''),'Standard design');
    if greatest(length(v_size),length(v_flavor),length(v_frosting),length(v_design)) > 80 then
      raise exception 'Product option is too long.';
    end if;

    v_option_total := 0;
    v_customization_fee := 0;
    v_customizable := v_product.category_name in ('Minimalist Cake','Number Cake','Money Cake');
    foreach v_option_type in array array['SIZE','FLAVOR','FROSTING','DESIGN']
    loop
      v_option_name := case v_option_type
        when 'SIZE' then v_size when 'FLAVOR' then v_flavor
        when 'FROSTING' then v_frosting else v_design end;
      select count(*), max(price_delta) filter (where name = v_option_name)
        into v_configured_count, v_option_delta
        from public.product_options
        where product_id = v_product_id and option_type = v_option_type and enabled;
      if v_configured_count > 0 then
        if v_option_delta is null then
          raise exception 'Unrecognized configured product option.';
        end if;
        v_option_total := v_option_total + v_option_delta;
      else
        if (v_option_type = 'SIZE' and v_option_name not in (
            '6 inch','8 inch','10 inch','8 inch (+₱450)','10 inch (+₱850)')) or
           (v_option_type = 'FLAVOR' and v_option_name not in (
            'Vanilla','Chocolate','Ube','Red velvet')) or
           (v_option_type = 'FROSTING' and v_option_name not in (
            'Creamy Frosting','Chocolate','Whipped Cream','Cream Cheese')) or
           (v_option_type = 'DESIGN' and v_option_name not in (
            'Standard design','Personalized colors','Fully customized')) then
          raise exception 'Invalid product option.';
        end if;
        if v_option_type = 'SIZE' then
          v_option_total := v_option_total +
            case when v_size like '8%' then 450
                 when v_size like '10%' then 850 else 0 end;
        elsif v_option_type = 'DESIGN' and v_customizable then
          v_customization_fee := case v_design
            when 'Fully customized' then 500
            when 'Personalized colors' then 250 else 150 end;
          v_option_total := v_option_total + v_customization_fee;
        end if;
      end if;
    end loop;

    v_unit_price := v_product.base_price + v_option_total;
    if v_unit_price < 0 or v_unit_price > 1000000 then
      raise exception 'Invalid server-calculated unit price.';
    end if;
    v_total := v_total + v_unit_price * v_quantity;
    if v_total > 1000000 then raise exception 'Order exceeds maximum amount.'; end if;

    if greatest(
      length(coalesce(v_item->>'message','')),
      length(coalesce(v_item->>'instructions','')),
      length(coalesce(v_item->>'theme','')),
      length(coalesce(v_item->>'colors','')),
      length(coalesce(v_item->>'personalized_for','')),
      length(coalesce(v_item->>'reference_name',''))
    ) > 1000 then raise exception 'Customization detail is too long.'; end if;
    v_rows := v_rows || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'line_number',v_index,'product_id',v_product.id,
      'product_name',v_product.name,'category_name',v_product.category_name,
      'product_image_url',v_product.image_url,'unit_price',v_unit_price,
      'quantity',v_quantity,'flavor',v_flavor,'size',v_size,
      'frosting',v_frosting,'design',v_design,
      'message',left(coalesce(v_item->>'message',''),300),
      'instructions',left(coalesce(v_item->>'instructions',''),1000),
      'theme',left(coalesce(v_item->>'theme',''),200),
      'colors',left(coalesce(v_item->>'colors',''),200),
      'personalized_for',left(coalesce(v_item->>'personalized_for',''),200),
      'reference_name',left(coalesce(v_item->>'reference_name',''),255),
      'customization_fee',v_customization_fee
    ));
  end loop;
  if v_total <= 0 then raise exception 'Order amount must be positive.'; end if;

  if p_proof_path is not null then
    if p_proof_mime_type not in ('image/jpeg','image/png') or
       p_proof_byte_size not between 1 and 2097152 or
       length(p_proof_name) > 255 or
       left(p_proof_path, length(v_owner_key || '/' || p_checkout_request_id::text || '/'))
         <> v_owner_key || '/' || p_checkout_request_id::text || '/' or
       not exists (select 1 from storage.objects
                   where bucket_id = 'payment-proofs' and name = p_proof_path) then
      raise exception 'Payment proof is invalid or missing from private Storage.';
    end if;
  elsif p_payment_method <> 'COD/COP' and v_actor_role <> 'ADMIN' then
    raise exception 'A payment proof is required for online checkout.';
  end if;

  v_order_id := 'EATS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,16));
  v_order_status := case when p_payment_method = 'COD/COP'
    then 'PENDING ADMIN CONFIRMATION' else 'PENDING PAYMENT VERIFICATION' end;
  v_payment_status := case when p_payment_method = 'COD/COP'
    then 'COD/COP' else 'FOR VERIFICATION' end;

  insert into public.orders (
    id,customer_user_id,legacy_owner_key,checkout_request_id,
    customer_name,customer_email,customer_contact,address_snapshot,legacy_date,
    preferred_date,preferred_time,total,fulfillment,courier,fulfillment_info,status,notes,
    subtotal,tax_rate,tax_amount,delivery_fee,is_rush,rush_fee
  ) values (
    v_order_id,v_customer_user_id,v_owner_key,p_checkout_request_id,
    btrim(p_order->>'customer_name'),coalesce(p_order->>'customer_email',''),
    p_order->>'customer_contact',coalesce(p_order->>'address_snapshot',''),
    coalesce(p_order->>'legacy_date',''),v_preferred_date,v_preferred_time,v_total,
    p_order->>'fulfillment',p_order->>'courier',p_order->>'fulfillment_info',
    v_order_status,coalesce(p_order->>'notes',''),
    v_total,12,round(v_total * 12 / 112, 2),0,false,0
  );

  insert into public.order_items (
    order_id,line_number,product_id,product_name,category_name,product_image_url,
    unit_price,quantity,flavor,size,frosting,design,message,instructions,
    theme,colors,personalized_for,reference_name,customization_fee
  ) select
    v_order_id,i.line_number,i.product_id,i.product_name,i.category_name,i.product_image_url,
    i.unit_price,i.quantity,i.flavor,i.size,i.frosting,i.design,i.message,i.instructions,
    i.theme,i.colors,i.personalized_for,i.reference_name,i.customization_fee
  from pg_catalog.jsonb_to_recordset(v_rows) as i(
    line_number integer, product_id bigint, product_name text, category_name text,
    product_image_url text, unit_price numeric, quantity integer, flavor text,
    size text, frosting text, design text, message text, instructions text,
    theme text, colors text, personalized_for text, reference_name text,
    customization_fee numeric
  );

  insert into public.payments (
    order_id,method,status,amount,required_downpayment_amount
  ) values (
    v_order_id,p_payment_method,v_payment_status,v_total,
    case when p_payment_method = 'COD/COP' then 0
      else ceil(v_total * 10) / 100 end
  ) returning id into v_payment_id;

  if p_proof_path is not null then
    insert into public.payment_proofs (
      payment_id,storage_bucket,storage_path,original_filename,mime_type,byte_size
    ) values (
      v_payment_id,'payment-proofs',p_proof_path,
      coalesce(p_proof_name,''),p_proof_mime_type,p_proof_byte_size
    );
  end if;

  return pg_catalog.jsonb_build_object('order_id',v_order_id,'created',true);
end;
$$;

revoke all on function public.eats_ria_create_authenticated_order(
  uuid,uuid,jsonb,jsonb,text,text,text,text,bigint
) from public, anon, authenticated;
grant execute on function public.eats_ria_create_authenticated_order(
  uuid,uuid,jsonb,jsonb,text,text,text,text,bigint
) to service_role;

commit;

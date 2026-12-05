-- PHASE 3B (REVIEW ONLY - TESTING PROJECT ONLY). Promotes the atomic address-save RPC
-- into the migration set. Source: _local_qa/step36_atomic_addresses.sql, byte-identical to
-- the function in step42_testing_migration_REVIEW_ONLY.sql (verified). The source files
-- contain a local-database guard; this migration omits that guard and the function is unchanged.
-- Apply after the relational schema migration (needs public.addresses and public.profiles).
BEGIN;

CREATE OR REPLACE FUNCTION public.eats_ria_replace_customer_addresses_v1(
  p_user_id uuid,
  p_addresses jsonb
)
RETURNS SETOF public.addresses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_item jsonb;
  v_id uuid;
  v_owner uuid;
  v_legacy text;
  v_ids uuid[] := ARRAY[]::uuid[];
  v_legacy_ids text[] := ARRAY[]::text[];
  v_defaults integer := 0;
BEGIN
  IF p_user_id IS NULL
     OR pg_catalog.jsonb_typeof(p_addresses) IS DISTINCT FROM 'array'
  THEN
    RAISE EXCEPTION 'Invalid address request';
  END IF;

  IF pg_catalog.jsonb_array_length(p_addresses) > 100 THEN
    RAISE EXCEPTION 'Too many addresses';
  END IF;

  -- Serialize concurrent saves for the same customer.
  PERFORM 1
  FROM public.profiles
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer profile not found';
  END IF;

  -- Validate everything before modifying addresses.
  FOR v_item IN
    SELECT value
    FROM pg_catalog.jsonb_array_elements(p_addresses)
  LOOP
    IF pg_catalog.jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'Invalid address entry';
    END IF;

    IF NULLIF(v_item->>'id', '') IS NULL THEN
      RAISE EXCEPTION 'Address ID required';
    END IF;

    v_id := (v_item->>'id')::uuid;
    v_legacy := v_item->>'legacy_id';

    IF v_legacy IS NULL THEN
      RAISE EXCEPTION 'Legacy address ID required';
    END IF;

    IF v_id = ANY(v_ids)
       OR v_legacy = ANY(v_legacy_ids) THEN
      RAISE EXCEPTION 'Duplicate address identity';
    END IF;

    IF v_item->>'user_id'
       IS DISTINCT FROM p_user_id::text THEN
      RAISE EXCEPTION 'Address owner mismatch';
    END IF;

    IF NULLIF(pg_catalog.btrim(v_item->>'full_name'), '') IS NULL
       OR NULLIF(pg_catalog.btrim(v_item->>'contact'), '') IS NULL
    THEN
      RAISE EXCEPTION 'Name and contact required';
    END IF;

    IF v_item ? 'is_default'
       AND pg_catalog.jsonb_typeof(v_item->'is_default') <> 'boolean'
    THEN
      RAISE EXCEPTION 'Invalid default address flag';
    END IF;

    IF COALESCE((v_item->>'is_default')::boolean, false) THEN
      v_defaults := v_defaults + 1;
    END IF;

    SELECT user_id INTO v_owner
    FROM public.addresses
    WHERE id = v_id
    FOR UPDATE;

    IF FOUND AND v_owner <> p_user_id THEN
      RAISE EXCEPTION 'Address ownership mismatch';
    END IF;

    v_ids := pg_catalog.array_append(v_ids, v_id);
    v_legacy_ids := pg_catalog.array_append(
      v_legacy_ids, v_legacy
    );
  END LOOP;

  IF v_defaults > 1 THEN
    RAISE EXCEPTION 'Only one default address is allowed';
  END IF;

  -- All operations below occur inside one database transaction.
  UPDATE public.addresses
  SET is_default = false
  WHERE user_id = p_user_id AND is_default = true;

  -- Replacement semantics: remove addresses omitted by the client.
  DELETE FROM public.addresses
  WHERE user_id = p_user_id
    AND NOT (id = ANY(v_ids));

  FOR v_item IN
    SELECT value
    FROM pg_catalog.jsonb_array_elements(p_addresses)
  LOOP
    v_id := (v_item->>'id')::uuid;

    UPDATE public.addresses
    SET
      legacy_id = v_item->>'legacy_id',
      label = COALESCE(NULLIF(v_item->>'label', ''), 'Home'),
      full_name = v_item->>'full_name',
      contact = v_item->>'contact',
      house = COALESCE(v_item->>'house', ''),
      street = COALESCE(v_item->>'street', ''),
      barangay = COALESCE(v_item->>'barangay', ''),
      city = COALESCE(v_item->>'city', ''),
      province = COALESCE(v_item->>'province', ''),
      postal_code = COALESCE(v_item->>'postal_code', ''),
      notes = COALESCE(v_item->>'notes', ''),
      is_default = COALESCE(
        (v_item->>'is_default')::boolean, false
      )
    WHERE id = v_id AND user_id = p_user_id;

    IF NOT FOUND THEN
      INSERT INTO public.addresses (
        id, user_id, legacy_id, label,
        full_name, contact, house, street,
        barangay, city, province, postal_code,
        notes, is_default
      )
      VALUES (
        v_id,
        p_user_id,
        v_item->>'legacy_id',
        COALESCE(NULLIF(v_item->>'label', ''), 'Home'),
        v_item->>'full_name',
        v_item->>'contact',
        COALESCE(v_item->>'house', ''),
        COALESCE(v_item->>'street', ''),
        COALESCE(v_item->>'barangay', ''),
        COALESCE(v_item->>'city', ''),
        COALESCE(v_item->>'province', ''),
        COALESCE(v_item->>'postal_code', ''),
        COALESCE(v_item->>'notes', ''),
        COALESCE((v_item->>'is_default')::boolean, false)
      );
    END IF;
  END LOOP;

  RETURN QUERY
    SELECT a.*
    FROM public.addresses AS a
    WHERE a.user_id = p_user_id
    ORDER BY a.created_at, a.id;
END;
$function$;

-- Only the trusted backend service role may execute this RPC.
REVOKE ALL ON FUNCTION public.eats_ria_replace_customer_addresses_v1(uuid,jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eats_ria_replace_customer_addresses_v1(uuid,jsonb)
  TO service_role;

COMMIT;

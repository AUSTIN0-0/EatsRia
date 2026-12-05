# EATS Ria relational cutover plan

These files prepare a relational migration but do not execute it. The current
Edge Function continues to use `kv_store_ace761ff` until a separately reviewed
deployment changes that behavior.

## Required backups before any SQL is run

1. Export every `kv_store_ace761ff` row with its exact `key` and `value`.
2. Export Auth user IDs, emails, app metadata, and user metadata. Never export
   password hashes or place Auth exports in the repository.
3. List all objects in the private `payment-proofs` bucket, including object
   path, size, MIME type, and timestamps.
4. Record counts and checksums for `profile:`, `addresses:`, `cart:`, `order:`,
   and `review:` prefixes plus `catalog`, `categories`, and
   `business-settings`.
5. Take representative customer, order, receipt, review, and sales totals for
   before/after comparison.

## Proposed execution sequence

1. Restore the production exports into an isolated Supabase test project.
2. Apply `20261016000000_create_relational_schema.sql` in that test project.
3. Run `scripts/migrate_kv_to_relational.sql` there first with `ROLLBACK`.
4. Review errors, then rerun it with `COMMIT`.
5. Run every query in `scripts/validate_relational_migration.sql`.
6. Resolve missing Auth links, invalid legacy dates, duplicate defaults,
   missing Storage objects, and total mismatches before production approval.
7. Repeat the approved process against production during a controlled window.

The schema migration and backfill are additive. They do not drop, truncate, or
update `kv_store_ace761ff`, Auth users, or Storage objects.

## Edge Function work required after backfill approval

Keep all existing route paths and JSON response contracts while replacing KV
internals in `supabase/functions/server/index.tsx`:

- `requireUser` / `getProfile`: select or insert `profiles`.
- `POST /auth/signup`: create Auth identity, profile, cart, and initial address.
- `GET /store`: join categories, products, product options, settings, and
  couriers; map rows back to the current catalog/settings response.
- `GET /account`: load profile, addresses, cart items joined to products, and
  orders joined to order items and payments.
- Profile/address/cart writes: use transactions or SQL RPCs. Address and cart
  replacement must not leave partially deleted collections.
- Order creation: use one transaction for `orders`, `order_items`, `payments`,
  and `payment_proofs` metadata. Continue calculating prices on the server.
- Order reads: assemble the existing nested `Order` shape from relational rows.
- Customer cancellation: update only an order owned by the authenticated user.
- Reviews: validate completed purchases through `orders` and `order_items`;
  enrich admin results with profile/product joins.
- Admin order updates: retain the current explicit editable-field allowlist and
  split payment changes into `payments`.
- Admin order deletion: delete the Storage object first; only then delete the
  order transaction so cascading relational rows are removed. Reviews retain
  their content through `order_id ON DELETE SET NULL`.
- Payment-proof viewing: resolve `payment_proofs.storage_path` and continue
  issuing short-lived admin-only signed URLs.
- Store/settings writes: upsert relational products, options, category state,
  singleton settings, and couriers in a transaction.
- Customer administration: read and update `profiles`.

`src/lib/backend.ts` and the public API paths can remain unchanged. `src/App.tsx`
will need type normalization (notably UUID address IDs) and must stop allowing
authenticated localStorage mirrors to override server-authoritative data.

## Safe cutover and rollback

1. Add a server-side read mode that can compare relational results with KV
   results without returning relational data to users.
2. Shadow-read and reconcile profiles, catalog, carts, orders, reviews, payment
   state, proof paths, and dashboard totals.
3. During the rollback window, dual-write relational rows and KV compatibility
   records. Prefer transactional SQL functions or an outbox/reconciliation job
   over unrelated best-effort writes.
4. Switch reads to relational tables only after validation is clean.
5. If rollback is required, restore the prior Edge Function and KV reads.
   Reconcile any relational-only writes before rollback.
6. Keep the KV table and its backup for an agreed retention period. Removing it
   requires a separate explicit migration and approval.

Payment-proof files are never moved during this cutover, so rollback does not
require copying or renaming Storage objects.

## Production tests required

- Email/password and Google authentication.
- New signup creates profile, cart, and initial address.
- Profile and multiple-address editing, including one default address.
- Cart add/edit/remove and cross-session persistence.
- Customer and admin order creation with server-calculated totals.
- Idempotent checkout request handling.
- Registered and guest/manual orders.
- Customer cancellation ownership and status rules.
- Admin order and payment status updates.
- Admin editable order fields and protected pricing fields.
- Payment-proof upload, missing object, signed URL expiry/retry, and deletion.
- Completed-purchase review eligibility and moderation.
- Product/category/settings updates.
- Asia/Manila timestamps, receipts, sales totals, and analytics.
- Unauthorized customer/anonymous access to every admin route.
- Failure injection for transaction rollback and Storage/database cleanup.

## Storefront revision fields to test before cutover

The revised storefront does not require these fields to be activated in
production. Add them only through a separately reviewed migration in the
isolated EATS-Ria-Testing project first:

- Orders: `downpayment_amount`, `balance_amount`, `downpayment_verified_at`,
  `booking_status`, and a durable `downpayment_non_refundable` policy snapshot.
- Payments: distinguish reservation downpayments, balance payments, COD, and
  COP while retaining proof ownership and verification audit data.
- Order items: retain celebrant name/age and all cake/cupcake customization in
  the immutable order-item snapshot; prices must still be calculated by the
  server from approved product/options data.
- Reviews: add an `anonymous_display` boolean. Keep the authenticated profile
  association private while returning `Anonymous` publicly, enforce one review
  per purchased order item, and retain moderation status/audit timestamps.
- Guest checkout: use a server-issued, short-lived checkout session with rate
  limits and verified contact details. Never grant account/order-history access
  from an email or order number alone.

Before production use, implement checkout as a transactional PostgreSQL RPC so
order, item snapshot, payment/downpayment, proof metadata, and booking state
either all commit or all roll back. The current production-connected workspace
must remain authenticated and KV-backed until that work passes isolated tests
and receives explicit cutover approval.

# EATS Ria AI Project Context

## Project

EATS Ria is a web-based cake ordering and management system for customers, staff, and administrators. The repository combines a React storefront and order-management UI with a Supabase authentication/database/backend deployment.

## Verified Architecture

- Frontend: React 19, TypeScript, Vite 8, Tailwind/Vite integration, and custom CSS.
- Backend: one Supabase Edge Function named `make-server-ace761ff`, implemented with Deno/Hono.
- Authentication: Supabase Auth with PKCE browser sessions.
- Primary deployed storage: Supabase KV table `kv_store_ace761ff` for profiles, addresses, carts, catalog, orders, reviews, staff accounts, and audit records.
- Product gallery media: the public-read `product-media` Storage bucket is applied to the connected production project. Staff/Admin uploads go through authenticated Edge Function routes; the KV catalog stores up to four media URL/path/type records per product. JPG, PNG, GIF, and MP4 are accepted at up to 10 MB per file. The bucket is intentionally public for storefront delivery; uploads and unused-object cleanup remain server-authorized. The optional relational `products.media` column migration remains unapplied because production is KV-backed.
- Payment QR images: the public-read `payment-qr-codes` Storage bucket is applied to the connected project, with authenticated Admin-only uploads for separate GCash, Metrobank, and MariBank images. KV stores the public object paths in `business-settings`; relational mode uses the matching `business_settings` path columns. The bucket accepts JPG/PNG/WebP up to 2 MB. Admin upload and customer rendering still need an authenticated end-to-end test.
- Customer order reference images: the private `order-reference-images` bucket and matching Edge Function routes are deployed to the connected production project. Local source carries customer/guest-scoped JPG/PNG paths (10 MB max) through cart and order persistence and allows Staff/Admin to request five-minute signed URLs. Authenticated upload/order/staff-view flows still need an end-to-end customer test.
- Staff order workflow: KV-backed two-way order messages/status activity, token-authorized guest messaging, courier HTTPS links, balance-payment proof submission and Staff/Admin verification, and Staff-requested/Admin-approved refunds. Messages are stored with the order record (up to 100 entries); payment receipts remain in the existing private `payment-proofs` bucket and are exposed to Staff/Admin through five-minute signed URLs. The routes and one immutable subject per order conversation are deployed in Edge Function v40 to the user-confirmed isolated testing project. The matching frontend subject controls were pushed to the feature branch; Netlify deployment is not confirmed. No database migration is needed. Deno and authenticated end-to-end validation remain outstanding, and relational parity is not implemented.
- Checkout delivery addresses use the same shared Metro Manila city and city-dependent barangay options as signup; changing the city clears the selected barangay. The wide delivery form shows a live formatted-address preview ordered as house number, building name, street, barangay, and city, while checkout sends the composed address snapshot expected by existing order APIs. The “Use my current address” action uses the saved default address or the first saved address. Customers can add/edit addresses from checkout in Account > Saved Addresses and return to checkout afterward; guests are prompted to sign in. Pickup does not require an address.
- Optional relational backend: PostgreSQL relational routes behind `EATS_RIA_DATA_BACKEND=relational` in an explicitly matched non-production project. The schema, migrations, and test scripts are present.
- Database: Supabase/PostgreSQL migrations and first-time setup SQL.
- AI: Admin analytics and the authenticated-customer shopping assistant call Google's Gemini `generateContent` API through the shared Edge Function in KV and relational modes. `gemini_client.ts` owns the shared API request and response parsing; Admin analytics allowlists aggregate metrics. The customer assistant is rendered only for signed-in CUSTOMER accounts and independently enforces that role on the server. It answers known FAQs locally; other public menu/FAQ questions are sent only after the customer enables Gemini replies using the AI toggle beside the message box. A question-mark control beside the toggle opens the Gemini Free data-use disclosure, which also opens automatically when Gemini is enabled. The request contains only that question and allowlisted public product name/category/price/availability fields; no account, order, payment, or profile data or chat history is sent. The server rejects recognizable direct identifiers and private order/account intent before calling Google. Gemini replies are instructed to be concise and answer the specific question without restating it. Configure `GEMINI_API_KEY` and optional `GEMINI_MODEL` as Edge Function secrets; the default model is `gemini-3.1-flash-lite`. Gemini Free may use prompts and responses to improve products and may involve human review. The project owner confirmed Gemini API use was checked and permitted for this app; this confirmation has not been independently verified.
- Deployment target: Vite static frontend plus Supabase Edge Functions.

The configured public project reference is `pvdkydzahahzqtdlpvoc`. Only the public anon key belongs in frontend source. Service-role keys and other secrets must remain in the Supabase function runtime.

The user confirmed this connected project has been repurposed as isolated testing and approved synthetic test writes and the targeted payment QR bucket migration. The Supabase CLI still labels it `production`; reconfirm the target before future hosted writes. Session 44 deployed guest-order KV routes and removed its synthetic test order. Session 45 applied only the payment QR bucket migration; Netlify's current bundle includes the QR uploader.

## Repository Structure

- `src/App.tsx`: application state, authentication/session hydration, shopping, and top-level page switching.
- `src/pages/`: storefront, account, cart, tracking, gallery, reviews, and informational pages.
- `src/components/`: shared UI including authentication, checkout, header/footer, receipt, cart, and public chatbot.
- `src/admin/`: admin/staff dashboard, analytics, sections, modals, and dashboard state/actions.
- `src/admin/ProductMediaEditor.tsx`: four-slot product gallery uploader used in the Staff/Admin product editor.
- `src/lib/backend.ts`: frontend API, Supabase Auth, password, OAuth, and profile helpers.
- `src/lib/paymentQr.ts`: builds public customer-facing URLs for Admin-uploaded payment QR images.
- `src/lib/supabaseClient.ts`: Supabase client and Edge Function URL construction.
- `src/config/supabaseProject.ts`: public project reference and public anon key.
- `src/data/catalog.ts`: local starter catalog and defaults.
- `src/data/metroManilaLocations.ts`: shared city and city-dependent barangay choices for signup and delivery checkout.
- `src/styles/`: application CSS.
- `supabase/functions/make-server-ace761ff/`: Hono Edge Function, KV operations, and relational route registration.
- `supabase/functions/make-server-ace761ff/order_workflow.ts` and `kv_order_workflow_routes.ts`: shared order activity/status text and KV-only messaging, balance verification, and refund routes.
- `src/components/OrderConversation.tsx`: shared Staff/Admin/customer order thread UI.
- `supabase/functions/make-server-ace761ff/payment_qr_routes.ts`: Admin-authorized payment QR image upload/removal; `payment_policy.ts` validates Pateros COD delivery payloads.
- `supabase/migrations/`: KV, storage, relational schema, and feature migrations.
- `supabase/testing/`: isolated relational test tools and run instructions.
- `SECURITY-REVIEW.md`: security findings and remediations already recorded.

## Backend and Data

The Edge Function prefixes every route with `/make-server-ace761ff`. It exposes health, authentication, account, order, review, customer, staff, store, and admin routes. Server operations use the service-role Supabase client and must not be duplicated in browser code.

Important KV namespaces include:

- `profile:<userId>`
- `addresses:<userId>`
- `cart:<userId>`
- `order:<orderId>`
- `order:guest-<sha256GuestToken>:<orderId>` and the separate `kv_guest_order_access` index for guest-order ownership, idempotency, and expiry.
- `review:<productId>:<userId>`
- `staff-<uuid>` or staff profile records
- `audit:<timestamp>:<userId>:<uuid>`
- `catalog`
- `categories`
- `business-settings`

The relational migration defines `profiles`, `addresses`, `categories`, `products`, `product_options`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `payment_proofs`, `reviews`, `business_settings`, `business_couriers`, and supporting indexes/triggers/RLS configuration.

The additive product media migration adds a `media` JSONB column for relational catalog mode. Apply the `product-media` bucket and metadata migrations before deploying the matching Edge Function or enabling uploads. The known production project must not be changed without explicit approval.

## Authentication and Roles

- CUSTOMER: shopping, account, address, cart, order, review, and customer profile operations.
- STAFF: operations access for order/admin working surfaces and staff audit login/logout events. Staff role is synced between the profile and Supabase app metadata.
- ADMIN: administrative management of customers, staff, store, orders, payments, reviews, settings, and audit records.
- GUEST: browsing/cart is available; KV guest ordering is gated by `EATS_RIA_ENABLE_GUEST_ORDERS`, uses server-priced catalog items, durable atomic idempotency/rate limiting, and 30-day token-protected tracking. Guest orders are regular-only; COD still requires enabled Pateros delivery policy. The frontend submit control also requires `VITE_EATS_RIA_GUEST_CHECKOUT_TESTING=true` unless authenticated.

Administrative session hydration is backend-verified; a frontend role claim alone is not sufficient.

## Business Rules

- Philippine contact numbers must contain exactly 11 digits.
- Customer signup requires valid email, a strong password, and terms acceptance.
- Password reset and account update use Supabase Auth.
- Regular orders require at least seven days; rush orders require at least three days and add the project-defined rush fee.
- GCash and bank orders require a 10% downpayment and verification. COD is available only for regular Delivery orders whose selected city and composed address both identify Pateros, when COD and Pateros delivery settings are enabled. Cash on Pickup and Rush COD are not enabled. COD orders require Admin approval and no advance downpayment.
- Orders preserve historical item names/prices; later catalog changes must not silently rewrite order history.
- Customer cancellation is status-dependent.
- Completed-purchase verification is required for named customer reviews.
- Payment proof files are private and limited to supported image types and size limits.
- Customer reference images are intended to remain private, are scoped to the uploading customer or guest token, and are exposed to operations staff only through order-checked signed URLs.
- Online orders must have verified payment before delivery dispatch or completion. Refunds are derived from server-recorded verified payments; Staff requests them, Admin approves/rejects, and only Staff can record that an approved refund was sent.
- Staff may update operational order status and communicate with customers, but cannot edit customer-submitted details or notes. Order status moves through the server-validated preparation, ready, dispatch, and completion sequence.
- Admin/order mutation operations require server-side authorization.

## Existing UI and Design

The frontend is a custom EATS Ria branded storefront and dashboard rather than a generic component shell. Shared visual conventions live in `src/styles/index.css` and cart/ingredient/flavor CSS modules. The public site includes responsive storefront layouts, while the admin dashboard uses dedicated analytics and management sections. Checkout payment choices use compact responsive cards; payment instructions, QR details, and proof upload remain separate sections.

## Coding Conventions

- Preserve existing file structure and data types in `src/types.ts`.
- Use `apiRequest` for frontend calls to the Edge Function.
- Use public Supabase Auth from the browser; use service-role operations only inside the Edge Function.
- Keep historical order records immutable from product/catalog edits.
- Prefer existing Hono route patterns and SQL migrations over ad-hoc database changes.
- Validate inputs both in frontend forms and server routes.
- Use clear, status-specific UI copy and loading/error states.

## Known Limitations and Development Status

- Optional relational mode is implemented and has isolated testing tools, but it must not be enabled against the known production project.
- Gemini availability and quota are checked when the Admin analytics assistant sends an insight request; Settings does not imply the external service is currently reachable.
- Customer chatbot Gemini use is opt-in per mounted session, limited to public menu/FAQ questions, and protected by a per-account in-memory rate limit (best effort per Edge Function instance, not a durable distributed quota).
- The repository contains no automated Vitest/Jest test suite; available validation is typechecking, Vite build, Deno scripts, and manual/browser checks.
- Payment QR bucket, Edge Function v39, and the Netlify QR uploader are present; authenticated upload/removal and customer QR rendering remain unverified.
- Guest checkout was deployed and synthetically verified in KV mode during Session 44. The connected project is user-confirmed isolated testing but remains labeled production by the CLI; reconfirm before future hosted writes. The guest checkout UI still requires the test-only Vite flag.
- The Staff order workflow is deployed in the KV Edge Function (v39); no database migration was needed or applied. Deno typechecking and authenticated customer/Staff/Admin testing remain pending, and the static frontend release is unconfirmed. The optional relational backend has no matching workflow routes.
- Deployment status and live behavior must be verified against the connected project; see `AI_CURRENT_STATE.md` for checks and remaining gaps.

## Verified Features

The following have direct implementation evidence:

- Customer, admin, and staff role-aware authentication and redirects.
- Registration, 11-digit contact validation, email validation, password validation, Google OAuth, password recovery, and role verification.
- Customer account, address, cart, and order loading.
- KV-backed order, review, customer, staff, settings, and audit operations.
- Admin customer and staff management.
- Staff status/profile/deletion operations and login/audit event routes.
- Admin Staff enable/disable waits for Supabase Auth to apply/revoke the ban and surfaces Auth errors before updating the profile status.
- Staff operational navigation for products, categories, orders, and payments.
- Staff/Admin catalog and category availability save workflows.
- The customer home hero, featured product cards, and product gallery use the shared store catalog so removed products are not reintroduced from the static starter catalog.
- Product management uses category filters, image/title cards, and a product edit dialog.
- Product customization uses numbered steps, flavor-choice thumbnails (using staff-managed images when available and local defaults otherwise) independent from the product gallery, and a responsive four-slot image/GIF/video gallery. On wider customer product pages, the gallery, compact “About this cake” panel, and same-width Reviews card are stacked in the left column, with product details and customization on the right; the customization panel stretches to align with the Reviews card. These columns stack on narrow screens. Size and Frosting selectors use full-width rows; Customization precedes Quantity, and both stack at narrower widths to keep selected options legible. Related products appear below. Staff/Admin product editing exposes authenticated uploads for JPG, PNG, GIF, and MP4, up to 10 MB each.
- Public review pages show only published backend reviews; hard-coded preview reviews have been removed. Product-page reviews display all published entries in a keyboard-focusable scrolling list when content exceeds its height limit. Customers submit reviews from Account > Purchases after a completed order, and both KV and relational routes validate purchase eligibility server-side.
- Staff/Admin payment-confirmation support in the KV backend.
- Source implements Pateros-only COD delivery gating in checkout and KV/relational order routes; the backend checks both `deliveryCity` and the final city segment of the composed address, plus business availability settings. Checkout payment choices use compact responsive cards.
- Source implements per-method Admin QR Ph uploads/removal for GCash, Metrobank, and MariBank, with signature/size validation, public-read Storage paths, and customer checkout rendering. The connected bucket is configured and the Netlify uploader is present; authenticated end-to-end upload/render tests remain pending.
- KV guest checkout now uses an additive migration for durable access/idempotency and rate-limit state, atomically writes guest orders alongside the existing KV store, keeps raw access tokens out of database state, and exposes token-authorized tracking. Synthetic Pateros COD submit, tracking, idempotent retry, wrong/missing token rejection, non-Pateros COD rejection, and cleanup were verified in Session 44. Online-payment proof and rate-limit threshold remain unverified end to end.
- Staff sign-in and sign-out audit records, plus staff-account status snapshots for enabled, disabled, and deleted states.
- Business analytics calculations and range filtering in the admin dashboard.
- Sales, product, category, status, and payment visualizations.
- CSV export and print/report UI in the admin implementation.
- Relational PostgreSQL schema and guarded relational routes.
- Private payment-proofs storage and signed proof retrieval.
- Private order reference-image upload, cart/order persistence, and Staff/Admin signed retrieval are implemented in source; the private bucket migration and Edge Function version 35 are live in the connected production project, but customer-authenticated end-to-end behavior remains unverified.
- Responsive store and admin sections, subject to browser verification.
- Customer chatbot visibility is restricted to authenticated CUSTOMER accounts; server endpoints verify the role in both KV and relational modes.
- Customer Gemini calls are opt-in, bounded, and limited to public customer text and catalog fields; no private account/order APIs are queried by the AI route.
- Product-media upload routes and the public bucket are deployed to production; the relational metadata migration is not applied because production has no relational products table. Staff uploads and customer image/video rendering still need live verification.
- Order reference-image deletion protection, KV/relational persistence, and Staff/Admin signed-image routes are deployed to production. The unauthenticated upload endpoint returned the expected 401 after deployment; authenticated upload, saved-order retrieval, and Staff/Admin viewing remain unverified.
- Current source adds a Staff/Admin order workflow with customer-visible status activity, in-app guest/signed-in messaging, HTTPS courier tracking links, verified balance receipts, and Admin-controlled refund approval. This is source evidence only; deployment and live behavior are not yet verified.

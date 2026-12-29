# EATS Ria AI Project Context

## Project

EATS Ria is a web-based cake ordering and management system for customers, staff, and administrators. The repository combines a React storefront and order-management UI with a Supabase authentication/database/backend deployment.

## Verified Architecture

- Frontend: React 19, TypeScript, Vite 8, Tailwind/Vite integration, and custom CSS.
- Backend: one Supabase Edge Function named `make-server-ace761ff`, implemented with Deno/Hono.
- Authentication: Supabase Auth with PKCE browser sessions.
- Primary deployed storage: Supabase KV table `kv_store_ace761ff` for profiles, addresses, carts, catalog, orders, reviews, staff accounts, and audit records.
- Optional relational backend: PostgreSQL relational routes behind `EATS_RIA_DATA_BACKEND=relational` in an explicitly matched non-production project. The schema, migrations, and test scripts are present.
- Database: Supabase/PostgreSQL migrations and first-time setup SQL.
- AI: Admin analytics and the authenticated-customer shopping assistant call Google's Gemini `generateContent` API through the shared Edge Function in KV and relational modes. `gemini_client.ts` owns the shared API request and response parsing; Admin analytics allowlists aggregate metrics. The customer assistant is rendered only for signed-in CUSTOMER accounts and independently enforces that role on the server. It answers known FAQs locally; other public menu/FAQ questions are sent only after the customer enables Gemini replies using the AI toggle beside the message box. A question-mark control beside the toggle opens the Gemini Free data-use disclosure, which also opens automatically when Gemini is enabled. The request contains only that question and allowlisted public product name/category/price/availability fields; no account, order, payment, or profile data or chat history is sent. The server rejects recognizable direct identifiers and private order/account intent before calling Google. Gemini replies are instructed to be concise and answer the specific question without restating it. Configure `GEMINI_API_KEY` and optional `GEMINI_MODEL` as Edge Function secrets; the default model is `gemini-3.1-flash-lite`. Gemini Free may use prompts and responses to improve products and may involve human review. The project owner confirmed Gemini API use was checked and permitted for this app; this confirmation has not been independently verified.
- Deployment target: Vite static frontend plus Supabase Edge Functions.

The configured public project reference is `pvdkydzahahzqtdlpvoc`. Only the public anon key belongs in frontend source. Service-role keys and other secrets must remain in the Supabase function runtime.

## Repository Structure

- `src/App.tsx`: application state, authentication/session hydration, shopping, and top-level page switching.
- `src/pages/`: storefront, account, cart, tracking, gallery, reviews, and informational pages.
- `src/components/`: shared UI including authentication, checkout, header/footer, receipt, cart, and public chatbot.
- `src/admin/`: admin/staff dashboard, analytics, sections, modals, and dashboard state/actions.
- `src/lib/backend.ts`: frontend API, Supabase Auth, password, OAuth, and profile helpers.
- `src/lib/supabaseClient.ts`: Supabase client and Edge Function URL construction.
- `src/config/supabaseProject.ts`: public project reference and public anon key.
- `src/data/catalog.ts`: local starter catalog and defaults.
- `src/styles/`: application CSS.
- `supabase/functions/make-server-ace761ff/`: Hono Edge Function, KV operations, and relational route registration.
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
- `review:<productId>:<userId>`
- `staff-<uuid>` or staff profile records
- `audit:<timestamp>:<userId>:<uuid>`
- `catalog`
- `categories`
- `business-settings`

The relational migration defines `profiles`, `addresses`, `categories`, `products`, `product_options`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `payment_proofs`, `reviews`, `business_settings`, `business_couriers`, and supporting indexes/triggers/RLS configuration.

## Authentication and Roles

- CUSTOMER: shopping, account, address, cart, order, review, and customer profile operations.
- STAFF: operations access for order/admin working surfaces and staff audit login/logout events. Staff role is synced between the profile and Supabase app metadata.
- ADMIN: administrative management of customers, staff, store, orders, payments, reviews, settings, and audit records.
- GUEST: browsing and cart behavior may be available locally, but production order submission and account access rules must be followed by the backend.

Administrative session hydration is backend-verified; a frontend role claim alone is not sufficient.

## Business Rules

- Philippine contact numbers must contain exactly 11 digits.
- Customer signup requires valid email, a strong password, and terms acceptance.
- Password reset and account update use Supabase Auth.
- Regular orders require at least seven days; rush orders require at least three days and add the project-defined rush fee.
- GCash and bank orders require a 10% downpayment and verification. COD/COP is not an advance-downpayment flow but still requires applicable approval.
- Orders preserve historical item names/prices; later catalog changes must not silently rewrite order history.
- Customer cancellation is status-dependent.
- Completed-purchase verification is required for named customer reviews.
- Payment proof files are private and limited to supported image types and size limits.
- Admin/order mutation operations require server-side authorization.

## Existing UI and Design

The frontend is a custom EATS Ria branded storefront and dashboard rather than a generic component shell. Shared visual conventions live in `src/styles/index.css` and cart/ingredient/flavor CSS modules. The public site includes responsive storefront layouts, while the admin dashboard uses dedicated analytics and management sections.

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
- Guest checkout behavior must be verified against the active backend mode.
- Deployment status and live Edge Function/Gemini health are not proven by repository files and require separate live verification.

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
- Staff/Admin payment-confirmation support in the KV backend.
- Staff sign-in and sign-out audit records, plus staff-account status snapshots for enabled, disabled, and deleted states.
- Business analytics calculations and range filtering in the admin dashboard.
- Sales, product, category, status, and payment visualizations.
- CSV export and print/report UI in the admin implementation.
- Relational PostgreSQL schema and guarded relational routes.
- Private payment-proofs storage and signed proof retrieval.
- Responsive store and admin sections, subject to browser verification.
- Customer chatbot visibility is restricted to authenticated CUSTOMER accounts; server endpoints verify the role in both KV and relational modes.
- Customer Gemini calls are opt-in, bounded, and limited to public customer text and catalog fields; no private account/order APIs are queried by the AI route.

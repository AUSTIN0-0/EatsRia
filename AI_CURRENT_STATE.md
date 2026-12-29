# EATS Ria Current State

Last verified: 2026-12-29

## Current Development Phase

NEEDS VERIFICATION — repository documentation and baseline established; live backend and browser validation remain outstanding.

## Latest Completed Features

- COMPLETED: React/TypeScript/Vite application structure and current admin/customer UI source.
- COMPLETED: Supabase Auth integration with customer/admin/staff role handling.
- COMPLETED: Signup, login, Google OAuth, password recovery/reset, and server-side profile loading.
- COMPLETED: KV-backed profile, address, cart, order, review, staff, and audit backend routes.
- COMPLETED: Admin customer management and staff account/status/profile/deletion routes.
- COMPLETED: Admin analytics calculations and visualizations with date-range filters.
- COMPLETED: Admin Gemini analytics endpoint is registered in the shared Edge Function and protected by Admin authorization in both KV and relational modes.
- COMPLETED: Relational schema, migrations, relational route implementation, and isolated testing scripts.
- COMPLETED: Local and production build setup.
- COMPLETED: Persistent AI project memory documents.
- COMPLETED: Staff navigation restricted to product/category and order/payment modules.
- COMPLETED: Staff catalog and category save workflows.
- COMPLETED: KV Staff/Admin payment-confirmation backend route.
- COMPLETED: Separate Staff profile identity and Staff Account Settings UI.
- COMPLETED: Staff profile/password update workflow implementation.
- COMPLETED: Product catalog category filters, compact image/title cards, and a product edit dialog.
- COMPLETED: Wrapping product category filters with product counts and a live result count.
- COMPLETED: Product card titles wrap instead of truncating with ellipses.
- COMPLETED: Staff logout waits for the audit request before ending the Supabase session.
- COMPLETED: Staff audit entries display Active, Disabled, or Deleted target-account badges.
- COMPLETED: Logout clears all Staff login-audit deduplication keys while preserving awaited audit/error handling.
- COMPLETED: Staff Account audit filter includes `STAFF_PROFILE_UPDATED` in addition to `STAFF_ACCOUNT*` events.
- COMPLETED: Customer home product highlights now use the shared catalog, and saved product deletions are respected instead of being merged back from starter products.
- COMPLETED: Admin Staff account cards override the more-specific generic text rules and use larger names, contact details, status labels, and action buttons.
- COMPLETED: Admin Staff enable/disable gives immediate pending feedback and reports Supabase Auth failures instead of claiming a status change succeeded.
- COMPLETED: Admin Business AI uses the Gemini `generateContent` API, defaults to free-tier model `gemini-3.1-flash-lite`, and sends only allowlisted aggregate analytics with recognizable email, phone, and order-reference text redacted.
- SOURCE UPDATED: Customer chatbot is CUSTOMER-account-only, retains local FAQ answers, and offers opt-in Gemini replies for unhandled public menu/FAQ questions. Backend checks CUSTOMER role in KV and relational routes, bounds request size and input/catalog fields, blocks recognizable personal/order-specific content, and applies a best-effort per-account in-memory limit. Only the question and public catalog name/category/price/availability are sent to Gemini; no account/order data or conversation history is sent.
- SOURCE UPDATED: Admin and customer chat now share `gemini_client.ts` for API key/model handling, HTTP error mapping, and response parsing.
- SOURCE UPDATED: Removed the customer bot's broad cake/menu fallback that repeated the birthday FAQ for unrelated questions; unmatched public questions now reach Gemini after opt-in. The Gemini prompt requests a direct answer of at most two concise sentences without repeating the question.
- SOURCE UPDATED: Moved the Gemini enable/disable control into the message composer beside the input; replaced the always-visible privacy disclosure with a question-mark control that opens a disclosure popover and automatically appears when Gemini is enabled.
- VERIFIED: The question-mark disclosure refinement passes `npm run typecheck`, `npm run build`, and `git diff --check`; existing large-chunk warning remains.
- CURRENT PRODUCTION: `make-server-ace761ff` is active at version 34; production `GEMINI_API_KEY` remains configured, and the Admin Gemini request was previously confirmed by the user.
- VERIFIED: The user received a successful Gemini Business AI response from production. The answer reported zero aggregates for the selected period; dashboard totals and date-range correctness still need comparison.

## Currently Being Developed

Customer Gemini implementation and the redundancy refinement are in the worktree; frontend typecheck/build pass. Edge Function v34 is deployed; production static frontend release and authenticated live customer verification remain outstanding.

## Incomplete or Unverified Features

- NEEDS VERIFICATION: authenticated production `/health`, `/auth/me`, and protected route behavior. An unauthenticated `/health` probe received HTTP 401 because the deployed function has JWT verification enabled.
- NEEDS VERIFICATION: live staff audit and staff login/logout deduplication behavior.
- NEEDS VERIFICATION: live database migration state.
- NEEDS VERIFICATION: compare the zero aggregates reported by Gemini with the Analytics dashboard's selected date range and visible totals. Further free-tier quota remains subject to Google's limits. Gemini Free data-use terms apply to the real aggregate metrics the owner approved sending.
- VERIFIED: customer-chat Edge Function deployed to production in version 34. A no-customer-session request returned 401, and a request exceeding the 16 KiB limit returned 413.
- NEEDS FRONTEND RELEASE: the static frontend has not been published; the local Vite server returns HTTP 200 and serves the source fallback refinement.
- NEEDS FRONTEND RELEASE/TEST: customer-only widget visibility and the question-mark Gemini disclosure are in local frontend source; a static-site production deployment was not attempted. The local Vite server returns HTTP 200.
- NEEDS LIVE CUSTOMER TEST: verify a signed-in CUSTOMER can get a public answer after opt-in, private/order-specific content is blocked from Gemini, and the per-account limit returns 429. Guest/staff/admin rejection is enforced in source; only unauthenticated rejection was probed live.
- NEEDS VERIFICATION: production guest checkout and tracking behavior.
- NEEDS VERIFICATION: relational mode deployment and test-suite execution.
- NEEDS VERIFICATION: desktop, tablet, and mobile browser behavior.
- NEEDS VERIFICATION: CSV export and printable report behavior in a browser.
- NEEDS VERIFICATION: live Staff login and dashboard permissions.
- NEEDS VERIFICATION: Staff enable/disable behavior against a staging Supabase project.
- NEEDS VERIFICATION: deployed KV confirmation route.
- NEEDS VERIFICATION: product/category persistence for Staff.
- NEEDS VERIFICATION: live payment verification by Staff.
- NEEDS VERIFICATION: Staff browser use of category filtering, product editing, and save/remove actions.

## Known Bugs

- FIXED: The customer home page previously displayed hard-coded starter products in its hero, gallery, and featured section after those products were removed from the shared catalog.
- Customer chatbot and Admin analytics AI remain separate in purpose and authorization: customer chat uses public menu/FAQ context only; Admin AI uses aggregate analytics only.

## Build and Test Status

- `npm ci`: COMPLETED.
- `npm run typecheck`: COMPLETED/PASSES.
- `npm run build`: COMPLETED/PASSES.
- Latest customer-chat source: `npm run typecheck` and `npm run build` passed; existing >500 kB chunk warning remains.
- Edge Function Deno validation: not run locally; Deno CLI is unavailable.
- Vite bundle warning: NEEDS IMPROVEMENT (bundle exceeds 500 kB threshold).
- Automated application test suite: PENDING; repository scripts are mainly isolated relational backend tests.

## Backend and Deployment Status

- Frontend build: VERIFIED.
- KV Edge Function source: VERIFIED.
- Relational Edge Function source: VERIFIED behind guarded runtime configuration.
- Live Supabase deployment: VERIFIED — `make-server-ace761ff` active at version 34 in production as of 2026-12-29.
- Customer-chat Edge Function deployed at version 34; authenticated CUSTOMER generation remains unverified. Frontend hosting deployment was not attempted.
- Live database migrations: NEEDS VERIFICATION.
- Live payment-proofs Storage bucket: NEEDS VERIFICATION.
- Gemini service: LIVE REQUEST VERIFIED; production Gemini returned a response. Remaining concern is whether the aggregate data for the selected range is correctly showing zero.

## Database Migration Status

The repository contains first-time KV setup, payment-proof bucket setup, relational schema migrations, anonymous review migration, guest checkout migration, downpayment migration, tax/fee migration, address replacement, atomic checkout, and staff-role migration. Applied state in the live Supabase project is unverified.

## Recent Changes

- Added AI project memory documentation.
- No application source or database migrations changed during Session 1.
- Session 2 fixed Staff dashboard navigation, persistence, unauthorized customer route calls, and KV payment confirmation.
- Session 3 changed product management to a filterable card list with product details edited in a popup.
- Session 4 optimized product category filters to wrap responsively and show counts.
- Session 5 changed product-card title styling to wrap long names.
- Session 6 fixed sign-out audit ordering and added status badges for staff account audit entries.
- Session 7 integrated the reported logout conflict and clears all matching login-audit session keys.
- Session 8 integrated the Staff Account filter behavior to include profile-update audit records.
- Session 9 fixed customer-facing product remnants after product deletion by using the shared catalog on Home and treating saved catalog data as authoritative.
- Session 10 increased text and button sizing in Admin Staff account cards.
- Session 11 fixed CSS specificity so the larger staff detail font sizes override generic card text rules.
- Session 12 added immediate feedback for Staff status changes and explicit Supabase Auth failure handling.
- Sessions 13-16 implemented and deployed the Ollama-based Admin AI. Its Ollama Cloud request returned HTTP 402.
- Session 17 replaced the Ollama helper with Gemini, added aggregate-only allowlisting and direct-identifier redaction, updated the dashboard disclosure, and deployed to production version 32. A user-confirmed live response reported zero aggregates; dashboard consistency remains unverified.
- Session 18 added account-only customer chatbot Gemini support with opt-in disclosure, public catalog allowlisting, private/order-intent blocking, body and rate limits, KV/relational CUSTOMER authorization, and a shared Gemini API client. Frontend typecheck/build pass; Edge Function v33 is deployed, while frontend release and authenticated live customer testing remain pending.
- Session 19 removed the broad generic cake/menu fallback that repeated the birthday FAQ and updated Gemini to answer directly in at most two concise sentences. Edge Function v34 is deployed; anonymous route probe still returns 401. Frontend release and authenticated customer testing remain pending.
- Session 21 replaced the always-visible Gemini privacy text with a question-mark disclosure control beside the AI toggle; the disclosure opens automatically when Gemini is enabled. Typecheck/build/diff checks passed; frontend release remains pending.

## Discrepancies Between Historical Audit and Verified Code

- Customer chatbot keeps local rules for known FAQs and optionally uses Gemini for public menu/FAQ questions after customer opt-in; it is restricted to authenticated CUSTOMER accounts and separate from Admin analytics.
- Admin analytics sends allowlisted aggregate data to Gemini in source and production; live provider response remains unverified.
- Staff management and audit routes are present in the KV backend. Relational staff support should not be assumed complete.
- CSV and printable reporting UI source exists, but browser verification was not performed.
- The historical “typecheck/build/health/browser loaded” results are baseline evidence only, not a live current-state check.
- Guest order routes/migrations are present, and the public chatbot explicitly says secure guest checkout still needs isolated verification.

## Tasks Addressed Next

1. Confirm live Edge Function deployment and `/health`.
2. Confirm live migrations and active data backend.
3. Verify authentication and role redirects.
4. Run isolated relational tests in a separate testing project.
5. Run browser smoke tests for storefront, admin, staff, and mobile layouts.

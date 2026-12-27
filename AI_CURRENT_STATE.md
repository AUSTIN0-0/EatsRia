# EATS Ria Current State

Last verified: 2026-12-27

## Current Development Phase

NEEDS VERIFICATION — repository documentation and baseline established; live backend and browser validation remain outstanding.

## Latest Completed Features

- COMPLETED: React/TypeScript/Vite application structure and current admin/customer UI source.
- COMPLETED: Supabase Auth integration with customer/admin/staff role handling.
- COMPLETED: Signup, login, Google OAuth, password recovery/reset, and server-side profile loading.
- COMPLETED: KV-backed profile, address, cart, order, review, staff, and audit backend routes.
- COMPLETED: Admin customer management and staff account/status/profile/deletion routes.
- COMPLETED: Admin analytics calculations and visualizations with date-range filters.
- COMPLETED: Admin Ollama analytics endpoint implementation.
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

## Currently Being Developed

IN PROGRESS: none confirmed by source control. The repository is currently on branch `agents/attachment-text-processing`.

## Incomplete or Unverified Features

- NEEDS VERIFICATION: live Supabase Edge Function deployment.
- NEEDS VERIFICATION: live `/health`, `/auth/me`, and protected route behavior.
- NEEDS VERIFICATION: live staff audit and staff login/logout deduplication behavior.
- NEEDS VERIFICATION: live database migration state.
- NEEDS VERIFICATION: Ollama endpoint configuration and live model response.
- NEEDS VERIFICATION: production guest checkout and tracking behavior.
- NEEDS VERIFICATION: relational mode deployment and test-suite execution.
- NEEDS VERIFICATION: desktop, tablet, and mobile browser behavior.
- NEEDS VERIFICATION: CSV export and printable report behavior in a browser.
- NEEDS VERIFICATION: live Staff login and dashboard permissions.
- NEEDS VERIFICATION: deployed KV confirmation route.
- NEEDS VERIFICATION: product/category persistence for Staff.
- NEEDS VERIFICATION: live payment verification by Staff.
- NEEDS VERIFICATION: Staff browser use of category filtering, product editing, and save/remove actions.

## Known Bugs

- No reproducible application bug was confirmed during this documentation session.
- The public chatbot and admin AI assistant must not be conflated: public chat is rule-based, while database-derived analytics AI is admin-only.

## Build and Test Status

- `npm ci`: COMPLETED.
- `npm run typecheck`: COMPLETED/PASSES.
- `npm run build`: COMPLETED/PASSES.
- Vite bundle warning: NEEDS IMPROVEMENT (bundle exceeds 500 kB threshold).
- Automated application test suite: PENDING; repository scripts are mainly isolated relational backend tests.

## Backend and Deployment Status

- Frontend build: VERIFIED.
- KV Edge Function source: VERIFIED.
- Relational Edge Function source: VERIFIED behind guarded runtime configuration.
- Live Supabase deployment: NEEDS VERIFICATION.
- Live database migrations: NEEDS VERIFICATION.
- Live payment-proofs Storage bucket: NEEDS VERIFICATION.
- Ollama service: NEEDS VERIFICATION.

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

## Discrepancies Between Historical Audit and Verified Code

- The public floating chatbot is implemented locally with rule-based matching and current catalog data; it is not an Ollama-backed database analytics assistant.
- Admin analytics does include database-derived JSON sent to an Ollama-compatible endpoint, but Ollama configuration and live health remain unverified.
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

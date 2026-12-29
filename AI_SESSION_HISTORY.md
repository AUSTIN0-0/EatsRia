# EATS Ria AI Session History

## Session 1 — 2026-12-27

### Main Development Objective

Establish a persistent AI project-memory system and verify the repository against the supplied first-session audit baseline.

### Files Created

- `AI_PROJECT_CONTEXT.md`
- `AI_SESSION_HISTORY.md`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `.github/copilot-instructions.md`

### Files Modified

- No application source files were modified.

### Files Deleted

- None.

### Features Implemented

- None; this session was repository analysis and documentation setup.

### Bugs Discovered

- No application bug was reproduced. Repository dependencies were initially uninstalled, so `npm run typecheck` and `npm run build` could not start until `npm ci` restored them.

### Bugs Fixed

- None.

### Database Changes

- None.

### Backend and API Changes

- None.

### Security Improvements

- None in source code. The audit/security review already records prior fixes for signup verification, OAuth, and password/reset flows.

### UI and Responsive Design Changes

- None.

### Build and Testing Results

- `npm ci`: passed; 53 packages added, lockfile dependencies restored, 0 vulnerabilities reported.
- `npm run typecheck`: passed after dependency installation.
- `npm run build`: passed after dependency installation.
- Vite reported only a large-bundle warning for `dist/index.html` and the generated JavaScript bundle.
- No browser automation or live Supabase deployment check was performed.

### Deployment Status

- Frontend build: verified locally.
- Supabase Edge Function: source present; live deployment status NEEDS VERIFICATION.
- Ollama integration: source present; live availability NEEDS VERIFICATION.
- Relational backend: implementation/migrations present; isolated testing status NEEDS VERIFICATION.

### Issues Encountered

- Initial local verification had no `node_modules`; dependencies were restored with `npm ci`.
- The public and admin AI assistants are separate implementations. The public chatbot is rule-based, while only the admin analytics assistant connects to Ollama.
- The live Supabase project, database migration state, function deployment, and Ollama health could not be verified from repository files alone.

### Unfinished Tasks

- Live Edge Function health check.
- Browser validation of desktop/mobile and role redirects.
- Relational-mode isolated testing.
- Confirmation of live database migration and staff deployment state.

### Important Decisions Made

- Historical audit claims are retained but explicitly marked verified, historical, or unverified.
- Project memory files distinguish source evidence from live deployment evidence.
- No credentials or secrets were added to documentation.

### Recommended Next Steps

1. Start with `AI_NEXT_SESSION.md`.
2. Verify live `/health` and `/auth/me`.
3. Confirm deployed migrations and active Edge Function mode.
4. Use isolated testing for relational mode.
5. Complete browser and role-based smoke tests.

## Session 2 — 2026-12-27

### Main Development Objective

Fix and complete the Staff Dashboard around product/category management and order/payment management.

### Files Created

- None.

### Files Modified

- `src/admin/useAdminDashboard.tsx`
- `src/admin/sections/ProductsSection.tsx`
- `src/admin/sections/CategoriesSection.tsx`
- `src/admin/sections/OrdersSection.tsx`
- `src/admin/sections/PaymentsSection.tsx`
- `supabase/functions/make-server-ace761ff/index.tsx`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Files Deleted

- None.

### Features Implemented

- Restricted Staff navigation to Product & Category Management and Order & Payment Management.
- Added a persisted catalog save workflow to the Products section.
- Added category availability save workflow.
- Updated payment management to present verification and payment-history information.
- Removed the Staff dashboard's unauthorized customer-management request.
- Restored admin route handling for product and operation routes instead of forcing dashboard routes.
- Added a KV Edge Function payment-confirmation route for staff/admin operations.

### Bugs Discovered

- Staff users could trigger `/admin/customers`, an admin-only route, while loading the dashboard.
- Product edits and category availability changes were local state only and did not have explicit save workflows.
- The KV backend lacked the payment-confirmation endpoint called by the order editor.
- Staff routes could be redirected by the previous admin/role route guard.

### Bugs Fixed

- Staff no longer calls the admin-only customer endpoint.
- Staff navigation is limited to the requested operational modules.
- Product and category changes now call `/admin/store`.
- KV payment confirmation now supports verified downpayment and COD/COP approval through staff/admin operations authorization.

### Database Changes

- None.

### Backend and API Changes

- Added `POST /make-server-ace761ff/admin/orders/:userId/:orderId/confirm` in the KV backend.
- The route requires ADMIN or STAFF operations authorization and validates proof, amount, pending status, and COD/COP rules.

### Security Improvements

- Prevented Staff dashboard initialization from using an unauthorized admin customer route.
- Payment confirmation remains server-validated and does not allow downpayment approval without proof in the KV backend.

### UI and Responsive Design Changes

- Staff sidebar now uses two explicit management groups.
- Products includes Save changes and Add product actions.
- Categories includes explicit Save category availability.
- Order approval copy now describes payment verification generically instead of admin-only approval.
- Payment section label now identifies verification and payment history.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed.
- Vite reported only the existing large-bundle warning.
- Browser live Staff login was not completed in this session because no Staff credentials were provided.

### Deployment Status

- Frontend source and build: verified locally.
- Supabase Edge Function deployment: NEEDS VERIFICATION.
- Live Staff role/session behavior: NEEDS VERIFICATION.
- KV payment-confirmation route: implemented, live deployment unverified.

### Issues Encountered

- Hot reload changed React effect dependencies once during browser validation.
- Reloading the browser returned to the public storefront because the previous session was not restored.

### Unfinished Tasks

- Live browser smoke test with a real Staff account.
- Verification that deployed Edge Function includes the KV confirmation route.
- Verification of product/category persistence through Supabase.
- Verification of payment proof and downpayment approval in live Staff sessions.

### Important Decisions Made

- Staff is restricted to Products, Categories, Orders, and Payments.
- Reviews, analytics, customer administration, staff administration, and system settings remain outside the Staff navigation.
- Staff payment verification uses the same server operations authorization as Staff order management.

### Recommended Next Steps

1. Deploy or refresh the Edge Function in the target Supabase project.
2. Sign in with a real Staff account and open `#/admin/products`.
3. Verify no 403 is shown from `/admin/customers`.
4. Edit and save a product and category.
5. Verify order and payment-confirmation behavior with a test order and private proof.

### Session 2 Additional Updates — 2026-12-27

- Added separate Staff profile identity handling so the dashboard no longer displays the configured Admin photo for Staff.
- Added the Staff Account Settings module with name, 11-digit contact, profile photo, and password controls.
- Staff profile updates now use `/account/profile`.
- Staff profile updates synchronize Supabase Auth user metadata in both KV and relational backend implementations.
- Added an Account Settings sidebar entry for Staff.
- `npm run typecheck` and `npm run build` pass after these updates.

## Session 3 — 2026-12-27

### Main Development Objective

Optimize the Staff product management view as requested.

### Files Modified

- `src/admin/sections/ProductsSection.tsx`
- `src/admin/useAdminDashboard.tsx`
- `src/styles/index.css`
- `AI_PROJECT_CONTEXT.md`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Added All and per-category product filter tabs.
- Replaced the long inline product rows with responsive cards showing product image and title.
- Clicking a card opens an edit dialog with category, description, price, stock, flavors, image, and availability controls.
- Product updates and removal use the existing persisted catalog save workflow.
- Moved shared flavor/frosting availability and flavor image controls into a collapsible section.

### Bugs Fixed

- Product editing no longer displays every product as a long edit form in the list.
- Catalog changes remain persisted through the existing `/admin/store` endpoint.

### Database and Backend Changes

- None.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- Browser verification with an authenticated Staff session: NEEDS VERIFICATION.

### Deployment Status

- Frontend implementation verified locally.
- Supabase persistence and live Staff UI behavior remain unverified.

### Unfinished Tasks

- Verify filters and edit dialog with a real Staff account in the browser.
- Verify persisted product edits against the intended Supabase environment.

### Recommended Next Steps

1. Sign in with an approved Staff account.
2. Verify All/category filtering and responsive cards.
3. Edit a product and confirm saved values persist after reload.
4. Verify remove action only against a safe/test catalog.

## Session 4 — 2026-12-27

### Main Development Objective

Improve the product category selector on the Staff Products screen.

### Files Modified

- `src/admin/sections/ProductsSection.tsx`
- `src/styles/index.css`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Category filters wrap onto additional lines instead of requiring a horizontal scroll strip.
- Each filter displays its product count.
- Selected state uses `aria-pressed` on filter buttons.
- Added a live result-count message for the current filter.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- Browser verified category wrapping, counts, active filter state, and product list at a narrow viewport.

### Deployment Status

- Local source only; live deployment not performed.

### Unfinished Tasks

- Desktop browser visual verification remains outstanding.

### Recommended Next Steps

1. Verify the wrapped filters at desktop width.

## Session 5 — 2026-12-27

### Main Development Objective

Prevent product-card titles from being truncated with an ellipsis.

### Files Modified

- `src/styles/index.css`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Product card titles now wrap onto multiple lines instead of truncating.
- Text wrapping handles long unbroken title segments without overflowing the card.

### Build and Testing Results

- `npm run build`: passed; existing large-bundle warning remains.
- Browser checked product cards at a narrow viewport; existing titles render without ellipsis.

### Deployment Status

- Local source only; live deployment not performed.

### Unfinished Tasks

- Test an unusually long title in a safe test catalog to visually confirm multi-line wrapping.

## Session 6 — 2026-12-27

### Main Development Objective

Fix missing Staff sign-out audit records and make staff account status visible in the Admin audit trail.

### Files Modified

- `src/App.tsx`
- `src/admin/useAdminDashboard.tsx`
- `src/admin/sections/SettingsSection.tsx`
- `src/styles/index.css`
- `supabase/functions/make-server-ace761ff/index.tsx`
- `AI_PROJECT_CONTEXT.md`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Staff logout now awaits the authenticated audit API request before calling Supabase sign-out.
- Logout audit/sign-out errors are shown in the app notice rather than silently discarded.
- The Admin audit filter labeled “Login and logout” now includes both event types.
- Audit rows show sign-in and sign-out wording.
- Audit target records retain target user ID, name, email, and account status.
- Staff account audit rows show Active, Disabled, or Deleted status badges.
- Existing records infer status from their event or the current staff list when possible.

### Bugs Fixed

- The sign-out request previously raced Supabase sign-out and swallowed errors, allowing the token to disappear before audit completed.
- The audit UI filtered `LOGIN` only despite its option saying “Login and logout.”
- Deleted staff records previously had no visible account-state badge in audit history.

### Database Changes

- None. Status snapshots are stored in the existing KV audit records.

### Backend and API Changes

- Staff auth audit records now include target identity and status metadata.
- Staff profile update, enable/disable, and deletion audit records now include `targetStatus`.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- Browser inspection confirmed current Active status displays in the Admin audit trail.
- A new real Staff logout/deletion event was not generated during validation.

### Deployment Status

- Source and frontend build verified locally.
- Edge Function deployment and live Staff sign-out remain unverified.

### Unfinished Tasks

- Confirm a real Staff logout appears in the live audit trail after Edge Function deployment.
- Verify status badges for disable and delete events with an approved test Staff account.

## Session 7 — 2026-12-27

### Main Development Objective

Resolve the reported `logoutSession` merge conflict by combining the competing behavior safely.

### Files Modified

- `src/App.tsx`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Kept logout audit submission awaited before Supabase sign-out.
- Kept user-visible error reporting when audit or sign-out fails.
- Changed login deduplication cleanup to remove every `eats-ria-audit-login:` session key, not only the current key.

### Bugs Fixed

- Prevents older or alternate Staff login deduplication keys from suppressing a later login audit after logout.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- `git diff --check`: passed.
- No automated UI test suite is configured.

### Unfinished Tasks

- None beyond the existing live Staff logout verification recorded in Session 6.

## Session 8 — 2026-12-27

### Main Development Objective

Resolve the Staff account audit filter conflict in `SettingsSection.tsx`.

### Files Modified

- `src/admin/sections/SettingsSection.tsx`
- `AI_CURRENT_STATE.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- The Staff Account audit filter includes events with the `STAFF_ACCOUNT` prefix and the distinct `STAFF_PROFILE_UPDATED` event.

### Bugs Fixed

- Staff profile updates no longer disappear when the audit trail is filtered to Staff Account events.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- `git diff --check`: passed.

### Unfinished Tasks

- None.

## Session 9 — 2026-12-27

### Main Development Objective

Fix removed products continuing to appear on the customer-facing storefront.

### Files Modified

- `src/App.tsx`
- `src/pages/Home.tsx`
- `AI_PROJECT_CONTEXT.md`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Customer Home hero, featured products, and product gallery now consume the same catalog as the customer menu.
- The customizable-page sample cart action now selects an available product from the current catalog instead of the static starter list.
- A saved local catalog is used as-is, so deleted starter products are not merged back during application startup.

### Bugs Fixed

- The Home page was importing the static starter catalog, so removed products remained visible in its featured products and gallery.
- Startup merged default products back into saved catalog state, which could restore a removed starter product while the backend catalog was unavailable.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- `git diff --check`: passed.

### Deployment Status

- Local source fix only. Live Staff deletion and deployed storefront behavior remain unverified.

### Unfinished Tasks

- Verify product removal from Staff/Admin through the live customer storefront after deployment.

## Session 10 — 2026-12-27

### Main Development Objective

Improve the readability of Staff account cards in Admin Settings.

### Files Modified

- `src/admin/sections/SettingsSection.tsx`
- `src/styles/index.css`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Increased staff names to 16px, contact details to 12px, and status text to 11px.
- Increased staff action button text and target height for easier reading and interaction.
- Removed the Delete button’s inline 8px sizing so the shared card styles control it consistently.

### Bugs Fixed

- Staff account names, contact details, status, and actions were rendered at very small font sizes.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- `git diff --check`: passed.
- Deno CLI is unavailable, so the Edge Function could not be statically checked with `deno check`.

### Unfinished Tasks

- None.

## Session 11 — 2026-12-27

### Main Development Objective

Correct the Admin Staff card typography after the first font-size update was overridden by more-specific generic CSS selectors.

### Files Modified

- `src/styles/index.css`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Increased staff email/contact text to 13px, status text to 12px, and action text to 12px.
- Increased selector specificity so staff detail rules override the generic `.admin-staff-list article` font-size rules.

### Bugs Fixed

- The generic card rules had higher CSS specificity than the first staff-detail selectors, so names, contact details, and status remained tiny despite their declared font sizes.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- `git diff --check`: passed.

### Unfinished Tasks

- None.

## Session 12 — 2026-12-27

### Main Development Objective

Make the Admin Staff disable/enable action respond immediately and handle account-ban failures explicitly.

### Files Modified

- `src/admin/sections/SettingsSection.tsx`
- `supabase/functions/make-server-ace761ff/index.tsx`
- `AI_PROJECT_CONTEXT.md`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- The clicked Staff status button immediately displays “Updating...” and prevents duplicate status requests while the server is processing.
- The backend validates the requested status, applies the Supabase Auth ban/unban first, and returns an explicit error if Auth rejects it.

### Bugs Fixed

- The Settings UI previously showed no pending state during slow Auth operations.
- The backend previously ignored Auth ban/unban errors and could report a successful status change despite the Auth operation failing.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- `git diff --check`: passed.
- Deno CLI is not installed, so `deno check` could not run for the Edge Function.

### Unfinished Tasks

- Confirm enable/disable against an approved staging Staff account; live Supabase behavior remains unverified.

## Session 13 — 2026-12-29

### Main Development Objective

Make the Admin Business AI integration available in the default KV backend as well as relational staging.

### Files Modified

- `supabase/functions/make-server-ace761ff/ai_analytics.ts`
- `supabase/functions/make-server-ace761ff/index.tsx`
- `supabase/functions/make-server-ace761ff/relational_routes.tsx`
- `src/admin/sections/SettingsSection.tsx`
- `AI_PROJECT_CONTEXT.md`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Registered the Admin AI endpoint in the KV route and the relational route, preserving each backend's own Admin authorization check.
- Extracted shared Ollama URL/model configuration, request handling, response validation, and error responses into `ai_analytics.ts`.
- Validated `OLLAMA_URL` as HTTP/HTTPS, retained the 30-second timeout, and kept all Ollama configuration server-side.
- Changed the System Settings AI label to “Checked on request,” avoiding a false static “Not configured” status.

### Bugs Fixed

- The AI analytics API route was only registered when relational mode was enabled, leaving the default KV backend without the endpoint used by the Admin Dashboard.

### Build and Testing Results

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-bundle warning remains.
- `git diff --check`: passed.
- `deno check` could not run because the Deno CLI is unavailable.

### Deployment Status

- Local source change only. No Supabase deployment, Edge Function secret change, or live Ollama request was performed.

### Unfinished Tasks

- Set `OLLAMA_URL` and optional `OLLAMA_MODEL` in an isolated staging Edge Function and verify an Admin analytics response.
- Ensure staging Supabase can reach the Ollama host; `localhost` on a developer PC is not reachable from a hosted Edge Function.

## Session 14 — 2026-12-29

### Main Development Objective

Allow the Edge Function to authenticate to a protected managed Ollama-compatible endpoint.

### Files Modified

- `supabase/functions/make-server-ace761ff/ai_analytics.ts`
- `supabase/testing/README.md`
- `AI_PROJECT_CONTEXT.md`
- `AI_CURRENT_STATE.md`
- `AI_NEXT_SESSION.md`
- `AI_SESSION_HISTORY.md`

### Features Implemented

- Added optional `OLLAMA_API_KEY` Edge Function secret handling using the `Authorization: Bearer` header.
- Return a clear service-credential error when the Ollama-compatible endpoint responds with 401 or 403.
- Documented `OLLAMA_URL`, `OLLAMA_MODEL`, and optional `OLLAMA_API_KEY` for isolated staging.

### Build and Testing Results

- Pending validation.

### Deployment Status

- Local source change only. No managed provider was selected or configured, and no secret or Edge Function was deployed.

### Unfinished Tasks

- Confirm the selected provider supports the Ollama `/api/generate` route and bearer authentication.
- Add the provider's endpoint and token to staging secrets, deploy, and test with an Admin account.

## Session 15 - 2026-12-29

### Main Objective

Deploy the approved Admin Business AI Edge Function update to the production Supabase project.

### Deployment and Verification

- Confirmed the production project contains the `OLLAMA_URL`, `OLLAMA_MODEL`, and `OLLAMA_API_KEY` secret names.
- Deployed `make-server-ace761ff` to production project `pvdkydzahahzqtdlpvoc`; Supabase reported a successful deployment.
- Confirmed the production function is `ACTIVE` at version 19 with JWT verification enabled.
- An unauthenticated `/health` request returned HTTP 401 at the gateway; this does not verify the authenticated route or Ollama connectivity.
- No authenticated production Admin AI request was made, so provider credentials, reachability, and generated insight remain unverified.
- No database migrations or relational-mode settings were changed.

### Remaining Verification

- Test a Business AI insight from an authenticated production Admin account.
- If the request fails, inspect Supabase function logs and check the Ollama endpoint/model configuration without exposing secret values.
- Verify `/health` and other backend routes with an authenticated request.

## Session 16 - 2026-12-29

### Main Objective

Diagnose the production Admin Business AI failure without exposing provider credentials or analytics payloads.

### Findings and Changes

- Production function logs showed the Admin analytics POST reached the Edge Function and returned HTTP 503; existing code did not log or return the upstream Ollama HTTP status.
- Checked Ollama's current documentation: direct cloud requests use `https://ollama.com`, bearer API-key auth, and model names from `/api/tags`; `deepseek-v4.1-flash` is listed as a direct API model.
- Updated `ai_analytics.ts` to log only Ollama's HTTP status and return targeted guidance for HTTP 400, 404, 402/429, and other non-success statuses. No prompt, response body, or credential is logged.
- Deployed the diagnostic update to production. Supabase reports `make-server-ace761ff` active at version 20.

### Validation

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-chunk warning remains.
- `git diff --check`: passed.
- The production Admin AI request has not yet been retried after the diagnostic update, so the upstream failure cause and successful inference remain unverified.

### Next Step

- Retry Business AI as a production Admin and use the new HTTP-specific error to correct the provider configuration or quota issue.

## Session 17 - 2026-12-29

### Main Objective

Replace the production Admin Business AI provider with Google Gemini Free after Ollama Cloud returned HTTP 402.

### Changes

- Replaced the Ollama `/api/generate` integration with Google's Gemini `generateContent` REST API using the server-side `GEMINI_API_KEY` and `x-goog-api-key` header.
- Set the default model to `gemini-3.1-flash-lite`, which Google's model pricing page currently lists with free-tier input/output.
- Added server-side allowlisting for aggregate dashboard metrics and redaction of recognizable email addresses, phone numbers, and order references from labels and the free-text question.
- Updated the Business AI welcome copy and testing setup instructions to disclose Gemini Free data handling and prohibit customer names, contact details, and order IDs.
- The project owner explicitly accepted sending real aggregate business metrics to Gemini Free under its unpaid-tier data terms.

### Deployment and Verification

- Confirmed the production `GEMINI_API_KEY` secret name without recording its value.
- Deployed `make-server-ace761ff` to production project `pvdkydzahahzqtdlpvoc`; Supabase reports the function active at version 32.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-chunk warning remains.
- `git diff --check`: passed.
- Deno validation was unavailable because Deno is not installed.
- The user tested Business AI after deployment and received a Gemini response reporting zero aggregate sales/activity for the selected period.
- This confirms a successful production request and valid-enough key for that request; the dashboard's visible metrics/date range have not been independently compared.

### Next Step

- Compare the zero values in the Gemini response against the selected Analytics date range and dashboard totals.

## Session 18 - 2026-12-29

### Main Objective

Connect the customer shopping assistant to Gemini while limiting it to signed-in customer accounts and public menu/FAQ support.

### Changes

- Kept the existing local FAQ and catalog-matching behavior; unknown general menu/FAQ questions can use Gemini only after the customer explicitly enables Gemini replies in the widget.
- Rendered the floating chatbot only after authentication is ready and the verified app role is CUSTOMER.
- Added KV and relational Edge Function routes that independently require an active CUSTOMER account; non-customer and unauthenticated requests are denied.
- Limited request size, message length, catalog item count and field sizes; only public product names, categories, prices, availability, and the current question are included in the Gemini prompt.
- Added server-side guards that return a safe local response for recognizable email, phone, payment-card, order-reference, and private order/account intent without calling Gemini.
- Added a best-effort per-account in-memory limit of eight AI requests per minute.
- Added an in-chat Gemini Free data-use disclosure and explicit enable/disable control. Chat history, customer profile, account, order, and payment data are not included in the external request.
- Extracted Gemini request authentication, model validation, HTTP handling, and response parsing into `gemini_client.ts`, reused by Admin analytics and customer chat.
- The project owner confirmed Gemini API eligibility for this app was checked; that confirmation was not independently verified.

### Verification

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-chunk warning remains.
- `git diff --check`: passed.
- Deno CLI is unavailable locally, so the Edge Function has not been locally type-checked.
- Deployed `make-server-ace761ff` to production after explicit user approval; Supabase reports active version 33 with JWT verification enabled.
- A production request without a customer session returned HTTP 401; a request above the 16 KiB limit returned HTTP 413.
- Local Vite server returned HTTP 200. Production static frontend deployment was not attempted.
- Authenticated customer generation, role-specific 403 behavior, private-input blocking, and per-account rate limiting remain unverified live.

## Session 19 - 2026-12-29

### Main Objective

Reduce repetitive answers from the customer chatbot.

### Changes

- Removed the broad cake/pastry/menu/availability fallback that returned the same birthday FAQ for otherwise unmatched questions. Those questions now reach Gemini after opt-in.
- Updated the customer Gemini instruction to answer the specific question directly in at most two concise sentences, avoid restating the question or generic filler, and provide up to three relevant catalog products for recommendations.

### Verification

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-chunk warning remains.
- `git diff --check`: passed.
- Redeployed the Edge Function after explicit user approval; production reports active version 34.
- The anonymous customer-chat probe still returns HTTP 401; local Vite returns HTTP 200.
- The broad frontend fallback change is not yet on the production static site; authenticated customer response behavior remains unverified live.

## Session 20 - 2026-12-29

### Main Objective

Make the customer Gemini opt-in control easier to reach in the chat composer.

### Changes

- Moved the Gemini enable/disable action beside the message input and made its enabled state visible as “AI on” or “AI off.”
- Condensed the always-visible Gemini Free privacy disclosure while retaining the Google data-use and personal/order-data warning.

### Verification

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-chunk warning remains.
- `git diff --check`: passed.
- Production static frontend deployment remains outstanding.

## Session 21 - 2026-12-29

### Main Objective

Replace the always-visible Gemini privacy paragraph with a compact question-mark disclosure control.

### Changes

- Added a keyboard-accessible question-mark button beside the AI on/off toggle with disclosure state exposed through `aria-expanded` and `aria-controls`.
- The question-mark button opens the Gemini Free data-use notice; enabling Gemini also opens the notice automatically. The popover includes a close button and retains the complete Google data-use and personal/order-data warning.
- Updated the project context and handoff notes to reflect the new local UI behavior.

### Verification

- `npm run typecheck`: passed.
- `npm run build`: passed; existing large-chunk warning remains.
- `git diff --check`: passed.
- Production static frontend deployment remains outstanding.

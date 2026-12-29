# EATS Ria Next-Session Handoff

## Accomplished in the Previous Session

- Implemented source changes for an authenticated-CUSTOMER-only shopping chatbot with optional Gemini Free replies. Local FAQ responses remain local; unknown public menu/FAQ questions are sent only after an explicit in-chat enable action.
- Added server-side CUSTOMER authorization in both KV and relational Edge Function routes, request body/input/catalog bounds, recognizable personal/order-data blocking, and a best-effort per-account in-memory rate limit.
- Extracted the shared Gemini HTTP client from Admin analytics so customer and Admin requests share key/model handling and response parsing.
- Customer AI requests include only the question and allowlisted public product name/category/price/availability fields; no chat history, customer profile, account, order, or payment data is sent to Gemini.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed after the customer-chat source changes. The existing Vite large-chunk warning remains.
- Customer chatbot Edge Function is deployed at production version 33. Anonymous access returned 401 and an oversized request returned 413; authenticated CUSTOMER generation has not been tested.
- The production static frontend was not deployed; the local Vite server returns HTTP 200 and serves the source change.
- The project owner confirmed Gemini API eligibility for this app was checked; this confirmation was not independently verified.
- Latest refinement removes the generic cake/menu fallback that returned the same birthday answer for unrelated prompts and instructs Gemini to answer directly in at most two sentences without restating the question. Edge Function v34 is deployed; anonymous route probe returns 401.
- Moved the Gemini opt-in toggle beside the message field and compacted the persistent privacy disclosure; typecheck/build/diff checks pass. Production static frontend deployment remains outstanding.
- Replaced the persistent privacy disclosure with an accessible question-mark control beside the toggle; it opens the full notice and automatically reveals it when Gemini is turned on. Typecheck/build/diff checks pass. Production static frontend deployment remains outstanding.

- Inspected repository structure, source, migrations, Edge Function routes, Git history, and working tree.
- Created the persistent AI project memory system.
- Verified dependencies with `npm ci`.
- Passed `npm run typecheck`.
- Passed `npm run build`.
- Fixed customer home product highlights to use the current store catalog and honor saved removals.
- Improved Admin Staff account card readability, including the CSS specificity correction so detail font sizes override generic card rules.
- Improved Admin Staff enable/disable feedback and surfaced Supabase Auth ban/unban errors.
- Frontend typecheck/build pass; Edge Function Deno check was unavailable because Deno is not installed.
- Replaced the local Admin AI helper with Google Gemini `generateContent`, defaulting to `gemini-3.1-flash-lite` (documented Free tier).
- Added server-side allowlisting for aggregate analytics and redaction of recognizable email, phone, and order references; no customer-level records are sent by the analytics payload.
- Updated the Business AI welcome copy to disclose Gemini Free and warn against entering customer names, contacts, or order IDs.
- The project owner selected Gemini Free and explicitly accepted sending real aggregate metrics under Google's unpaid-tier data terms.
- Confirmed `GEMINI_API_KEY` exists in production secrets and deployed the Gemini function. Supabase reports `make-server-ace761ff` active at version 32.
- Confirmed `npm run typecheck` and `npm run build` pass after the latest customer catalog and Admin Staff card updates.
- No database migrations changed.

## Work in Progress at Session End

- Deploy the frontend to its configured static host when authorized and verify the chatbot is hidden for guests/staff/admin and visible for customers.
- With an approved test CUSTOMER account, verify Gemini answers only after opt-in, private/order-specific prompts are not sent to Gemini, and the per-account limit returns 429.
- Compare the reported zero aggregate response with the Analytics dashboard's selected date range and visible totals; investigate if they disagree.
- Live verification of database and relational mode.
- Browser and role-based validation.
- Verify the customer storefront no longer displays a product after Staff/Admin removes it from the shared catalog.

## Last Verified Working State

- Branch: `agents/attachment-text-processing`
- Worktree has uncommitted changes for the product-removal fix and project notes.
- TypeScript typecheck: PASS after latest changes.
- Vite production build: PASS after latest changes.
- Build warning: generated JavaScript chunk is larger than 500 kB.
- Production Edge Function version 33 uses Gemini. The Admin AI response reported zero aggregate values; correctness against dashboard totals remains unverified.
- Customer chatbot Edge Function is deployed in production v33; the local frontend source uses authenticated-CUSTOMER-only visibility and optional Gemini, but production frontend deployment and authenticated live verification remain incomplete.
- Production Edge Function v34 has the refined prompt. The source change that routes unmatched cake/menu questions to Gemini is only in the local frontend; production frontend deployment remains outstanding.

## Remaining Work

1. Check the Analytics date range and compare its visible sales/order totals with the zero values described by Gemini. If charts show nonzero values, report the range and aggregate figures only (no customer/order details).
2. Verify production `/health` using an authenticated request, then confirm the deployed function and migrations match repository source.
3. Confirm whether the Edge Function runtime has relational mode enabled.
4. Verify customer, staff, and administrator login and backend profile loading.
5. Verify staff account management and audit events.
6. Run `supabase/testing` scripts only against an isolated testing project.
7. Run browser smoke tests across desktop, tablet, and mobile widths.
8. Deploy and test the Staff payment-confirmation route.
9. Sign in with a Staff account and verify product/category saves.
10. Verify that Staff no longer receives `/admin/customers` 403 requests.
11. Sign in as Staff and verify the header/avatar uses the Staff profile instead of the Admin photo.
12. Verify Staff Account Settings can save name, contact, photo, and password.
13. Verify Staff product filters and card editor in a signed-in browser; test save/remove against an approved backend.
14. Check wrapped category filters and count badges at desktop and mobile widths.
15. Verify long product-card titles wrap cleanly at narrow widths.
16. Verify a real Staff sign-out creates a visible logout row, and disable/delete account actions show the matching status badge in the audit trail.
17. Verify product removal from Staff/Admin is reflected on the customer Home page and menu after reload; deployment/live catalog persistence remains unverified.

## Important Files to Inspect First

- `.github/copilot-instructions.md`
- `AI_PROJECT_CONTEXT.md`
- `AI_CURRENT_STATE.md`
- `AI_SESSION_HISTORY.md`
- `src/App.tsx`
- `src/lib/backend.ts`
- `src/components/AuthModal.tsx`
- `src/admin/useAdminDashboard.tsx`
- `src/admin/sections/DashboardSection.tsx`
- `supabase/functions/make-server-ace761ff/index.tsx`
- `supabase/functions/make-server-ace761ff/relational_routes.tsx`
- `supabase/testing/README.md`

## Instructions for the Next AI

1. Read `.github/copilot-instructions.md` and all AI memory files.
2. Inspect the Git working tree and recent code before changing anything.
3. Treat `AI_CURRENT_STATE.md` as unverified live status, not proof of deployment.
4. Verify repository behavior with the smallest relevant build/test command.
5. Do not enable relational mode against the production project reference.
6. Do not add or expose service-role keys, database passwords, or other secrets.
7. Preserve existing KV and optional relational modes unless a task explicitly changes architecture.
8. Update all relevant AI memory documents after any code or migration change.

## Warnings

- Do not assume the historical audit is fully implemented.
- Do not claim deployment status from source files alone.
- Customer chatbot uses local rules for known FAQs and opt-in Gemini for remaining public menu/FAQ questions. Never send account, order, payment, or profile data to that route.
- Staff support is strongest in the KV implementation and needs live/relational verification.
- Preserve historical order snapshots and private payment-proof handling.
- Guest checkout requires isolated backend testing before production assumptions.

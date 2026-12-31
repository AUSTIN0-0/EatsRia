# EATS Ria Next-Session Handoff

## Latest Session — 2027-01-01 (Session 51)

- Added an email-style subject shared by the entire order conversation. The first subject-bearing message sets it; subsequent replies retain the same subject.
- Kept the existing persisted, chronological sent/reply history, with sender role and timestamp visible. Older subjectless histories remain readable and can set a subject on the next send.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed; the existing Vite chunk-size warning remains. No database migration is needed.
- Deployed the updated Edge Function as v40 with explicit user approval. `/health` returned 200 and a read-only unauthenticated order-message probe returned the expected 401.
- Committed as `84ea6f6` and pushed `agents/audit-review-and-checklist-updates`; the worktree is clean and the branch is synced. Netlify deployment was not verified. Confirm the static frontend is published, then test authenticated customer/guest and Staff/Admin replies. Deno and authenticated end-to-end tests are still pending.

## Latest Session — 2026-12-31 (Session 50)

- With explicit user approval, deployed the current `make-server-ace761ff` source to the connected, user-confirmed isolated testing project as Edge Function v39. Supabase CLI labels the project `production`; reconfirm before future hosted writes.
- Verified function v39 is active, `/health` returns HTTP 200, and a read-only unauthenticated Admin order-message route probe returns HTTP 401 `Authentication required.` (the route is present). No database migrations were run.
- Authenticated order messaging/payment/refund flows and the matching static frontend release still need verification. Deno is unavailable locally; the CLI emitted a Docker-not-running warning but deployed successfully.

## Latest Session — 2026-12-31 (Session 49)

- Made the order-message composer easier to locate with a highlighted container, larger high-contrast textarea, role-specific heading, and prominent Send message button.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. The existing Vite chunk-size warning remains; browser appearance was not verified.

## Latest Session — 2026-12-31 (Session 48)

- Standardized the Staff/Admin order-details panel to a centered, responsive container with a 1,120 px maximum width.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. The existing Vite chunk-size warning remains; browser sizing was not verified.

## Latest Session — 2026-12-31 (Session 47)

- Implemented the KV-source Staff order workflow: status progression and customer-visible activity, two-way messaging for signed-in and token-authorized guest orders, HTTPS courier links, remaining-balance receipt upload/verification, Admin-approved refunds, and Staff-only refund request/sent actions.
- Staff order details now show private payment receipts automatically with short-lived signed URLs; Staff cannot edit customer details or notes. Server-side status and payment guards protect the workflow.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. A TypeScript syntax parse passed for the changed Edge Function files; this is not a Deno typecheck. The existing Vite chunk-size warning remains.
- No migration, Supabase deployment, Netlify deployment, or authenticated live test was performed. Deno CLI and an automated app test script are unavailable.
- Next: validate the Edge Function with Deno, reconfirm/obtain approval for the connected testing project before deployment, then exercise payment, balance, messaging, status, receipt, and refund paths using customer/guest, Staff, and Admin test accounts. Relational mode has no workflow parity.

## Latest Session — 2026-12-31 (Session 46)

- Limited the Admin Staff Login Audit Trail to five visible records at a time. Added Previous/Next pagination so older records remain accessible; changing search or event filters resets to page one.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. The existing Vite chunk-size warning remains.

## Latest Session — 2026-12-31 (Session 45)

- Fixed the QR uploader's missing-backend-prerequisite issue: after the user reconfirmed the connected project as the intended test target, applied only `20261231000000_create_payment_qr_bucket.sql` and recorded that migration. No other pending migrations were run and relational mode remains disabled.
- Verified `payment-qr-codes` exists with public reads, a 2 MB limit, and JPG/PNG/WebP MIME restrictions. The connected Edge Function is active at v38; Netlify homepage and JavaScript bundle return HTTP 200 and the bundle contains the QR uploader.
- The upload itself and customer rendering still need an authenticated Admin/browser test; use the Admin Settings QR controls and inspect the exact API error if it still fails.
- Important target warning: Supabase CLI labels this project `production`; reconfirm before any future hosted write.

## Latest Session — 2026-12-31 (Session 44)

- Added a KV guest-order API with server-side validation/pricing, regular-only guest policy, Pateros-only COD enforcement, hashed guest-token tracking, atomic KV+access-index persistence, idempotency, and durable rate limiting.
- Added only targeted KV guest-order migrations `20261231000200` and `20261231000300`; deployed the function as version 38. No relational mode/migrations or static frontend deployment.
- Synthetic Pateros COD checkout, tracking, same-request retry, missing/wrong-token rejection, and non-Pateros COD rejection passed. Removed the synthetic order/access record. Health returned 200.
- Frontend tracking now looks up a guest order with its session-stored token. Run the local frontend with `VITE_EATS_RIA_GUEST_CHECKOUT_TESTING=true` for a guest checkout UI test.
- Important target warning: the user confirmed the connected project is isolated testing, but Supabase CLI reports the project's environment as `production`. Session 45 reconfirmed the target for one QR-only migration; reconfirm before future remote writes.
- `npm run typecheck`, `npm run build`, and `git diff --check` pass; existing chunk-size warning remains.
- Next: verify online-payment proof flow and Staff/Admin proof viewing, test rate-limit threshold, browser-verify guest submit/tracking locally. Do not deploy the static frontend without approval.

## Latest Session — 2026-12-31 (Session 43)

- Reworked checkout payment method choices into compact responsive cards for GCash, Metrobank, MariBank, and eligible Pateros COD. Payment instructions, QR display, and proof upload remain unchanged.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser verified four cards in a desktop row and a single-column layout at 390px with no horizontal overflow.
- No backend, migration, or deployment changes were made. Existing payment QR and COD deployment limits remain as recorded below.

## Previous Session — 2026-12-31 (Session 42)

- Restricted checkout COD to regular Pateros delivery and aligned KV/relational server validation with the selected city, composed address, and admin availability settings. Cash on Pickup and Rush COD remain disabled.
- Added Admin-only per-method GCash, Metrobank, and MariBank QR Ph image management, public-read Storage upload/removal routes, and customer checkout display.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed COD appears for Pateros and disappears for Taguig; the QR panel renders with its no-image state.
- Deno CLI was unavailable; backend routes were not deployed, the new QR migration was not applied, and authenticated QR upload/render and COD order submission were not live-tested. Production remains at Edge Function v35.
- Next: verify upload/removal and customer QR rendering on an approved isolated project; validate COD Pateros delivery end to end there. Do not apply migrations or deploy frontend/backend without explicit approval.

## Previous Session — 2026-12-31 (Session 41)

- Optimized the Delivery address actions: use the saved address, edit it, or add one when absent.
- Add/Edit opens Account > Saved Addresses and offers “Continue checkout” afterward. Guests are asked to sign in; cancelling leaves checkout open.
- Typecheck, build, and diff checks passed; the existing Vite chunk-size warning remains. Verify customer navigation, saved-address restoration, and the guest sign-in/cancel flow. No production frontend deployment was attempted.

## Previous Session — 2026-12-31 (Session 40)

- Made the saved-address action visible in the Delivery address section. It is enabled for the saved default address or first saved address, and otherwise explains that the customer must save an address in Account first.
- The action remains in Delivery only; Personal Pickup does not need an address.
- Typecheck, build, and diff checks passed. Browser confirmed the disabled/help state because this session has no saved address; test restoring a saved address with an approved customer account. No production frontend deployment was attempted.

## Previous Session — 2026-12-31 (Session 39)

- Added a “Use my current address” button when the customer has a saved default address. It restores the saved address fields and updates the address snapshot used by checkout.
- The button does not request device location or use a geocoding service.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed; the build retains its existing chunk-size warning.
- Browser verification of restoring a saved address remains to be done with a saved-address checkout session.
- No production frontend deployment was attempted.

## Previous Session — 2026-12-31 (Session 38)

- Widened the checkout modal and ensured the delivery-address fieldset spans the full available width.
- Added a white formatted-address preview box below the inputs. It updates live in the requested order: house number, building name, street, barangay, city; empty optional fields are omitted.
- Browser screenshot confirmed the address form and preview use the wider layout. `npm run typecheck`, `npm run build`, and `git diff --check` passed; existing Vite chunk warning remains.
- No production frontend deployment was attempted.

## Previous Session — 2026-12-31 (Session 37)

- Updated checkout Step 3 to match signup’s structured address fields: house number, optional building name/number, street, city dropdown, and barangay dropdown.
- Extracted the existing Metro Manila city/barangay options into shared data used by both signup and checkout. Changing city clears barangay; delivery cannot continue until the house number, street, and valid city/barangay pair are selected.
- Prefills the fields from a signed-in customer’s default saved address and preserves the composed address string consumed by existing order APIs, including saved province/postal details.
- Removed the duplicate freeform address field from checkout’s customer-details step.
- Browser check confirmed the barangay select is disabled until choosing a city, displays the matching options, and resets when the city changes. Typecheck, build, and diff checks passed; existing Vite chunk warning remains.
- No production frontend deployment was attempted.

## Previous Session — 2026-12-30 (Session 36)

- Implemented customer reference-image uploads for JPG/PNG up to 10 MB using a private Storage bucket. Cart and order payloads retain the private path; ownership is checked for customer and guest uploads; Staff/Admin order details can request a five-minute signed URL.
- Added relational cart/order path mappings and retry-safe post-checkout persistence, plus deletion protection for images already attached to an order. Made relational column additions conditional for KV-only production. Corrected the 404 fallback so it reports an unavailable endpoint rather than claiming the whole backend is undeployed.
- Production schema checks found the KV store and payment-proofs bucket, but no relational tables. Applied and recorded only the product-media bucket migration and private reference-image bucket migration; left unrelated historical migrations and the relational `products.media` column migration unapplied.
- Deployed `make-server-ace761ff` to production version 35. Verified the product-media bucket is public and the order-reference bucket is private. A no-session POST to the reference-image endpoint reached the route and returned 401 as expected.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed; the existing Vite chunk-size warning remains. Supabase CLI deployed the Edge Function; Deno CLI is unavailable locally.
- Authenticated customer/guest upload, order persistence, and Staff/Admin image viewing remain untested. Static frontend hosting was not deployed.
- Next: reload the local/hosted frontend and test with approved customer, guest, and Staff accounts. Do not push all pending migrations: remote history is blank for older migrations and production is KV-only.

## Previous Session — 2026-12-30 (Session 35)

- Product pages now render all published reviews rather than truncating to three. The list scrolls internally when it exceeds a responsive height cap, with keyboard focus support.
- Typecheck, build, whitespace check, and browser overflow verification with a temporary eight-card fixture passed; the existing Vite chunk-size warning remains. No live product with many published reviews was available. No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 34)

- Restored flavor images inside the flavor selection cards, preferring the staff-managed public flavor image and falling back to the local image for each flavor.
- Kept flavor thumbnails independent of the product gallery. Browser checks confirmed four loaded fallback thumbnails, unchanged main gallery after selecting Chocolate, and no horizontal overflow at 390 px.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed; the existing Vite chunk-size warning remains. Custom uploaded-image flow remains unverified live; no production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 33)

- Swapped the Customization and Quantity controls so Customization appears first.
- Typecheck, production build, whitespace check, and browser DOM-order verification passed; the existing Vite chunk-size warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 32)

- Adjusted the product “Set size and finish” layout so Size and Frosting use full-width selectors, and Quantity/Customization stack at widths below 1100 px.
- Browser checks at 1440 px, 1024 px, and 390 px confirmed long selected values remain visible and no horizontal page overflow occurs. `npm run typecheck`, `npm run build`, and `git diff --check` passed; the existing Vite chunk-size warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 31)

- Removed generated demo reviews from product summaries, review details, and the reviews directory. Real published backend data is now shown with loading, error, and empty states; review photos are rendered.
- Review submission already exists in Account > Purchases and is server-limited to completed purchases; a live submit/display test still needs a signed-in completed-purchase account.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser verification confirmed the product summary and review directory show honest empty states with no demo cards. Existing Vite >500 kB chunk warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 30)

- Stretched the customization panel to align its bottom edge with the Reviews card on desktop and anchored the purchase actions at the bottom of the panel.
- Mobile remains content-sized and stacked. `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed matching bottom edges on desktop and no horizontal overflow on mobile. The existing Vite >500 kB bundle warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 29)

- Moved the Reviews card directly under “About this cake,” matching the gallery-column width. Related Cakes remains below the main product area.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed About and Reviews share the same width on desktop and mobile, Reviews is directly below About, and Related Cakes remains below the main product area. The existing Vite >500 kB bundle warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 28)

- Placed customer reviews above related cakes and stacked both sections vertically on desktop and mobile.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed Reviews appears above Related Cakes on desktop and at 390 px, with no horizontal overflow. The existing Vite >500 kB bundle warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 27)

- Implemented the balanced e-commerce layout: gallery and compact “About this cake” on the left; product title, price, customization, and purchase actions on the right.
- At narrow widths, the gallery/about area stacks above the product details and customization.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed desktop columns, mobile stacking at 390 px, and no horizontal overflow. The existing Vite >500 kB bundle warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 26)

- Placed the “About this cake” panel beside the product gallery on wider screens. The panel stacks below the gallery on narrow screens; customization remains below the gallery section.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed the gallery and about panel share a row at desktop width, stack at 390 px, and keep customization below without horizontal overflow. The existing Vite >500 kB bundle warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 25)

- Clarified the desired sequence: show the product picture gallery first, then the customization selections. Kept the gallery and selections full-width and responsive.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed the gallery precedes customization in DOM and screen layout, the 1366 px viewport expands product content to 1280 px, and the 390 px layout has no horizontal overflow. Changing flavor leaves the image unchanged. The existing Vite >500 kB bundle warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 24)

- Reordered the customer product page so selection/customization controls appear before the full-width product gallery. Reduced horizontal page padding, made the desktop gallery wide, and used row-based flavor and size/finish controls where space permits.
- Preserved the product-media gallery behavior and responsive narrow-screen layout.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed customization appears before the full-width gallery, the 1366 px viewport expands product content to 1280 px, and the 390 px layout has no horizontal overflow. Changing flavor leaves the image unchanged. The existing Vite >500 kB bundle warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30 (Session 23)

- Reworked the customer product page into a full-width e-commerce row: the product gallery and purchase/configuration controls sit side by side, while related products and reviews move below the purchase area.
- Related content remains side by side on larger screens and stacks with the product area on narrow screens. Flavor/photo independence, product media playback, and purchase logic were preserved.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. Browser checks confirmed desktop side-by-side layout, related content below, narrow-screen stacking at 390 px, and unchanged product image after selecting Chocolate. The existing Vite >500 kB bundle warning remains.
- No production deployment or database migration was attempted.

## Previous Session — 2026-12-30

- Product customization now uses a guided three-step layout with elegant Georgia headings and simple Inter body text. Flavor selection is text-only and does not change the product gallery or the image added to cart.
- The product detail gallery renders up to four public image/video assets. Staff/Admin product editing provides four slots for JPG, PNG, GIF, or MP4 files, max 10 MB each. Upload and cleanup routes are server-authorized; no browser service-role access was added.
- Added SQL migrations for the public `product-media` bucket and relational `products.media` JSONB metadata. Neither migration nor the updated Edge Function has been deployed/applied to production.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed. A browser check verified the main image remains unchanged after changing flavor. Existing Vite large-bundle warning remains. Deno CLI is unavailable, so Edge Function type-checking was not run.
- Next: review the pending migration and backend routes; apply/deploy only after explicit target approval; then verify authenticated Staff uploads and customer media playback. Verify the four slots on mobile and desktop. No production DB migration or Edge Function deployment was attempted.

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

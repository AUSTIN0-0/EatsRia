# EATS Ria Current State

Last verified: 2027-01-01

## Current Development Phase

KV GUEST CHECKOUT IMPLEMENTED; ORDER WORKFLOW AND NOTIFICATIONS DEPLOYED IN EDGE FUNCTION V42 — Guest-order routes and token-protected tracking are deployed to the connected Supabase project. Synthetic checkout/tracking/retry/policy tests passed and the synthetic order was removed. The payment QR bucket migration is applied, and Edge Function v42 is active. Customer order selection and profile notification UI are source changes; Netlify release is not confirmed. The connected project is user-confirmed isolated testing, although the Supabase CLI labels its environment `production`; reconfirm the target before future hosted writes. Guest checkout UI still requires the test frontend flag. Payment approval, selected balance-method handling, and COD cash collection are deployed in v42; the matching customer frontend remains source/local until static hosting is released.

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
- SOURCE UPDATED: Checkout shows COD only for eligible regular delivery orders to Pateros; KV and relational order routes validate the selected city, composed address, and business availability settings. Cash on Pickup and Rush COD remain unavailable.
- SOURCE UPDATED: Admin Settings can upload/remove separate GCash, Metrobank, and MariBank QR Ph images. Authenticated Admin routes validate image type/signature and 2 MB limit, save images in the new public-read bucket, and expose paths to customer checkout.
- VERIFIED: Checkout payment methods display as compact responsive cards; all four fit in one desktop row and stack on a 390px viewport without horizontal overflow.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed. Local browser verification showed COD for Pateros and hid it after changing city to Taguig; checkout displayed each online method’s QR container and the no-image state.
- VERIFIED: The connected database has `kv_store_ace761ff` and no relational `orders` table. Applied and recorded only the new KV guest-order migrations `20261231000200` and `20261231000300`; did not run `db push` or enable relational mode.
- VERIFIED: Guest checkout backend deployed to Edge Function v38; `/health` returned HTTP 200 and `/guest/orders` returned HTTP 503 before the explicit test-only backend flag was enabled.
- VERIFIED: Applied and recorded only migration `20261231000000_create_payment_qr_bucket.sql` to the user-confirmed test project after explicit confirmation. The `payment-qr-codes` bucket is public-read, capped at 2 MB, and restricted to JPG/PNG/WebP. Netlify homepage and its JavaScript bundle return HTTP 200; the bundle includes the QR uploader.
- VERIFIED: Admin Staff Login Audit Trail displays a maximum of five filtered records per page, with Previous/Next navigation for older records. Search and event-filter changes return to the first page.
- SOURCE UPDATED: Added KV-only Staff/Admin order progression and customer-facing status messages, two-way messaging for signed-in and token-authorized guest orders, HTTPS courier links, remaining-balance proof submission/verification, and Staff-requested/Admin-approved refunds. Staff order details now show private payment receipts automatically using short-lived signed URLs and keep customer-submitted details read-only.
- SOURCE UPDATED: Server routes enforce the order transition sequence, prevent unverified online orders from dispatch/completion, protect verified/refunded payment states from generic edits, and restrict refund request/approval/payout actions to their intended roles.
- SOURCE UPDATED: Centered the Staff/Admin order-details panel in a responsive container capped at 1,120 px; it remains fluid on smaller screens. Typecheck, build, and diff checks pass; browser sizing was not verified.
- SOURCE UPDATED: Made the order-message composer more prominent with a tinted, bordered panel, larger high-contrast textarea, clear role-specific heading, and visible send button. Typecheck, build, and diff checks pass; browser appearance was not verified.
- VERIFIED: With explicit user approval, deployed the current `make-server-ace761ff` source as v40 to the connected test project. `/health` returned HTTP 200, and a read-only unauthenticated Admin order-message route probe returned HTTP 401 `Authentication required.`, confirming the route is registered. No database migrations were run; authenticated order workflow behavior remains untested.
- VERIFIED: With explicit user approval, deployed `make-server-ace761ff` as v41 to the connected project. Unauthenticated GET `/notifications` and POST `/notifications/read` probes both returned HTTP 401 `Authentication required.`, confirming the routes are registered and protected. No migration was run; authenticated notification behavior is untested.
- VERIFIED: Added and deployed support for one shared email-style subject per order conversation. The first subject-bearing message sets the thread subject; later replies retain it, while the existing sender/timestamp history continues to display. Older subjectless threads remain visible and can set a subject on the next send. No migration is needed; frontend subject controls are pushed to the feature branch, but Netlify deployment is not verified.
- SOURCE UPDATED: Authenticated customers can select existing orders on Track My Order; guest tracking retains manual order-number entry. Customers and Staff/Admin now have a profile notification inbox for customer-facing status/payment/refund updates and Staff/Admin alerts for customer messages, payment-proof submissions, and refund workflow events. Authenticated KV routes persist read cursors per user/order and mark activity read when a thread is opened. Edge Function v41 is deployed; frontend typecheck/build pass, authenticated tests are pending, and relational mode has no notification parity.
- SOURCE UPDATED: Refined the profile message notification icon with a dedicated lined message glyph, consistent 42px hit area, distinct unread treatment/count badge, keyboard focus styling, and aligned operations-header placement. Typecheck/build pass; browser appearance was not verified.
- SOURCE UPDATED: Reworked the Staff/Admin Customer payments panel into searchable, filterable payment history with review/verified/no-receipt filters, payment and balance summaries, receipt access, refund details, and direct navigation to the existing Orders verification flow. COD approval is labeled separately from payment verification. `npm run typecheck`, `npm run build`, and `git diff --check` pass; browser/authenticated behavior is not verified, and no frontend deployment was attempted.
- SOURCE UPDATED: Restructured the Staff/Admin refund panel with a status badge, requested/eligible amount, separate refund reason and Admin decision details, full-width reason fields, and a responsive container capped at 760 px. Local browser checks at 1280 px and 496 px confirmed the container and textarea fit without horizontal overflow; the compact Request refund button is 107×36 px. Empty-reason validation is visible. Typecheck/build/diff checks pass; no refund was submitted and authenticated API behavior/deployment remain unverified.
- SOURCE UPDATED: Moved the refund panel behind a Refund toggle beside Cancel order; it opens and closes the PAYMENT SUPPORT / Refund review content and resets when another order is selected. Local Staff browser testing confirmed both toggle states and content visibility. Typecheck/build/diff checks pass; no refund was submitted or deployed.
- SOURCE UPDATED: Added an Admin Payment Support sidebar section with searchable account-linked customer orders, a refund-request filter, customer message history/reply, and refund review controls. Extracted the existing role-aware refund panel for reuse; refund authorization and approval rules remain unchanged. Typecheck/build/diff checks pass, and local browser verification confirmed navigation, refund queue, conversation, approval controls, and no horizontal overflow at a 375 px viewport. No refund was submitted or deployed.
- SOURCE UPDATED: Admin profile menus now replace the generic profile name `Customer` (or a blank name) with `Administrator` when the authenticated role is ADMIN. The role, authorization, and persisted profile data are unchanged; typecheck/build/diff checks pass and local browser verification shows “Administrator” with the existing “Administrator account” role label.
- SOURCE UPDATED: Staff/Admin order conversations show a courier tracking/details link field only when the order is OUT FOR DELIVERY. The field sends an optional HTTPS link through the existing validated message API, and customers can open it from conversation history. Typecheck, build, and diff checks passed. Browser inspection confirmed the field on an OUT FOR DELIVERY order; no message was sent and nothing was deployed.
- SOURCE UPDATED: Replaced the Staff/Admin Orders next-stage button with a dropdown showing the current status and only the next valid status. Existing sequential backend transitions and payment gates are unchanged. Typecheck, build, and diff checks passed; browser inspection confirmed an OUT FOR DELIVERY order offers Completed as its next option. No status was changed and nothing was deployed.
- VERIFIED DEPLOYED: The authenticated `POST /orders` create handler had run transition checks using `existing.status`, although a new order has no `existing` record. Removed the misplaced checks; status validation remains on update routes. Browser resource timing confirmed `POST /orders` returned HTTP 500. Edge Function v43 deployed the fix, and v44 remains ACTIVE with the later payment-verification update. Authenticated health returned HTTP 200; checkout was not retried.
- SOURCE/DEPLOYED: Staff/Admin payment confirmation now accepts any finite verified payment of at least ₱0.01 with no upper order-total limit. The entered amount is saved as verified payment, remaining balance is capped at zero, and excess is stored as overpayment. The order summary and payment history show overpayment. Typecheck/build/diff checks and a targeted Edge Function parser check passed. Edge Function v44 is ACTIVE and health returned HTTP 200. Authenticated live payment confirmation was not tested.
- SOURCE UPDATED: Notification cards now override the shared header circular-button shape and hover/focus effects. The card keeps a 10px radius, no transform, and no box shadow; hover/focus uses the card’s pink background and an inset rose focus outline. Typecheck/build/diff checks passed; browser hover verification is pending.
- SOURCE/DEPLOYED: Signed-in Rush checkout no longer waits for the Testing flag. The authenticated server now validates RUSH/REGULAR and adds a server-calculated ₱500 Rush fee. Edge Function v45 is ACTIVE and health returned HTTP 200. Live authenticated Rush submission remains untested.
- SOURCE/DEPLOYED: When Admin approves a refund, Staff/Admin Orders status control offers only Completed as an action. The order status remains unchanged until Staff selects Completed. The server permits direct completion from any current status only for an APPROVED refund. Edge Function v45 is ACTIVE; live authenticated refund/completion behavior remains untested.
- SOURCE UPDATED: Fixed the customer/operations notification popover overflowing the left edge on narrow screens. It is now right-aligned within the viewport with a bounded height and independently scrollable notification list; browser checks at 360 px and 466 px document widths showed no horizontal overflow.
- SOURCE UPDATED: Improved notification readability by separating the subject/order, message preview, and sender/time metadata, then overriding inherited header icon-button dimensions/alignment so cards fill the list and grow to fit. Local browser checks at 360 px and 1,265 px document widths confirmed readable non-overlapping rows, independently scrolling notifications, and no horizontal page overflow. Typecheck/build/diff checks passed; the existing Vite >500 kB chunk warning remains. No notification was selected and no deployment was attempted.
- SOURCE UPDATED: Placed the approved payment/downpayment/balance text inside the Staff/Admin Payment receipts container, immediately below its heading and above the receipt images. Existing approved-order visibility and amount formatting are unchanged. Browser checks at 360 px and 1,265 px confirmed the placement and no horizontal overflow; typecheck/build pass, with the existing Vite >500 kB chunk warning. No payment data or backend behavior was changed.
- SOURCE UPDATED: Online checkout still requests a 10% downpayment, while Staff/Admin verification accepts any positive verified amount (minimum ₱0.01) up to the order total; partial approval records the remaining balance and sends the customer an Order Tracking activity. Customers can select GCash, Metrobank, or MariBank for the remaining balance; the matching QR appears and the selected method is retained for Staff/Admin review. The receipt uploader is an explicit “Choose receipt image” button with filename status. COD/COP tracking remains cash-only, and authorized Staff/Admin can confirm cash receipt only at eligible handoff statuses. Checkout and chatbot guidance explain partial balances. Regression cases cover partial deposits, selected balance methods, and conditional COD/COP collection.
- VERIFIED: With `EATS_RIA_ENABLE_GUEST_ORDERS=true`, a synthetic Pateros COD order returned HTTP 201, token-protected tracking returned HTTP 200, same-request retry returned the same order with HTTP 200, invalid tracking tokens returned 401/404, and non-Pateros COD returned HTTP 400. Deleted both synthetic order and guest access row afterward.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed after frontend tracking changes. Existing >500 kB Vite chunk warning remains.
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
- VERIFIED (Session 30): the Admin Gemini request was confirmed by the user when the function was at v35. The function was subsequently redeployed as v39; this deployment did not change function secrets.
- SOURCE UPDATED: Checkout delivery now uses the signup address fields and shared city/barangay dropdown data. City changes reset barangay, saved default-address fields are prefilled, and the existing address string sent to order APIs is retained.
- VERIFIED: Checkout form browser check showed the city select, initially disabled barangay select, barangay choices after city selection, and barangay reset when switching cities. `npm run typecheck`, `npm run build`, and `git diff --check` passed; existing Vite chunk-size warning remains.
- SOURCE UPDATED: Widened the checkout modal and made the delivery address fieldset fill the available content width. Added a live formatted-address preview below the fields in house number, building name, street, barangay, city order.
- VERIFIED: Browser screenshot showed the wide address form and full-width preview box; the preview updates as address inputs change. Typecheck/build/diff checks pass; existing chunk warning remains.
- SOURCE UPDATED: Added “Use my current address” for customers with a saved default address. It restores the saved fields (including province/postal details) and refreshes the checkout address snapshot; no device geolocation or external geocoding is used.
- SOURCE UPDATED: Made the saved-address action visible in the Delivery option even when no saved address is available, with an explanatory disabled state. It now uses the default saved address or the first saved address when no default is marked. Pickup remains address-free.
- VERIFIED: Checkout browser showed the action in Step 3 while no saved address was available; it was disabled and explained how to enable it. Typecheck, build, and diff checks passed; restoring an actual saved address remains untested.
- SOURCE UPDATED: Added active Add/Edit Saved Address navigation from checkout to Account > Saved Addresses, with a Continue checkout action after editing. Guests are asked to sign in first; checkout stays available if they cancel sign-in.
- VERIFIED: Typecheck, build, and diff checks pass; the existing Vite chunk-size warning remains. Browser routing and actual saved-address restoration were not exercised in this session.
- VERIFIED: The user received a successful Gemini Business AI response from production. The answer reported zero aggregates for the selected period; dashboard totals and date-range correctness still need comparison.
- SOURCE UPDATED: Reorganized product customization into three numbered steps, simplified copy, and applied elegant serif headings with readable Inter body text. Flavor choices are text-only and no longer alter the product gallery or cart item image.
- SOURCE UPDATED: Product gallery now supports up to four staff-managed JPG, PNG, GIF, or MP4 files (10 MB each), rendered as image/video media on the customer product page. Uploads and unused media cleanup use authenticated STAFF/ADMIN Edge Function routes and Supabase service-role Storage; clients do not write directly to Storage.
- SOURCE UPDATED: Reordered the customer product page so the full-width gallery appears before full-width customization controls; related products and reviews follow below. The gallery and form controls use responsive widths.
- SOURCE UPDATED: The desktop product page uses a left gallery/about column and right product-details/customization column; narrow screens stack these sections vertically.
- SOURCE UPDATED: Moved Reviews directly below “About this cake” in the gallery column, matching its width; Related Cakes remains in its own section below.
- SOURCE UPDATED: Stretched the desktop customization panel to align its bottom edge with the end of the Reviews card; kept the purchase actions anchored at the panel bottom.
- SOURCE UPDATED: Removed fabricated review records and preview badges from the product summary, review detail page, and reviews directory. Those views now use published backend reviews with loading, error, and honest empty states; submitted review photos are displayed.
- SOURCE UPDATED: Widened the Size, Customization, and Frosting selectors so selected option text remains legible; Quantity and Customization stack on narrower layouts.
- SOURCE UPDATED: Placed Customization before Quantity in the “Set size and finish” controls.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` pass; browser DOM order confirms Customization appears before Quantity. Existing Vite >500 kB chunk warning remains.
- SOURCE UPDATED: Restored flavor-choice thumbnails using staff-managed flavor images when available and local fallback images otherwise. These choice thumbnails are separate from the main product gallery.
- VERIFIED: Browser check confirmed all four fallback thumbnails load, selecting Chocolate leaves the main gallery image unchanged, and the 390 px layout has no horizontal overflow. Custom uploaded-image flow remains unverified live.
- SOURCE UPDATED: Product pages now show the full published review list in a keyboard-focusable scroll area when its content exceeds the responsive height limit.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` pass. A temporary eight-card browser fixture confirmed the review list scrolls within its 360 px desktop/300 px mobile cap; existing Vite >500 kB chunk warning remains. No live product with many published reviews was available.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` pass. Browser checks at 1440 px, 1024 px, and 390 px confirmed the long “Personalized colors” and “Creamy Frosting” selections fit their controls without page overflow. Existing Vite >500 kB chunk warning remains.
- VERIFIED: Browser measurements confirmed the desktop customization panel and Reviews card have matching bottom edges; the mobile layout remains stacked with no horizontal overflow.
- VERIFIED: Browser check confirmed About and Reviews use the same 691 px desktop column width and the same 343 px mobile width; Reviews begins beneath About, and Related Cakes follows the main product area.
- VERIFIED: Browser check confirmed the gallery and compact about panel stack in the left desktop column, customization starts in the right column, and mobile stacks the sections without horizontal overflow.
- VERIFIED: Browser check confirmed the gallery precedes customization in DOM and screen layout, the desktop content expands to 1280 px at a 1366 px viewport, and the 390 px mobile layout has no horizontal overflow. Changing flavor left the gallery image URL unchanged.
- SOURCE UPDATED: Added `product-media` public bucket and relational product `media` JSONB migrations. These migrations and the Edge Function changes have not been deployed or applied to production.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed for the customization/gallery changes. Browser check confirmed selecting Chocolate did not change the main product image. Vite’s existing >500 kB chunk warning remains.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed after the e-commerce row layout refinement. The existing Vite >500 kB bundle warning remains.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed after restoring the gallery-first sequence. Vite’s existing >500 kB bundle warning remains.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed after placing the about panel beside the gallery. Vite’s existing >500 kB bundle warning remains.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed after grouping gallery/about on the left and customization on the right. Vite’s existing >500 kB bundle warning remains.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed after placing Reviews above Related Cakes. Vite’s existing >500 kB bundle warning remains.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed after moving Reviews under About. Vite’s existing >500 kB bundle warning remains.
- VERIFIED: `npm run typecheck`, `npm run build`, and `git diff --check` passed after aligning customization height with Reviews. Vite’s existing >500 kB bundle warning remains.
- VERIFIED: Browser checks confirmed product summary and Reviews directory show honest no-review states without demo cards when there are no published reviews. `npm run typecheck`, `npm run build`, and `git diff --check` passed; the existing bundle warning remains.
- VERIFIED: Browser check confirmed customer reviews appear before related cakes in document and visual order.

## Currently Being Developed

The connected Edge Function `make-server-ace761ff` is active at version 41. The current Netlify bundle includes the payment QR uploader. The public `product-media` and `payment-qr-codes` and private `order-reference-images` buckets are present. The project uses KV; relational mode remains disabled, and unrelated pending historical migrations were not applied. The subject-thread and notification backend routes are deployed; the latest static frontend release and authenticated notification behavior are not confirmed. The Staff/Admin payment-history UI is updated locally but has not been released or browser-tested.

## Incomplete or Unverified Features

- NEEDS VERIFICATION: authenticated production `/health`, `/auth/me`, and protected route behavior. An unauthenticated `/health` probe received HTTP 401 because the deployed function has JWT verification enabled.
- NEEDS VERIFICATION: live staff audit and staff login/logout deduplication behavior.
- VERIFIED: `kv_store_ace761ff`, `payment-proofs`, `product-media`, `payment-qr-codes`, and `order-reference-images` exist; relational tables do not. Migrations `20261230000000`, `20261230000200`, `20261231000000`, `20261231000200`, and `20261231000300` are applied/recorded. Other historical migrations remain absent from remote history and were deliberately not pushed.
- NEEDS VERIFICATION: compare the zero aggregates reported by Gemini with the Analytics dashboard's selected date range and visible totals. Further free-tier quota remains subject to Google's limits. Gemini Free data-use terms apply to the real aggregate metrics the owner approved sending.
- VERIFIED: customer-chat Edge Function deployed to production in version 34. A no-customer-session request returned 401, and a request exceeding the 16 KiB limit returned 413.
- NEEDS FRONTEND RELEASE: the complete latest static frontend has not been confirmed; Netlify currently serves the QR uploader and compact payment-choice UI.
- NEEDS FRONTEND RELEASE/TEST: customer-only widget visibility and the question-mark Gemini disclosure are in local frontend source; a static-site production deployment was not attempted. The local Vite server returns HTTP 200.
- NEEDS LIVE CUSTOMER TEST: verify a signed-in CUSTOMER can get a public answer after opt-in, private/order-specific content is blocked from Gemini, and the per-account limit returns 429. Guest/staff/admin rejection is enforced in source; only unauthenticated rejection was probed live.
- NEEDS LIVE CUSTOMER TEST: submit a review from a completed purchase and confirm it appears on the public product review page; no customer credentials/order were available for this live check.
- NEEDS VERIFICATION: production guest checkout and tracking behavior.
- NEEDS VERIFICATION: relational mode deployment and test-suite execution.
- NEEDS VERIFICATION: desktop, tablet, and mobile browser behavior.
- NEEDS VERIFICATION: CSV export and printable report behavior in a browser.
- NEEDS VERIFICATION: live Staff login and dashboard permissions.
- NEEDS VERIFICATION: Staff enable/disable behavior against a staging Supabase project.
- NEEDS VERIFICATION: deployed KV confirmation route.
- NEEDS VERIFICATION: product/category persistence for Staff.
- NEEDS VERIFICATION: live payment verification by Staff.
- NEEDS DENO CHECK: order-workflow Edge Function routes. Deno is unavailable locally; deployment succeeded, but this is not a Deno typecheck.
- NEEDS LIVE TEST/RELEASE: order workflow, including Staff payment/balance verification, customer/guest messaging, shared-subject replies, courier links, refund approval separation, and private receipt display. Edge Function v40 is deployed; publish the matching frontend, then test authenticated flows.
- NEEDS TEST: customer order picker, profile notification inbox, role-scoped unread counts/read cursors, and opening the notified order. Session 62 browser checks verified the notification card layout at mobile and desktop widths; Edge Function v41 includes the KV routes, and unauthenticated route probes returned expected 401 responses. Deno validation and authenticated customer/Staff/Admin tests remain pending. Relational mode has no matching routes.
- NEEDS BROWSER/AUTHENTICATED TEST: Staff/Admin Customer payments history filters, responsive layout, receipt access, and navigation into Orders verification. No live payment records were used to validate display states.
- NEEDS LIVE TEST: Sign in as an Admin to upload/remove a payment QR, confirm its path persists in KV business settings, and verify customers see the selected method's QR in checkout. The bucket, Edge Function v39, and Netlify uploader are present; authenticated upload/render has not been tested.
- NEEDS LIVE TEST: Regular customer Pateros COD order submission remains unverified. Synthetic guest checkout confirmed backend Pateros COD acceptance and non-Pateros rejection in Session 44.
- NEEDS DENO/INTEGRATION TEST: Session 65-66 payment approval, balance-method selection, and COD collection changes are deployed in KV Edge Function v42 after explicit approval. Deno is unavailable locally, and the updated isolated regression script was not run because no approved test credentials/environment were provided. No migration was run; relational mode has no parity. Do not make further hosted changes without explicit approval.
- NEEDS VERIFICATION: Staff browser use of category filtering, product editing, and save/remove actions.
- NEEDS LIVE TEST: Verify Staff/Admin product-media uploads and customer image/video rendering; the public bucket and Edge Function routes are deployed, while optional relational metadata is not installed because production uses KV.
- NEEDS LIVE TEST: With approved customer/guest and Staff accounts, verify reference-image upload, replacement/removal, cart/order persistence, invalid/oversized file rejection, ownership checks, and Staff/Admin signed-image access. The unauthenticated upload request now reaches the deployed route and returns 401 as expected.
- NEEDS BROWSER TEST: Verify customization and the four-slot media gallery at desktop and mobile widths with a signed-in Staff account and approved test media.

## Known Bugs

- FIXED: The customer home page previously displayed hard-coded starter products in its hero, gallery, and featured section after those products were removed from the shared catalog.
- Customer chatbot and Admin analytics AI remain separate in purpose and authorization: customer chat uses public menu/FAQ context only; Admin AI uses aggregate analytics only.
- Flavor selection no longer changes product photos or the image carried into cart items. Product gallery media remains independent from the flavor choice.
- SOURCE UPDATED: Product reference images are uploaded to private Storage instead of saving only a filename. Customer and guest storage paths are scoped and checked server-side; relational cart paths persist, order paths are retained for KV and relational modes, and Staff/Admin must request a signed URL for an order item. Files already attached to an order cannot be deleted through the upload route.

## Build and Test Status

- `npm ci`: COMPLETED.
- `npm run typecheck`: COMPLETED/PASSES.
- `npm run build`: COMPLETED/PASSES.
- Latest customer-chat source: `npm run typecheck` and `npm run build` passed; existing >500 kB chunk warning remains.
- Latest reference-image source: `npm run typecheck`, `npm run build`, and `git diff --check` passed; existing >500 kB chunk warning remains. Supabase deployed the Edge Function bundle; Deno CLI is unavailable locally.
- Latest order-workflow source: `npm run typecheck`, `npm run build`, and `git diff --check` passed; TypeScript syntax parsing passed for the changed Edge Function files. Deno typechecking, automated behavior tests, and authenticated browser tests were not run.
- Latest email-style thread source: `npm run typecheck`, `npm run build`, and `git diff --check` passed; TypeScript syntax parsing passed for changed Edge Function files. Edge Function v40 is deployed; the existing >500 kB Vite chunk warning remains. Deno typechecking and authenticated browser testing were not performed. The frontend subject controls are not published.
- Latest order-notification source: `npm run typecheck`, `npm run build`, and `git diff --check` passed; TypeScript syntax parsing passed for the changed Edge Function files. Edge Function v41 is deployed and both notification endpoints returned expected unauthenticated 401 responses. The existing >500 kB Vite chunk warning remains. Deno typechecking, authenticated API tests, and browser tests were not run.
- Latest payment-history source: `npm run typecheck`, `npm run build`, and `git diff --check` passed. The existing Vite >500 kB chunk warning remains. Browser/authenticated behavior and frontend deployment were not verified.
- Latest payment/COD source: `npm run typecheck` and `npm run build` passed; the existing Vite >500 kB chunk warning remains. TypeScript syntax parsing passed for changed Edge Function and integration-test files. Browser inspection of an existing GCash order confirmed its balance panel shows GCash only; mobile (360 px) and desktop (1,265 px) had no horizontal overflow. Deno typechecking and the integration script were not run; no data was changed and no deployment was attempted.
- Latest balance-method selection source: typecheck/build/diff checks passed and Edge Function/test syntax parsing passed. Browser testing on an existing balance-due order confirmed all three methods switch the selected radio and corresponding QR (all loaded); the layout had no horizontal overflow at 360 px or 1,265 px. No proof was submitted. Deno typechecking/integration tests were not run.
- VERIFIED: The balance-proof 400 was caused by deployed v41 rejecting the new `balancePaymentMethod` request field. After explicit approval, deployed the matching function-only update; Supabase CLI lists `make-server-ace761ff` ACTIVE at v42. No payment proof was resubmitted and no customer order data was changed. Authenticated submission is not yet confirmed.
- Latest balance-receipt uploader source: typecheck/build/diff checks passed. Browser page inspection confirmed an explicit “Choose receipt image” button and “No receipt selected” status; no receipt was selected or submitted.
- Latest pending-verification UI: typecheck/build/diff checks passed. Browser inspection confirmed the status card shows submitted amount, payment method, filename, and that the balance remains due until Staff verifies it. No data or payment status changed.
- SOURCE UPDATED: The seven-step customer order tracker now uses seven columns on wide screens, four columns at narrower widths, and two columns on very narrow screens with the final step centered. Typecheck, build, and diff checks passed. Browser visual verification was unavailable because the open local page was Admin Orders and did not render the tracker; no order data changed and nothing was deployed.
- SOURCE UPDATED: Staff/Admin order details now show the original payment method beside the downpayment receipt label, matching the balance receipt. Typecheck, build, and diff checks passed; browser inspection confirmed the GCash label. No payment data changed and nothing was deployed.
- Edge Function Deno validation: not run locally; Deno CLI is unavailable.
- Vite bundle warning: NEEDS IMPROVEMENT (bundle exceeds 500 kB threshold).
- Automated application test suite: PENDING; repository scripts are mainly isolated relational backend tests.

## Backend and Deployment Status

- Frontend build: VERIFIED.
- KV Edge Function source: VERIFIED.
- Relational Edge Function source: VERIFIED behind guarded runtime configuration.
- Live Supabase deployment: VERIFIED — `make-server-ace761ff` active at version 42 in the connected project. The function-only v42 update was explicitly approved; CLI labels the project `production`, though the user confirmed it is isolated testing.
- Order workflow deployment: v40 routes and subject support are deployed; `/health` returned 200 and a read-only unauthenticated message-route probe returned 401 as expected. No database migration was applied. The matching frontend subject controls still need release.
- Notification routes were deployed in Edge Function v41 and remain in v42. Authenticated behavior remains untested; do not treat the unauthenticated 401 probes as end-to-end verification.
- Partial-downpayment, remaining-balance method selection, and COD cash-collection changes are deployed in v42. No database migration was needed. Authenticated balance submission and COD workflow are not integration-tested; the optional relational backend has no matching payment/COD implementation.
- Reference-image endpoint responds from the production function; a request using only the public anon token returned 401 `Authentication required.`, confirming route reachability without a signed-in customer session.
- Product-media public and order-reference-images private buckets verified in production. Payment-proofs bucket remains private.
- Static frontend hosting deployment was not attempted; local app must reload/retry and the frontend release remains outstanding.
- Gemini service: LIVE REQUEST VERIFIED; production Gemini returned a response. Remaining concern is whether the aggregate data for the selected range is correctly showing zero.

## Database Migration Status

The connected production database has the KV table but no relational `products`, `orders`, `cart_items`, `order_items`, or `profiles` tables. Storage migrations `20261230000000` and `20261230000200` were applied directly and marked applied in migration history. `20261230000100_add_product_media_metadata.sql` and the older historical migrations remain pending; do not run a full `db push` against production without reviewing/reconciling the absent migration history and schema first.

## Recent Changes

- Session 52 added a customer existing-order picker and shared profile notification inbox for incoming messages and customer-facing order status/payment/refund updates. KV per-account/per-order read cursors and authenticated summary/read routes were deployed in v41 with explicit approval; unauthenticated route probes returned expected 401. Typecheck/build/diff checks passed; no migration was performed.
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
- Session 22 reorganized product customization into a guided three-step layout, decoupled flavor selection from images/cart photos, and added four public product-media slots with Staff/Admin-authorized JPG/PNG/GIF/MP4 uploads. Added bucket and relational metadata migrations; production deployment/migration and authenticated upload remain pending.

## Discrepancies Between Historical Audit and Verified Code

- Customer chatbot keeps local rules for known FAQs and optionally uses Gemini for public menu/FAQ questions after customer opt-in; it is restricted to authenticated CUSTOMER accounts and separate from Admin analytics.
- Admin analytics sends allowlisted aggregate data to Gemini in source and production; live provider response remains unverified.
- Staff management and audit routes are present in the KV backend. Relational staff support should not be assumed complete.
- CSV and printable reporting UI source exists, but browser verification was not performed.
- The historical “typecheck/build/health/browser loaded” results are baseline evidence only, not a live current-state check.
- Guest checkout's KV API and token-tracking route are deployed and synthetically verified in Session 44. Guest payment-proof upload, durable rate-limit threshold, and the test-flag browser flow still need verification.

## Tasks Addressed Next

1. Reconfirm the intended Supabase target before any remote operation: the user describes `pvdkydzahahzqtdlpvoc` as isolated testing, but the CLI currently labels it `production`.
2. Verify guest checkout from the local frontend with `VITE_EATS_RIA_GUEST_CHECKOUT_TESTING=true`; do not deploy the static frontend without explicit approval.
3. Test an online-payment guest order with synthetic payment proof and verify the Staff/Admin private proof-view path.
4. Exercise durable guest checkout rate limiting and clarify expired guest tracking behavior.
5. Continue browser smoke tests for storefront, admin, staff, and mobile layouts.
6. Before deploying the new KV order-workflow code, reconfirm the connected project and obtain explicit deployment approval. Run Deno validation and an authenticated test covering customer/guest, Staff, and Admin permissions and payment/refund transitions.
7. Validate Session 52 notification read-state behavior and customer/Staff/Admin inbox navigation with authenticated test accounts. The backend is v41; do not deploy/publish further changes without confirming the target and obtaining explicit approval.

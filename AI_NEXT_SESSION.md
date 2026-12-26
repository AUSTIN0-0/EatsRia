# EATS Ria Next-Session Handoff

## Accomplished in the Previous Session

- Inspected repository structure, source, migrations, Edge Function routes, Git history, and working tree.
- Created the persistent AI project memory system.
- Verified dependencies with `npm ci`.
- Passed `npm run typecheck`.
- Passed `npm run build`.
- Added no application code changes or database migration changes.

## Work in Progress at Session End

- Live verification of deployment and backend health.
- Live verification of database and relational mode.
- Browser and role-based validation.

## Last Verified Working State

- Branch: `agents/attachment-text-processing`
- Git working tree: clean after dependency installation.
- TypeScript typecheck: PASS.
- Vite production build: PASS.
- Build warning: generated JavaScript chunk is larger than 500 kB.
- No live Supabase, Ollama, browser, or relational test state was verified.

## Remaining Work

1. Check the live Supabase function URL for `.../make-server-ace761ff/health`.
2. Confirm the deployed function and migrations match repository source.
3. Confirm whether the Edge Function runtime has relational mode enabled.
4. Verify customer, staff, and administrator login and backend profile loading.
5. Verify staff account management and audit events.
6. Verify Ollama configuration and analytics response.
7. Run `supabase/testing` scripts only against an isolated testing project.
8. Run browser smoke tests across desktop, tablet, and mobile widths.
9. Deploy and test the Staff payment-confirmation route.
10. Sign in with a Staff account and verify product/category saves.
11. Verify that Staff no longer receives `/admin/customers` 403 requests.
12. Sign in as Staff and verify the header/avatar uses the Staff profile instead of the Admin photo.
13. Verify Staff Account Settings can save name, contact, photo, and password.
14. Verify Staff product filters and card editor in a signed-in browser; test save/remove against an approved backend.
15. Check wrapped category filters and count badges at desktop and mobile widths.
16. Verify long product-card titles wrap cleanly at narrow widths.
17. Verify a real Staff sign-out creates a visible logout row, and disable/delete account actions show the matching status badge in the audit trail.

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
- The public chatbot is rule-based; only the admin analytics chat is Ollama-backed.
- Staff support is strongest in the KV implementation and needs live/relational verification.
- Preserve historical order snapshots and private payment-proof handling.
- Guest checkout requires isolated backend testing before production assumptions.

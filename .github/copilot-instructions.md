# GitHub Copilot Instructions for EATS Ria

## Project Memory

Before making any change:

1. Read `AI_PROJECT_CONTEXT.md`.
2. Read `AI_CURRENT_STATE.md`.
3. Read `AI_NEXT_SESSION.md`.
4. Read relevant earlier entries in `AI_SESSION_HISTORY.md`.
5. Inspect the relevant source files and Git working tree.

## Development Rules

- Preserve the existing React/Vite/Supabase architecture, business logic, and visual design.
- Avoid unnecessary rewrites or architectural changes.
- Never assume an undocumented feature, table, endpoint, migration, environment variable, or secret exists or works.
- Verify implementation evidence in source and live behavior before marking work complete.
- Follow existing naming, state management, Hono route, and SQL migration conventions.
- Use `src/lib/backend.ts` and `apiRequest` for browser-to-Edge-Function calls.
- Keep service-role operations in the Supabase Edge Function, never in browser source.
- Never expose Supabase service-role keys, API secrets, passwords, or private credentials in code or documentation.
- Maintain role separation and server-side authorization for admin and staff operations.
- Preserve customer data, historical order snapshots, payment proof privacy, and account status synchronization.
- Do not perform destructive database operations or cut over to relational mode without explicit approval.
- Do not enable relational mode on the known production project.

## Verification

Before finishing an implementation or fix:

- Run `npm run typecheck`.
- Run `npm run build`.
- Run the smallest relevant existing test or validation script.
- Perform live verification only with approved credentials and isolated systems.
- Record every failed or incomplete verification instead of claiming success.

## Documentation Maintenance

After implementing, fixing, migrating, or modifying the project, update all relevant project memory files:

- `AI_PROJECT_CONTEXT.md` for architecture, business rules, API, or technology changes.
- `AI_SESSION_HISTORY.md` with chronological session details and actual changes.
- `AI_CURRENT_STATE.md` with verified current status and remaining work.
- `AI_NEXT_SESSION.md` with the next tasks and handoff instructions.

Do not overwrite earlier session history. Clearly distinguish verified implementation from historical reports or unverified deployment state.

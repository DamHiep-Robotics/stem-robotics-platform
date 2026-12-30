# Phase 1 Implementation Plan — Foundation & Identity

**Status:** Scaffold in progress (2026-12-28)  
**Baseline:** `docs/` (`v2.0-baseline`) and `docs/adr/` (`ADR-001` through `ADR-006`).

## 1. Environment Check & Prerequisites
- Current local environment detected:
  - `node`: `v27.0.0-alpha.0.4.0` (**Recommendation:** switch to **Node 22 LTS** before installing Next.js / Expo / native dependencies for full compatibility)
  - `npm`: `12.2.3` (using **npm workspaces** — no `pnpm` required)
  - `git`: `2.56.1.windows.2` (repository not yet initialized via `git init`)
  - `docker` / `supabase CLI`: not installed yet (needed to run local PostgreSQL/PostGIS RLS tests, or connect to an isolated Staging Supabase project in `ap-southeast-1`)

## 2. Deliverables Included in This Scaffold
1. **Archive legacy v1.0-draft duplicates:** Moved (not deleted) `MASTER_SPECIFICATION.md` and `STEM_ROBOTICS_MASTER_SPECIFICATION.md` into `docs/archive/v1.0-draft/`.
2. **Monorepo foundation (npm workspaces):** `package.json`, `tsconfig.base.json`, `.gitignore`, `.editorconfig`, `.env.example`, `.github/workflows/ci.yml`.
3. **Shared packages (`packages/*`):**
   - `@stem/types`: Domain enums, scopes, parity payloads, error envelope, Realtime event contract.
   - `@stem/validation`: Zod schemas shared across API, Web, and Mobile.
   - `@stem/business-rules`: Pure helpers (`bigint` VND, union-within-scope RBAC + anti-lockout, report compliance 12h/24h tiers + 1h reminders, semver `426` version check, CSV formula sanitizer).
   - `@stem/design-tokens`: Shared brand/status/spacing/typography tokens (label + tone, never color alone).
   - `@stem/api-client`: Typed `/v1` client SDK with `X-Client-Platform`, `X-App-Version`, `X-Request-Id`, `Idempotency-Key`, `409 Conflict` & `426 Upgrade Required` handling.
4. **Application scaffolds (`apps/*`):**
   - `apps/api`: Hono modular monolith (`/v1/health/live`, `/v1/health/ready`, `/v1/app/version-policy`, auth/permission middleware skeleton, R2 Storage Adapter interface, PII-safe Realtime publisher).
   - `apps/admin-web`: Next.js App Router scaffold (thin client, no business mutations in Server Actions).
   - `apps/public-web`: Next.js App Router scaffold (SEO public site).
   - `apps/mobile`: Expo Router scaffold with **Role-Adaptive 5-Tab Shell** (`Home`, `Schedule`, `Attendance`, `Inbox`, `More`) matching Web semantic routes.
5. **Database foundation migration files (NOT executed against any remote DB):**
   - `supabase/migrations/20261228000100_foundation_extensions_and_helpers.sql`
   - `supabase/migrations/20261228000200_foundation_org_iam_rbac.sql`
   - `supabase/seed/001_seed_presets.sql`
6. **Automated unit tests:** Covering `@stem/business-rules`, `@stem/validation`, and `apps/api` baseline routes/middleware.

## 3. Remaining Tasks to Complete Full Phase 1 (Next Steps)
1. **Install Node 22 LTS** & initialize Git (`git init`, initial commit).
2. **Choose vendor bindings** from `docs/OPEN_DECISIONS.md` §C: `apps/api` host (`Fly.io`/`Cloud Run`/`Railway` in Singapore), email provider, Sentry DSN, Turnstile site/secret keys.
3. **Provision isolated Local/Staging Supabase (`ap-southeast-1`)** + **Cloudflare R2 buckets** (`public-cms`, `private-ops`), apply the 2 foundation migrations + seed presets, and run **real PostgreSQL RLS integration tests**.
4. **Wire live Supabase Auth JWT verification + P0 MFA enforcement** into `apps/api/src/middleware/auth.ts` and implement `/v1/me`, `/v1/me/permissions`, `/v1/me/sessions`, `/v1/roles`, `/v1/employees`.
5. **Install full Next.js / Expo dependencies** in `apps/admin-web`, `apps/public-web`, `apps/mobile` and build the login/MFA/device-session vertical slice with Playwright & Maestro parity tests.

## 4. Phase 1 Exit Criteria
- [ ] Typecheck, lint, unit tests, and OpenAPI drift check pass in CI.
- [ ] RLS default-deny tests pass against real PostgreSQL roles (all 6 presets + deactivated user + cross-branch isolation).
- [ ] P0 MFA enforced for `Super Admin`, `permission.manage`, `role.assign`, `payroll.approve`, `payroll.lock`.
- [ ] Anti-lockout blocks removing `permission.manage` from the last active `Super Admin`.
- [ ] Web & Mobile both sign in, inspect sessions, revoke devices, handle `426 Upgrade Required`, and render permission-filtered 5-tab/sidebar navigation.

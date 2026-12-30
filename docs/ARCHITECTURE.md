# System Architecture (v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). References: `ADR-001` through `ADR-006`.

## 1. Architectural style
**Modular Monolith with a Single Shared Backend API (`apps/api`)** backed by **Supabase** (Auth, PostgreSQL + PostGIS + RLS, Realtime) and **Cloudflare R2** (heavy files/media/exports). Designed for 20–50 employees with clean module boundaries to scale without premature microservices.

```mermaid
flowchart TB
    subgraph Clients["Client Surfaces"]
        PW["apps/public-web (Next.js SSR/SEO)"]
        AW["apps/admin-web (Next.js App Router)"]
        MA["apps/mobile (React Native + Expo — 100% Parity)"]
    end

    subgraph Shared["Shared Packages"]
        PT["packages/types"]
        PV["packages/validation (Zod)"]
        PB["packages/business-rules (pure helpers)"]
        PC["packages/api-client (OpenAPI SDK)"]
        PD["packages/design-tokens"]
    end

    subgraph API["apps/api — Single Backend API Layer (/v1)"]
        GW["JWT Verify · Dynamic RBAC/Scope · Rate Limit · Idempotency · App Version Check"]
        MOD["Domain Modules (IAM, Org, HR, Edu, Schedule, Leave, Training, Attendance, Timesheet, Payroll, CMS, Leads, Assets P1, Reports, Audit)"]
        JOB["Background Worker (Report reminders 11h/23h, Missing Check-out flags, Notifications, Exports)"]
    end

    subgraph Infra["Managed Infrastructure (ap-southeast-1 Singapore)"]
        SA["Supabase Auth (JWT + P0 Privileged MFA + Revocation)"]
        PG["PostgreSQL + PostGIS + RLS (User JWT Context)"]
        RT["Supabase Realtime (Private Broadcast Events)"]
        R2["Cloudflare R2 (Private/Public Buckets via Signed URLs)"]
    end

    PW -->|"Public GET / Lead POST"| GW
    AW -->|"HTTPS + HttpOnly Cookie/JWT"| GW
    MA -->|"HTTPS + SecureStore JWT"| GW
    AW -.-> PC
    MA -.-> PC
    PC --> PT
    PC --> PV
    GW --> MOD --> PG
    MOD --> SA
    MOD --> RT
    MOD --> R2
    JOB --> PG
    JOB --> R2
    AW -.->|"Event ID invalidation"| RT
    MA -.->|"Event ID invalidation"| RT
```

## 2. Applications
### Public web (`apps/public-web`)
- Next.js (App Router) + TypeScript, SSR/ISR indexable SEO pages, WCAG 2.2 AA patterns.
- Reads only published CMS data and `cms_team_profiles` (never raw `employees`).
- Submits public forms through `apps/api` (`POST /v1/public/leads`) with Turnstile/CAPTCHA, rate limiting, and explicit consent checkboxes.

### Admin web (`apps/admin-web`)
- Next.js (App Router) + TypeScript, authenticated routes matching Mobile semantic paths.
- **Hard rule:** No business logic or DB mutations inside Next.js Server Actions/Route Handlers (thin session cookie proxy / cache revalidation only).
- Supports Web GPS check-in/out via Browser Geolocation API (Option 3A: low accuracy or missing GPS routes to `Pending Review`).

### Native mobile (`apps/mobile`)
- React Native + Expo (Expo Router) + TypeScript, **100% Feature Parity** with `apps/admin-web`.
- Role-Adaptive **5 Bottom Tabs** (`Home`, `Schedule`, `Attendance`, `Inbox/Approvals`, `More/Management`).
- BYOD support with `expo-secure-store` and optional local biometric unlock (does not replace server MFA).
- In-app WebView for CMS public draft previews using short-lived preview tokens.
- Offline boundary: read-only cache of current week's schedule + local teaching report draft; **no** offline auto-approved attendance.
- Force/soft update support via `GET /v1/app/version-policy` and `426 Upgrade Required`.

### Backend API (`apps/api`)
- Node.js + TypeScript (Hono or Fastify), versioned `/v1/...`, OpenAPI 3.1 generated from Zod schemas.
- Owns **all** business rules, transactions, authorization checks, storage signed URLs, image compression + EXIF GPS stripping, CSV formula sanitization, PDF/XLSX/CSV/ICS export generation, scheduled jobs, and Realtime event emission.

## 3. Infrastructure & Storage (`ap-southeast-1` Singapore)
- **Supabase:** Auth, PostgreSQL (+ PostGIS `geography(Point, 4326)`), RLS, Realtime.
- **Cloudflare R2 (via Storage Adapter in `apps/api`):** Primary store for student attendance photos, robotics project media, teaching report attachments, HR documents, and temporary generated exports (`$0` egress fees).
  - Private buckets accessed only via short-lived signed URLs after server authorization.
  - All uploaded images compressed (WebP/JPEG) and stripped of EXIF GPS metadata.
  - Optional **Google Drive / OneDrive** integration (P1/P2) strictly for encrypted backup/long-term archive — never primary DB or live app media serving.
- **Data residency note:** Hosting in `ap-southeast-1` requires Vietnamese legal advisor review for cross-border personal/children data disclosures.

## 4. Logical modules
1. Identity, dynamic RBAC & MFA (`iam`)
2. Organization, branches, shared locations & policies (`org`)
3. Employees, private HR profiles, skills & documents (`hr`)
4. Courses, lessons, classes, students, guardians, consents, attendance & learning logs (`edu`)
5. Availability, batch approvals, scheduling, recurrence & shift swaps/quotas (`scheduling`)
6. Leave requests & session impacts (`leave`)
7. Internal training (`training`)
8. Staff GPS/QR attendance, evidence snapshots & exceptions (`attendance`)
9. Report compliance, reminders & penalty waivers (`compliance`)
10. Timesheets, disputes & hybrid payroll/payslips (`payroll`)
11. CMS, media library, public team profiles & Leads/CRM (`cms`, `crm`)
12. Assets / Robotics equipment (`assets` — P1)
13. Notifications, reports, exports & immutable audit logs (`platform`)

## 5. Multi-branch isolation & Dual-Layer Authz
- Single-Organization, Multi-Branch model retaining `organization_id` on all organization-owned and child records.
- `branch_id` recorded on work-location entities (`teaching_sessions`, `attendance_records`, `timesheet_entries`, `payroll_item_lines`, `student_attendance`, `leads`) for scoped RLS and accurate branch cost allocation.
- Shared partner schools modeled via `branch_locations`.
- **Dual-Layer Authorization:** `apps/api` checks `(permission_key, scope)` and passes user JWT claims into PostgreSQL so RLS enforces defense-in-depth. `service_role` is strictly isolated to narrow internal system tasks (Auth invite/ban, background workers) after explicit authz checks.
- Deactivated users blocked immediately via `is_active_user()` in API/RLS + Auth session revocation + Realtime disconnect.

## 6. Sync, Realtime & Concurrency
- **TanStack Query** shared cache key conventions across Web & Mobile.
- **Supabase Realtime private broadcast channels** emit lightweight events only (`{ entity, id, version, action }`) — never salaries, GPS coordinates, or PII. Clients refetch through `apps/api`.
- **Optimistic locking (`version` / `expected_version`):** Concurrent edits across Web & Mobile return `409 Conflict`.
- **Idempotency (`Idempotency-Key`):** Persisted in `idempotency_keys` for attendance, scheduling batches, timesheets, payroll runs/calculations, leads, and bulk saves.
- **Deep linking parity:** Matching semantic routes across Next.js App Router and Expo Router.

## 7. Critical server-side transactional boundaries
- Role/permission changes (step-up auth + anti-lockout + `permission_version` bump + audit).
- Availability batch approvals (`availability_review_batches`).
- Schedule assignment/publish & 2-step shift swap execution (`employee_busy_slots` + `pg_advisory_xact_lock`).
- Attendance check-in/out (PostGIS geodesic distance + policy/geofence snapshot).
- Report compliance tier evaluation, 11h/23h reminder dispatch, and waivers.
- Timesheet close, dispute resolution, payroll calculation (`payroll_run_inputs`), approval, DB-locked immutability, adjustment runs, and payslip release.

## 8. Environments, CI/CD & Observability
- Isolated Local, Staging (synthetic/anonymized data only), and Production environments.
- Web deployed on Vercel (or equivalent); `apps/api` on Fly.io / Cloud Run / Railway (`ap-southeast-1`); Mobile built/released via Expo EAS.
- CI gates: lint, typecheck, unit/integration/RLS tests, OpenAPI drift check, payroll golden fixtures, secret scanning, and Web↔Mobile E2E parity tests.
- Structured JSON logs with `request_id`, `/health/live` & `/health/ready`, centralized error tracking with **PII scrubbing**.

## 9. Monorepo structure (v2)
- `apps/api`
- `apps/public-web`
- `apps/admin-web`
- `apps/mobile`
- `packages/types`
- `packages/validation`
- `packages/business-rules`
- `packages/api-client`
- `packages/design-tokens`
- `supabase/migrations` & `supabase/seed`
- `docs/` & `docs/adr/`
- `tests/`

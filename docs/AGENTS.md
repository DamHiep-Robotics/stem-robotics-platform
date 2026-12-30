# Google Antigravity Agent Instructions (v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). Treat `docs/` and `docs/adr/` as the **Single Source of Truth**.

## 1. Mandatory Rules & Source of Truth
Before writing any code or migrations:
1. Read `docs/ARCHITECTURE.md`, `docs/ROLE_PERMISSION_MATRIX.md`, `docs/DATABASE_SCHEMA.md`, `docs/ATTENDANCE_PAYROLL_RULES.md`, `docs/API_CONTRACT.md`, `docs/OPEN_DECISIONS.md`, and relevant files in `docs/adr/`.
2. Do **not** invent unconfirmed policy values (thresholds, tax/insurance formulas, wage rates, legal terms).
3. Do **not** rely on legacy v1.0 duplicated root files (`MASTER_SPECIFICATION.md`, `STEM_ROBOTICS_MASTER_SPECIFICATION.md`) over `docs/` v2.0-baseline.

## 2. Non-Negotiable Architecture Rules
- **100% Web–Mobile Feature Parity:** Every internal vertical slice **must** deliver `apps/api` + `apps/admin-web` + `apps/mobile` + parity tests together. Never defer manager/admin/payroll/reporting features on Mobile.
- **Single Backend API (`apps/api`):** Modular monolith TypeScript API (`/v1` OpenAPI 3.1). **Never** place business logic or DB mutations inside Next.js Server Actions/Route Handlers. Web & Mobile consume `packages/api-client` only — no direct client writes to Supabase PostgREST.
- **Dynamic RBAC:** Check **`(permission_key, scope)`** everywhere — **never** role names (`if role === 'HR'`). Preserve all 5 guardrails (anti-lockout, sensitive warnings, step-up auth + audit, live `permission_version` sync, configurable SoD). Enforce P0 MFA for privileged permissions.
- **Availability Immutability by Managers:** Never create an endpoint or permission allowing managers to edit employee availability.
- **Database Integrity:** `organization_id` on all child tables; `branch_id` for branch scope/cost allocation; `bigint` VND; `duration_minutes` integer; PostGIS `geography(Point,4326)`; explicit nullable FKs (no free polymorphic strings); `expected_version` (`409 Conflict`); `Idempotency-Key`; `REVOKE UPDATE/DELETE` + DB triggers on immutable logs & locked payroll; `search_path = ''` on `SECURITY DEFINER`.
- **Storage & Privacy:** Heavy files/media/exports go to **Cloudflare R2** via `apps/api` Storage Adapter (private buckets + short-lived signed URLs + image compression + **EXIF GPS stripping**). Enforce `guardian_consents.media_public` before public media reuse. Foreground-only GPS (no continuous tracking).
- **Financial Safety:** Flexible accounting tax/insurance lines (never hardcode VN PIT/SI/HI/UI). Separate `payroll_runs.locked_at` from `payslips.released_at`. Sanitize CSV/Excel formula injection. Log all sensitive exports in `data_export_logs`.
- **Realtime Hygiene:** Broadcast lightweight IDs/versions only on private channels — never salaries, GPS coordinates, or PII.

## 3. Recommended Implementation Sequence (Vertical Slices)
1. **Scaffold & CI:** Monorepo (`apps/api`, `public-web`, `admin-web`, `mobile`, `packages/*`), lint, typecheck, OpenAPI codegen, secret scan, Local/Staging/Prod (`ap-southeast-1`).
2. **Database & Identity Foundation:** Core schema, PostGIS, `is_active_user()`, dynamic RBAC + guardrails, P0 MFA, device session revocation, `app_version_policies` (`426`), Role-Adaptive Mobile 5-tab + Web shell.
3. **Org, Branches, Locations, HR & Policies:** `branch_locations`, employees, `employee_private_profiles`, skills, R2 documents, dynamic policy screens.
4. **Education, Guardians, Consents & 3-Mode Student Attendance:** Courses/lessons/staffing, classes, students/guardians/consents, `headcount_only` / `roster_checklist` / `roster_with_photo`, learning logs flag.
5. **Availability, Scheduling, Swaps & Leave:** Employee-only availability edits + 5-scope batch approvals, recurring sessions, `employee_busy_slots`, 2-step swaps + quotas, leave requests & session impacts.
6. **Staff Attendance, Training & Report Compliance:** Mobile/Web GPS (3A), immutable snapshots, `Missing Check-out` job, online training, shared teaching reports + learning logs + 11h/23h reminders + 12h/24h compliance tiers & waivers.
7. **Timesheets, Disputes & Hybrid Payroll:** Timesheets with `branch_id`, `timesheet_disputes`, hybrid pay rules, `payroll_run_inputs`, flexible tax/insurance lines, lock/immutability/adjustments, separate `payslips` release, R2 exports.
8. **Public Web, CMS, Leads/CRM, Reports & Hardening:** SEO public site, structured JSON CMS + Mobile preview WebView, `lead_activities`, dashboards/reports, audit viewer, *(P1) Assets*, PII scrubbing, backup/restore drill, parity E2E & pilot run.

## 4. Definition of Done (Per Slice)
- Acceptance criteria & **Web + Mobile Parity** met.
- Typecheck, lint, OpenAPI drift check, unit/integration/RLS/parity tests pass.
- All UX states handled (loading, empty, error, denied, offline, pending review, `409` conflict).
- No secrets/PII in client bundles or error monitoring; audit logs written for sensitive mutations.
- Docs updated; migration rollback notes included.

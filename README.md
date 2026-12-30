# STEM Robotics Management Platform
## Official project specification package

Version: 2.0-baseline  
Date: 2026-12-23  
Status: Architecture & specification baseline approved — ready for Phase 1 scaffold (see `docs/OPEN_DECISIONS.md` for operational/vendor/legal items before production)

### Purpose
A multi-branch STEM Robotics center platform combining:
1. Public marketing website (`apps/public-web`).
2. Admin web application (`apps/admin-web`).
3. Native mobile application (`apps/mobile`) with **100% Feature Parity** for all internal modules and roles.
4. Single shared backend API (`apps/api`, `/v1` OpenAPI 3.1) + Supabase (Auth, PostgreSQL + PostGIS + RLS, Realtime) + Cloudflare R2 (heavy media/exports).

### Confirmed operating decisions (v2.0)
- Single-Organization, Multiple Branches with shared partner schools (`branch_locations`).
- Expected workforce: 20–50 employees (modular monolith designed to scale cleanly).
- **100% Web–Mobile Feature Parity** across all internal modules & roles (5-tab Role-Adaptive Mobile shell).
- **Dynamic Configurable RBAC** (6 initial roles are editable seed presets; 5 hard guardrails; P0 MFA for privileged roles).
- Availability owned/edited **only by staff**; managers Approve/Reject via 5 batch scopes.
- 2-step shift swaps (available + privacy-safe unavailable suggestions) with configurable adjustment quotas.
- 3 student attendance modes (`headcount_only`, `roster_checklist`, `roster_with_photo`), guardians/consents, leave requests (P0), Assets (P1).
- Pre-planned lessons + shared teaching reports (no manual `topics_covered`) + optional student learning logs + configurable 12h/50% & 24h/100% tiers with 1h prior reminders.
- Attendance uses GPS (Mobile native + Web Browser Geolocation 3A) with immutable geofence snapshots, auto `Missing Check-out` flag, and manual exception review; online training skips GPS.
- Hybrid payroll (`monthly`, `hourly`, `per_session`, allowances/over-quota/weekend call-in), flexible accountant tax/insurance lines, branch cost allocation, timesheet disputes, immutable `Locked` runs, and separate `Released` payslips.

### Documents (Single Source of Truth: `docs/` + `docs/adr/`)
- `docs/PROJECT_OVERVIEW.md`: vision, scope, parity boundary, principles.
- `docs/SRS.md`: functional & non-functional requirements (v2.0).
- `docs/ARCHITECTURE.md`: modular monolith `apps/api` + Supabase + Cloudflare R2.
- `docs/ROLE_PERMISSION_MATRIX.md`: dynamic RBAC, guardrails, MFA, 6 seed presets.
- `docs/WORKFLOWS.md`: 13 core operational workflows.
- `docs/DATABASE_SCHEMA.md`: logical schema v2.0 (PostGIS, `bigint` VND, immutability).
- `docs/ATTENDANCE_PAYROLL_RULES.md`: attendance, compliance tiers, swap quotas & hybrid payroll.
- `docs/API_CONTRACT.md`: `/v1` OpenAPI service boundaries.
- `docs/UI_UX_GUIDELINES.md`: Web/Mobile navigation & 100% parity adaptation patterns.
- `docs/TEST_PLAN.md`: test layers, parity E2E & release gates.
- `docs/AGENTS.md`: instructions & implementation sequence for coding agents.
- `docs/OPEN_DECISIONS.md`: remaining operational thresholds, vendor choices & legal reviews.
- `docs/DECISIONS_AND_UPDATES_V2.md`: decision log from review resolution (Issues 1–7).
- `docs/adr/`: ADR-001 through ADR-006.

> **Note:** Legacy `v1.0-draft` root files (`MASTER_SPECIFICATION.md`, `STEM_ROBOTICS_MASTER_SPECIFICATION.md`) have been safely archived in `docs/archive/v1.0-draft/`. Treat `docs/` and `docs/adr/` as authoritative.

### How to use with Google Antigravity
1. Open the repository in Google Antigravity IDE.
2. Read `docs/AGENTS.md` and all documents in `docs/` + `docs/adr/`.
3. Confirm remaining vendor/operational parameters in `docs/OPEN_DECISIONS.md` as needed.
4. Implement one vertical slice at a time (`apps/api` + `apps/admin-web` + `apps/mobile` + tests), never deferring Mobile parity.

### Important status note
This is an approved architectural baseline specification, not a legally reviewed payroll policy or final database migration. Items in `docs/OPEN_DECISIONS.md` (operational parameters, vendor picks, and Vietnamese legal/accounting sign-off) must be confirmed before production launch.

# Project Overview (v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). See `docs/adr/` and `docs/DECISIONS_AND_UPDATES_V2.md` for full decision history.

## 1. Product vision
Build a reliable operating platform for a STEM Robotics education organization. It supports public discovery and lead generation while coordinating multi-branch operations, teaching staff, classes, students, schedules, attendance, training, leave, timesheets, payroll, CMS, CRM, and (P1) robotics equipment assets — with **100% Web–Mobile Feature Parity** for all internal roles.

## 2. Product surfaces
### Public website (`apps/public-web`)
- Unauthenticated marketing & discovery site (Next.js SSR/SEO).
- Introduces the center, teaching philosophy, facilities, courses, events, achievements, projects (consent-checked media only), curated teaching team (`cms_team_profiles`), and contact info.
- Supports inquiry, trial-class, workshop, and consultation requests with spam protection and consent checkboxes.

### Admin web (`apps/admin-web`)
- Authenticated desktop-first management workspace for all 6 initial roles (and any custom roles created later).
- Enforces dynamic RBAC + scope (`own`, `assigned_class`, `branch`, `org`).
- Supports **all** internal operations including employee records, branches/shared partner schools, courses/classes/students/guardians/consents, 3 student attendance modes, teaching reports & student learning logs, availability batch approval, scheduling, shift swaps with quotas, leave requests, GPS attendance (Browser Geolocation API → `Pending Review` on low accuracy/missing GPS), training, timesheets & disputes, hybrid payroll/locking/payslip release, CMS, Leads/CRM, (P1) Assets, reports, and audit logs.

### Native mobile app (`apps/mobile`)
- Authenticated touch-first application (Android & iOS, React Native + Expo) with **100% Feature Parity** with `apps/admin-web` across **all roles**.
- Uses a **Role-Adaptive 5-Tab Shell** (`Home`, `Schedule`, `Attendance`, `Inbox/Approvals`, `More/Management`) exposing every authorized admin, HR, approval, payroll, CMS, CRM, reporting, and audit module.
- Includes in-app **draft preview WebView** for Public Website CMS pages.
- Native location/camera/QR capabilities with explicit foreground permission only; supports BYOD and optional local biometric unlock (does not replace server MFA).

## 3. Confirmed operating model
| Decision | Baseline (v2.0) |
|---|---|
| Organization model | Single-Organization, Multi-Branch (retaining `organization_id` for future extensibility) |
| Workforce | 20–50 employees (architected to scale cleanly to hundreds) |
| Web–Mobile Parity | **100% Feature Parity** across all internal modules & all roles |
| Backend API | Single Modular Monolith API (`apps/api`, `/v1` OpenAPI) + Supabase (Auth/DB/RLS/Realtime) |
| Storage & Media | Cloudflare R2 (`$0` egress) via `apps/api` signed URLs; optional Drive/OneDrive backup (P1/P2) |
| Partner schools | Shared across multiple branches via `branch_locations` |
| Authorization | Dynamic Configurable RBAC (6 roles = editable seed presets) + 4 scope levels + Guardrails + P0 MFA for privileged roles |
| Availability | Staff own/edit; managers **cannot edit**, only Approve/Reject via 5 batch scopes |
| Shift swaps | 2-step consent (`GV A → GV B consent → Manager approval`) + available/unavailable suggestions + configurable adjustment quota |
| Student attendance | 3 modes per class: `headcount_only`, `roster_checklist`, `roster_with_photo` (P0) |
| Teaching reports & logs | Pre-planned lessons on session; 1 staff submits per class; optional student learning logs per class (`present` students); configurable 12h/50% & 24h/100% penalty tiers + 1h prior reminders |
| Leave management | Dedicated `leave_requests` + session impact tracking (P0) |
| Attendance | GPS evidence (Mobile native + Web Geolocation 3A) + optional QR + auto `Missing Check-out` flag + immutable adjustment audit |
| Payroll | Hybrid (`monthly`, `hourly`, `per_session`, allowances/over-quota/weekend call-in), flexible accounting tax/insurance lines, immutable `Locked` runs, separate `Released` payslips, branch cost allocation, timesheet disputes |
| Assets (Robotics kits) | Fully specified for architectural readiness (**P1**) |

## 4. Product goals
- Eliminate spreadsheet coordination for multi-branch teaching schedules and shift swaps.
- Prevent schedule overlaps across teaching, training, and approved leave.
- Record auditable attendance evidence on both Mobile and Web without continuous tracking.
- Enforce timely, shared class reporting and fair, transparent payroll reconciliation.
- Give managers, HR, admins, teachers, and assistants full capability on **both Web and Mobile**.
- Present an authentic, conversion-oriented public brand with child-data consent discipline.

## 5. Non-goals for Release 1
- Full general-ledger accounting.
- Automated bank transfers.
- Complex tuition billing/collection (unless separately approved).
- Student/parent self-service portal (P2).
- AI automatic assignment without manager approval.
- Facial recognition / biometric attendance.
- Offline attendance that silently self-approves.
- Hardcoded statutory Vietnamese tax/SI/HI/UI formulas prior to formal accounting approval.

## 6. Key product principles
1. One source of truth (`apps/api` + PostgreSQL) for all clients.
2. **100% Feature Parity** between Admin Web and Mobile — adapt UX, never drop capabilities.
3. Permission-key-driven dynamic RBAC with hard anti-lockout and audit guardrails.
4. Branch-aware and consent-aware data model from day one.
5. Auditability, immutability, and reproducible snapshots for attendance and payroll.
6. Configurable operational policies over hardcoded magic numbers.
7. Modular monolith first; avoid premature microservices.

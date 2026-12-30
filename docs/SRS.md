# Software Requirements Specification (SRS v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). References: `ADR-001` through `ADR-006`.  
Priority: **P0** = required for initial production release · **P1** = important follow-up (fully specified) · **P2** = future enhancement.

## 1. Scope & Parity Mandate
The system comprises Public Website (`apps/public-web`), Admin Web (`apps/admin-web`), Native Mobile App (`apps/mobile`), Single Shared Backend API (`apps/api`), Supabase (Auth, PostgreSQL + PostGIS + RLS, Realtime), and Cloudflare R2 (heavy media/exports via signed URLs).

**Mandatory Parity Rule:** Every internal functional requirement below (**FR-IAM** through **FR-REP**, **FR-CMS**, **FR-CRM**, **FR-AST**) **must have 100% Feature Parity** between `apps/admin-web` and `apps/mobile` across all roles.

## 2. Functional Requirements

### 2.1 Identity, Access & Dynamic RBAC
- FR-IAM-001 (P0): Secure sign-in, sign-out, token refresh, and account recovery/password reset.
- FR-IAM-002 (P0): Invite/create accounts (`employees.user_id` nullable pre-activation) and deactivate without deleting history.
- FR-IAM-003 (P0): Dynamic permission-key-driven RBAC with editable roles, custom role creation, multi-role assignments, effective dates, and 4 scope levels (`own`, `assigned_class`, `branch`, `org`).
- FR-IAM-004 (P0): Union-within-scope evaluation & live permission sync (`permission_version` + Realtime refresh).
- FR-IAM-005 (P0): Five hard guardrails: anti-lockout, sensitive-permission warnings, step-up auth + immutable audit on role/permission changes, live invalidation, and configurable SoD (`escalate_to_super_admin` / `break_glass_with_audit`).
- FR-IAM-006 (P0): Dual-layer enforcement in `apps/api` and PostgreSQL RLS; immediate revocation via `is_active_user()` + Auth session revoke.
- FR-IAM-007 (P0): Mandatory MFA (TOTP) for `Super Admin` and holders of `permission.manage`, `role.assign`, `payroll.approve`, `payroll.lock`; optional for other roles.
- FR-IAM-008 (P0): View and revoke active user sessions/devices (`GET/DELETE /v1/me/sessions`).
- FR-IAM-009 (P0): Mobile app version policy check (`426 Upgrade Required` on breaking changes) & immutable `audit_logs`.

### 2.2 Organization, Branches, Shared Locations & Policies
- FR-ORG-001 (P0): Single-organization profile, timezone, currency (`VND`), and global policy settings (`organization_id` retained for future multi-tenant extensibility).
- FR-ORG-002 (P0): Create, update, archive branches.
- FR-ORG-003 (P0): Configure physical work locations (address, PostGIS coordinates, geofence radius, `max_accepted_accuracy_m`, timezone, optional QR flag).
- FR-ORG-004 (P0): Support **shared partner schools** across multiple branches via `branch_locations`.
- FR-ORG-005 (P0): Assign employees to one or more branches with effective dates.
- FR-ORG-006 (P0): Configure dynamic operational policies (attendance, scheduling, report compliance tiers, swap quotas, SoD mode) without hardcoding.
- FR-ORG-007 (P1): Branch-specific holidays and operating hours.

### 2.3 Employee Management & Capabilities
- FR-HR-001 (P0): Maintain employee records, codes, contacts, employment status, start/end dates.
- FR-HR-002 (P0): Separate sensitive HR data (`employee_private_profiles`: ID/CCCD, tax code, bank details, emergency contact) from general teaching profiles.
- FR-HR-003 (P0): Maintain skills, certifications, verification status, and expiry dates.
- FR-HR-004 (P0): Search/filter employees by branch, role, status, and skill.
- FR-HR-005 (P0): Restricted employee documents stored in private Cloudflare R2 accessed via short-lived signed URLs.

### 2.4 Courses, Classes, Students, Guardians & Consents
- FR-EDU-001 (P0): Manage course catalog, versioned curricula, lesson definitions (`course_lessons`), and `course_staffing_requirements`.
- FR-EDU-002 (P0): Create classes linked to course, branch, location, dates, status, `student_attendance_mode`, and `requires_student_learning_log` (defaulted from course, overridable per class).
- FR-EDU-003 (P0): Manage class rosters, student profiles, and assigned teacher/assistant staff.
- FR-EDU-004 (P0): Create single or recurring `teaching_sessions` with planned start/end, branch, location, and pre-planned lesson reference.
- FR-EDU-005 (P0): Manage student guardians (`student_guardians`, `student_guardian_links`) with audited access.
- FR-EDU-006 (P0): Manage granular `guardian_consents` (`data_processing`, `communication`, `media_public`) with revocation tracking and evidence path; block/warn public media reuse lacking `media_public = granted`.
- FR-EDU-007 (P0): Record **student attendance** in 3 configurable modes: `headcount_only`, `roster_checklist`, and `roster_with_photo` (private R2, compressed, EXIF stripped, retention policy). Warn if `requires_student_learning_log = true` with `headcount_only`.
- FR-EDU-008 (P1): Student progress/assessment records and lesson materials/project media.

### 2.5 Teaching Reports & Student Learning Logs
- FR-RPT-001 (P0): Teaching report linked to session with `completion_status`, `notes`, `issues`, and optional `teaching_report_media` (**no manual `topics_covered`** — lesson is pre-planned on session).
- FR-RPT-002 (P0): Shared class completion: **1 assigned staff member** submitting satisfies `UNIQUE(session_id)`.
- FR-RPT-003 (P0): Optional `student_learning_logs` per class (`requires_student_learning_log = true`), required for **`present` students only** (`UNIQUE(session_id, student_id)`, 1 staff submission suffices).
- FR-RPT-004 (P0): Configurable escalating report deadline policy (`report_compliance_policies` / `report_penalty_tiers`): default **12h → 50%**, **24h → 100%** deduction, applied to configured `assignment_role`s.
- FR-RPT-005 (P0): Automated reminder notifications sent **1h prior to each tier** (default 11h and 23h) to assigned teachers when incomplete (deduplicated).
- FR-RPT-006 (P0): Authorized managers can `waive` penalties with mandatory reason and immutable audit log.

### 2.6 Availability, Scheduling, Shift Swaps & Leave
- FR-SCH-001 (P0): Employees exclusively create/edit recurring or date-specific availability. **Managers cannot edit employee availability.**
- FR-SCH-002 (P0): Availability edits enter `pending_review` while keeping previously approved slots active until approved; warn if edit conflicts with assigned sessions.
- FR-SCH-003 (P0): Managers Approve/Reject availability across **5 batch scopes**: `single_entry`, `week`, `month`, `employee_month`, `all_pending_in_scope` (transactional + `availability_review_batches`).
- FR-SCH-004 (P0): Unified conflict detection (`employee_busy_slots` + `pg_advisory_xact_lock`) across teaching sessions, training events, and approved leave, plus staffing requirement warnings.
- FR-SCH-005 (P0): Publish schedules, track employee acknowledgement (`acknowledged_at`), record immutable `schedule_revisions`, support cancellations (with `payroll_treatment`) and make-up sessions (`make_up_of_session_id`).
- FR-SCH-006 (P0): Shift swaps suggest **both available and unavailable candidates** (privacy-safe busy reasons), enforce **2-step flow** (`GV A → GV B consent → Manager approval`), and atomically update assignments.
- FR-SCH-007 (P0): Track/report all staff adjustment counts against configurable **`swap_quota_policies`** (`block_request` | `allow_with_warning` | `allow_with_penalty`, plus audited `exempt_from_quota`).
- FR-SCH-008 (P1): Calendar views (day/week/month/agenda/day-lane) and CSV/ICS schedule export.
- FR-LEV-001 (P0): Leave types and employee `leave_requests` (`draft → submitted → approved | rejected | withdrawn | cancelled`) with SoD enforcement.
- FR-LEV-002 (P0): Approved leave updates `employee_busy_slots` and generates `leave_session_impacts` flagging sessions needing reassignment or cancellation.

### 2.7 Internal Training
- FR-TRN-001 (P0): Create training events with `delivery_mode` (`in_person`, `online`, `hybrid`), facilitator, location (for in-person/hybrid), capacity, and schedule.
- FR-TRN-002 (P0): Register or assign participants; check overlap and capacity.
- FR-TRN-003 (P0): Record attendance (`online` skips GPS — organizer confirmation) and completion.
- FR-TRN-004 (P1): Attach resources/assessments and optionally update `employee_skills`.

### 2.8 Staff Attendance
- FR-ATT-001 (P0): Check in/out on **both Mobile (native foreground GPS) and Web (Browser Geolocation API — Option 3A)** only for eligible assigned sessions/events.
- FR-ATT-002 (P0): Capture `server_timestamp` (authoritative), `client_timestamp` (diagnostic), coordinates, accuracy, platform, optional mock-location risk flag, and `Idempotency-Key`.
- FR-ATT-003 (P0): Server-side PostGIS distance check storing immutable geofence/policy snapshot (`location_lat_snapshot`, `location_lng_snapshot`, `geofence_radius_snapshot_m`, `max_accuracy_snapshot_m`, `computed_distance_m`, `policy_version`).
- FR-ATT-004 (P0): Low accuracy, outside geofence, denied permission, or missing GPS routes to `Pending Review` / `Manual Exception Required` (never auto-approved or auto-absent).
- FR-ATT-005 (P0): Automated background job flags **`Missing Check-out`** (`check_out_at = NULL`, never fabricating timestamps) and routes to review queue.
- FR-ATT-006 (P0): Immutable `attendance_events` separate from `attendance_records`; reviewed adjustments append new records with mandatory reason and SoD.
- FR-ATT-007 (P1): Optional rotating QR confirmation per location.

### 2.9 Timesheets & Hybrid Payroll
- FR-PAY-001 (P0): Hybrid `pay_profiles` & effective-dated `pay_rate_rules` combining **`monthly`**, **`hourly`**, **`per_session`**, and **`allowance/bonus/deduction`** simultaneously per employee.
- FR-PAY-002 (P0): Support `standard_workdays` (e.g., Mon–Fri), `day_type_scope` (weekend/holiday call-in allowance), and `quota_threshold_type` (`monthly_hours` / `monthly_sessions` over-quota allowance).
- FR-PAY-003 (P0): Exact arithmetic: `bigint` VND and `duration_minutes` (integer); explicit rounding policy saved in calculation snapshot.
- FR-PAY-004 (P0): Generate draft timesheets with `branch_id` cost allocation; include compliance & swap-quota items as transparent lines.
- FR-PAY-005 (P0): Employees view draft timesheets and submit **`timesheet_disputes`** before lock; HR/approver reviews with SoD.
- FR-PAY-006 (P0): Typed `payroll_runs` scope (`org` | `branch`) and `payroll_run_inputs` junction preventing double payment of any timesheet entry.
- FR-PAY-007 (P0): Flexible accountant/HR-entered or imported tax, insurance, bonus, and deduction lines (**no hardcoded statutory VN tax/SI/HI/UI formulas**).
- FR-PAY-008 (P0): Lifecycle `Draft → Calculated → In Review → Approved → Locked → Exported` (+ `Returned`, `Cancelled`). DB triggers prevent mutating `Locked` runs; post-lock fixes use `adjustment_run`.
- FR-PAY-009 (P0): Separate **`payslips.released_at`** from `payroll_runs.locked_at`; employees view only released payslips via `payroll.read_own`.
- FR-PAY-010 (P0): Restricted exports (PDF/XLSX/CSV) with formula-injection sanitization, signed R2 URLs, and `data_export_logs`.

### 2.10 Public Website, CMS & Leads/CRM
- FR-WEB-001 (P0): Public pages (Home, About, Courses, Projects/Achievements, News/Events, Teaching Team via `cms_team_profiles`, Contact/Register) with SEO metadata, sitemap, WCAG 2.2 AA patterns.
- FR-WEB-002 (P0): Public inquiry/trial/workshop forms with Turnstile/CAPTCHA, rate limit, idempotency, duplicate check, and consent checkbox.
- FR-CMS-001 (P0): Structured JSON block editor, media library (R2, compressed, EXIF stripped), draft/preview (short-lived token WebView on Mobile), separated `cms.edit` / `cms.publish` workflow, unpublish/archive.
- FR-CRM-001 (P0): Lead assignment, pipeline filtering, `lead_activities` follow-up logs, branch attribution, duplicate handling, and authorized export.

### 2.11 Assets / Robotics Kits (P1)
- FR-AST-001 (P1): Asset categories (`serialized` / `quantity`) and inventory (`assets` with QR codes & `branch_id`).
- FR-AST-002 (P1): Assign/check-out/return linked to class, session, or employee (with QR scan on Mobile/Web).
- FR-AST-003 (P1): Maintenance/damage logs (`asset_maintenance_logs`) and offboarding unreturned-asset checks.

### 2.12 Notifications, Dashboard & Reports
- FR-NOT-001 (P0): In-app notifications synced Realtime across Web/Mobile with unified deep links; Mobile push (Expo Push) and user channel preferences.
- FR-NOT-002 (P1): Email notifications for selected events (retry/dedup).
- FR-REP-001 (P0): Role-scoped dashboard KPIs, branch/org reports (including staff adjustment & report compliance stats), and permission-gated exports logged in `data_export_logs`.

## 3. Non-Functional Requirements
- **NFR-PARITY-001:** 100% Feature Parity between `apps/admin-web` and `apps/mobile` for all internal requirements.
- **NFR-SEC-001:** HTTPS everywhere; no privileged keys in client bundles; P0 MFA for privileged roles.
- **NFR-SEC-002:** Dual-layer authz (`apps/api` + PostgreSQL RLS), `search_path = ''` on `SECURITY DEFINER`, CSV formula-injection sanitization, XSS-safe CMS rendering, Turnstile rate limits on public endpoints.
- **NFR-PRIV-001:** Foreground-only GPS collection on explicit check-in/out; strip EXIF GPS on uploaded images; enforce `guardian_consents` and photo retention schedules; PII scrubbing in error monitoring.
- **NFR-PERF-001:** p95 < 2.5s for standard dashboard/schedule views under 20–50 user workload (Singapore `ap-southeast-1` hosting).
- **NFR-REL-001:** Automated backups, tested restore drill, `Idempotency-Key`, optimistic locking (`version`), `/health/live` & `/health/ready`.
- **NFR-UX-001:** Vietnamese initial UI (localization-ready), clear timezone display, accessible contrast/touch targets, full UX states (loading, empty, error, denied, offline, pending review, conflict `409`).
- **NFR-DATA-001:** UTC `timestamptz`, `bigint` VND, `duration_minutes` integer, PostGIS `geography(Point, 4326)`.
- **NFR-TEST-001:** Automated unit, RLS integration, concurrency, payroll golden fixtures, contract, and Web↔Mobile E2E parity tests before release.

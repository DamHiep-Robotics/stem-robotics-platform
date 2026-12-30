# Test Plan and Acceptance Criteria (v2.0-baseline)

**Status:** Approved baseline (2026-12-23). References: `ADR-001` through `ADR-006`.

## 1. Test Layers
- **Unit tests:** Hybrid payroll math (`bigint` VND, `duration_minutes`, weekend/holiday call-in, over-quota), PostGIS/geofence logic, permission evaluation (union-within-scope), compliance tier calculations, CSV formula sanitization.
- **Integration & DB tests:** Real PostgreSQL + RLS policies, `pg_advisory_xact_lock` / `employee_busy_slots` overlaps, immutable DB triggers (locked payroll, `audit_logs`, `attendance_events`), `idempotency_keys`, optimistic locking (`409 Conflict`).
- **Contract tests:** OpenAPI 3.1 schema sync between `apps/api` and `packages/api-client`.
- **End-to-end & Parity tests:** Web (Playwright) and Mobile (Maestro / Detox) verifying **100% Feature Parity** across all 6 roles.
- **Security tests:** Role escalation, cross-scope privilege leaks, IDOR, deactivated JWT revocation, P0 MFA enforcement, R2 signed URL expiry, EXIF GPS stripping, Turnstile/rate limiting, secret scanning, XSS/CSV injection.
- **Device & Browser tests:** Representative Android/iOS devices (foreground GPS, camera, QR, Share Sheet, Force Update `426`, optional biometric unlock) and desktop browsers (Geolocation API Option 3A).

## 2. Critical Acceptance Scenarios

### Identity, Dynamic RBAC & Guardrails
- `apps/api` and RLS enforce `(permission_key, scope)` with zero role-name checks.
- Editing role permissions updates `permission_version` and reflects live on both Web and Mobile without re-login.
- Anti-lockout blocks removing `permission.manage` or deactivating the last active `Super Admin`.
- Union-within-scope prevents combining Role A's permission with Role B's broader scope.
- `Super Admin` and holders of `permission.manage`, `role.assign`, `payroll.approve`, `payroll.lock` cannot perform privileged actions without MFA (P0).
- Step-up auth + reason + immutable audit required for role/permission mutations.
- Deactivated users fail immediately via `is_active_user()`, Auth revocation, and Realtime disconnect.

### Shared Locations, Availability, Scheduling, Swaps & Leave
- Shared partner schools (`branch_locations`) allow authorized branches to schedule without duplicate locations.
- Managers **cannot edit** employee availability (no API/permission path).
- Editing an approved availability slot keeps the old slot active until the `pending_review` revision is approved.
- All 5 batch approval scopes (`single_entry`, `week`, `month`, `employee_month`, `all_pending_in_scope`) execute atomically and write `availability_review_batches`.
- `employee_busy_slots` prevents overlapping assignments across teaching, training, and approved leave.
- Shift swap candidate list returns both available and unavailable groups with privacy-safe busy reasons.
- Shift swap enforces 2-step flow (`GV A → GV B consent → Manager approval`) and logs `staff_adjustment_logs` against `swap_quota_policies` (block / warn / penalty / audited exempt).
- Approved leave flags `leave_session_impacts` without silently deleting assigned teachers.

### Student Attendance, Reports, Learning Logs & Compliance
- All 3 student attendance modes (`headcount_only`, `roster_checklist`, `roster_with_photo`) work on Web and Mobile; photos stored in private R2 with EXIF GPS stripped.
- Public CMS rejects/warns attaching student media without `guardian_consents.media_public = granted`.
- Teaching report omits manual `topics_covered` and satisfies session completion with **1 assigned staff member** (`UNIQUE(session_id)`).
- Optional `student_learning_logs` checks completion for **`present` students only**.
- Background job sends deduplicated reminders 1h before each tier (11h & 23h) and snapshots 50% (12h) / 100% (24h) deductions to configured `assignment_role`s; audited `waive` overrides penalty.

### Staff Attendance & Training
- Both Mobile native GPS and Web Browser Geolocation (3A) work; low accuracy / outside geofence / missing GPS route to `Pending Review`.
- Immutable geofence/policy snapshot stored at check-in; duplicate `Idempotency-Key` returns stored response.
- Automated job flags `Missing Check-out` with `check_out_at = NULL`.
- `delivery_mode = 'online'` training skips GPS and uses organizer confirmation.
- Reviewer cannot approve own attendance exception (respects `sod_mode`).

### Timesheets & Hybrid Payroll
- Hybrid fixtures (`monthly` Mon–Fri + weekend call-in allowance + over-quota hourly/session + compliance deductions + manual accountant tax/insurance lines) reconcile exactly to `bigint` VND golden outputs.
- `payroll_run_inputs` prevents paying the same `timesheet_entry_id` twice across non-cancelled runs.
- `branch_id` cost allocation totals correctly across multi-branch teaching while producing 1 consolidated payslip per employee.
- `timesheet_disputes` work prior to lock with SoD.
- DB triggers reject `UPDATE`/`DELETE` on `Locked` payroll runs; post-lock edits require `adjustment_run`.
- Employees cannot view payslips after `Locked` until explicit `released_at` (`payroll.release_payslip`).
- Exports sanitize CSV formulas (`=`, `+`, `-`, `@`, `\t`, `\r`) and log `data_export_logs`.

### Web–Mobile Parity, Realtime & Concurrency
- Simultaneous edit from Web and Mobile triggers `409 Conflict` via `expected_version`.
- Realtime broadcast carries lightweight event IDs only (zero salary/GPS/PII payload).
- Force Update (`426 Upgrade Required`) displays blocking upgrade prompt on outdated Mobile builds.
- Parity E2E suite confirms all 20 internal modules are reachable and functional on both Web and Mobile.

### Public Website, CMS & CRM
- Public forms enforce Turnstile, rate limit, consent checkbox, and duplicate check; `anon` cannot query `leads` or `employees`.
- CMS drafts stay private; Mobile WebView preview works via short-lived token; `cms.edit` cannot publish without `cms.publish`.

## 3. Release Gates
- All P0 automated tests, RLS tests, OpenAPI contract checks, and Web↔Mobile Parity E2E pass.
- Golden payroll fixtures match expected VND amounts 100%.
- Zero unresolved Critical/High security findings; PII scrubbing verified.
- Backup/restore drill demonstrated; representative Android/iOS/desktop manual checks passed.
- Vietnamese legal/accounting advisor sign-off obtained for data transfer/children's data, report/swap deductions, and payroll tax/insurance procedures prior to production launch.

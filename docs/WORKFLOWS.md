# Core Business Workflows (v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). All internal workflows execute identically on **both Web and Mobile** through `apps/api` (`/v1`). References: `ADR-001` through `ADR-006`.

## 1. Employee Onboarding & Offboarding
**Onboarding:**
1. Authorized HR/Admin creates employee record (`employees.user_id` nullable until invited) + `employee_private_profiles`.
2. System sends invite via Supabase Auth; employee activates account (and enrolls MFA if assigned privileged permissions — P0).
3. Assign `employee_code`, employment status, branch memberships (`effective_from`/`effective_to`), and role assignments.
4. Add and verify skills/certifications and restricted documents (R2 private bucket + signed URLs).

**Offboarding:**
1. Set employment status inactive/terminated with `end_date`; **do not hard-delete history**.
2. `apps/api` immediately revokes active Auth sessions, clears device push tokens, disconnects Realtime, and blocks requests via `is_active_user()`.
3. System flags any upcoming assigned `teaching_sessions` needing replacement and (P1) unreturned `asset_assignments`.
4. Final settlement runs through standard timesheet/payroll close.

## 2. Availability Submission & Manager Batch Approval
1. **Only the employee** creates or edits recurring/date-specific availability (`availability.submit` / `availability.edit_own`). **Managers cannot edit employee availability.**
2. Any new entry or modification to an already-approved entry enters **`pending_review`** (`draft → submitted → approved | rejected | withdrawn`). Previously approved slots **remain active** until the revision is approved.
3. If a proposed edit/withdrawal overlaps an already assigned `teaching_session`, the system displays explicit warnings to both employee and manager (never auto-unassigning the session).
4. Manager reviews via **5 batch scopes** (`POST /v1/availability/review-batch`):
   - `single_entry` (individual slot)
   - `week`
   - `month`
   - `employee_month`
   - `all_pending_in_scope` (filtered by branch/period with summary confirmation)
5. Decision executes atomically in a transaction, recorded in `availability_review_batches` with per-entry audit results. Availability remains **available capacity**, never a confirmed shift.

## 3. Scheduling, Recurrence & Publishing
1. Manager creates single or recurring `teaching_sessions` (referencing `branch_id`, shared/owned `location_id` via `branch_locations`, and pre-planned lesson `course_lesson_id` / `planned_lesson_title`).
2. Manager assigns teacher/assistant; `apps/api` runs transactional conflict checks (`pg_advisory_xact_lock` + `employee_busy_slots`) across teaching sessions, training events, and approved leave, plus skill & `course_staffing_requirements` warnings.
3. Manager publishes schedule; affected employees receive Realtime/Push/In-app notifications and acknowledge (`acknowledged_at`).
4. Post-publish edits increment `version`/`revision`, create immutable `schedule_revisions` (`before_json → after_json`), and notify affected staff.
5. Cancellations keep `status = 'cancelled'` with reason and configured `payroll_treatment`; make-up sessions link `make_up_of_session_id`.

## 4. Two-Step Shift Swap / Replacement & Quotas
1. Teacher A initiates a swap/replacement request on an assigned session.
2. System calls `GET /v1/sessions/{id}/replacement-candidates` showing **2 groups**:
   - **Available:** approved availability, no `employee_busy_slots` overlap, branch/skill badges.
   - **Unavailable:** privacy-safe generic busy reason (*conflicting shift*, *on approved leave*, *no approved availability* — never leaking other classes' details).
3. Request enters **`pending_replacement_consent`** and notifies Teacher B.
4. Teacher B responds (`POST /v1/change-requests/{id}/replacement-respond`):
   - **Declines** → `replacement_declined`, notifies Teacher A to pick another candidate or escalate.
   - **Accepts** → **`pending_manager_approval`**, notifies authorized manager.
5. System evaluates `swap_quota_policies` (`period_type`, `max_adjustments`, action: `block_request` | `allow_with_warning` | `allow_with_penalty`, unless manager marks `exempt_from_quota` with mandatory reason + audit).
6. Manager approves/rejects; on approval, `session_staff` updates **atomically**, logs `staff_adjustment_logs`, updates `employee_busy_slots`, preserves revision history, and notifies both employees.

## 5. Leave Requests & Session Impacts
1. Employee creates/edits `draft`, submits (`submitted`), or withdraws (`withdrawn`) a leave request (`leave_types`, date range, reason, optional private attachment).
2. System previews all overlapping teaching sessions and training events.
3. Authorized reviewer approves/rejects (SoD: cannot self-approve).
4. On approval: writes approved range into `employee_busy_slots` and creates **`leave_session_impacts`** rows (`pending_replacement`) so AM/CM explicitly reassigns or cancels affected sessions — never leaving classes silently uncovered.
5. Timesheet close references approved leave records per organization policy.

## 6. Staff Attendance (Mobile Native & Web Browser GPS 3A)
1. Employee opens an eligible assigned session on **Mobile** or **Web** and explicitly taps Check-in (no background tracking).
2. Client requests foreground location:
   - **Mobile:** native GPS + optional mock-location risk flag.
   - **Web (Option 3A):** Browser Geolocation API with explicit Wi-Fi/IP accuracy notice.
   - Optional **QR confirmation** (`FR-ATT-010`) where enabled on `location`.
3. `apps/api` derives identity from JWT, records authoritative `server_timestamp` (`client_timestamp` diagnostic only), enforces `Idempotency-Key`, computes PostGIS geodesic distance, snapshots geofence & policy config (`location_lat_snapshot`, `location_lng_snapshot`, `geofence_radius_snapshot_m`, `max_accuracy_snapshot_m`, `computed_distance_m`, `policy_version`), and appends an immutable event in `attendance_events`.
4. Outside geofence, accuracy exceeding threshold, denied permission, or missing GPS routes to **`Pending Review`** (never silently approved, never auto-absent).
5. Employee checks out via the same controlled flow.
6. **Missing Check-out job:** After the configured window post-`ends_at`, background worker flags **`Missing Check-out`** (`check_out_at = NULL`, never fabricating timestamps), notifies employee, and routes to review queue.
7. Offline attempts cannot self-approve; users submit a manual exception once back online (with optional photo evidence).
8. Reviewers approve/reject exceptions with mandatory reason (SoD enforced; immutable original evidence; corrections append reviewed adjustments).

## 7. Internal Training Attendance
- Supports `delivery_mode`: `in_person` (uses same GPS/QR evidence model), `online` (skips GPS — attendance confirmed by facilitator/HR/AM), or `hybrid`.
- Completion can optionally update `employee_skills` upon verification.

## 8. Student Attendance (3 Modes)
Configured per course/class via `student_attendance_mode`:
1. **`headcount_only`:** Submit `present_count`, `absent_count`, and note (`session_headcount_reports`, `UNIQUE(session_id)`).
2. **`roster_checklist`:** Bulk-save per-student status (`present`, `absent_unexcused`, `absent_excused`, `late`, `left_early`, note) in `student_attendance`.
3. **`roster_with_photo`:** Roster checklist **plus per-student photo** uploaded to private R2 (compressed, EXIF GPS stripped, signed URLs, retention policy enforced).

*Validation:* System warns if `requires_student_learning_log = true` is combined with `headcount_only`.

## 9. Shared Teaching Reports, Student Learning Logs & Compliance Deadlines
1. Planned lesson is pre-set by manager on `teaching_sessions` (`course_lesson_id` / `planned_lesson_title`).
2. **One assigned teacher/staff member** completes the report (`UNIQUE(session_id)`): `completion_status`, `notes`, `issues`, and optional `teaching_report_media` (no manual `topics_covered`). UI immediately shows *"Completed by [name]"* to co-teachers.
3. If the class has `requires_student_learning_log = true`, **one assigned teacher/staff member** completes a learning log for each **`present` student** (`UNIQUE(session_id, student_id)`). Media reused publicly requires `guardian_consents.media_public = granted`.
4. **Escalating reminders & deduction policy (configurable via `report_compliance_policies` / `report_penalty_tiers`):**
   - Default from `session.ends_at` (server clock): **12h overdue → 50% deduction**, **24h overdue → 100% deduction** (applied to configured `assignment_role`s).
   - Automated background job sends **reminders 1h prior to each tier** (default **11h** and **23h**) to all assigned teachers if still incomplete (`session_report_notifications_sent` deduplicates sends).
   - Authorized managers may **`waive`** a compliance deduction with mandatory reason and immutable audit log.

## 10. Timesheet Close & Employee Disputes
1. At period end, `apps/api` generates draft `timesheet_entries` from approved attendance, work events, approved leave references, compliance snapshots, and swap-quota items — recording `branch_id` on every entry for cost allocation and `duration_minutes` (integer).
2. HR reviews missing check-outs, exceptions, cancellations, and manual adjustments (mandatory reason).
3. Employees inspect draft timesheets on Web/Mobile and may submit **`timesheet_disputes`** (*"Report discrepancy"*) prior to lock; HR/authorized reviewer resolves (SoD enforced).
4. HR submits; authorized approver approves or returns for correction.

## 11. Hybrid Payroll Run, Locking & Payslip Release
1. HR selects `period` and `scope_type` (`org` | `branch`) + optional `scope_branch_id`.
2. `apps/api` snapshots approved `timesheet_entries` into **`payroll_run_inputs`** (DB prevents paying the same entry in two active/locked runs) and active `pay_rate_rules` (supporting combined `monthly`, `hourly`, `per_session`, `allowance`/`bonus`/`deduction`, weekend/holiday call-in allowances, and over-quota thresholds).
3. Calculation produces transparent `payroll_item_lines` (with `branch_id`, `source_reference`, `bigint` VND, rounding rules) including compliance deductions (non-waived) and flexible accountant-entered/imported tax & insurance lines.
4. Lifecycle: `Draft → Calculated → In Review → Approved → Locked → Exported` (with `Returned` and `Cancelled` branches pre-lock).
5. **Locking** (`payroll.lock`, step-up auth, SoD enforced) freezes all rows via DB triggers; later corrections require an **`adjustment_run`**.
6. **Separate Payslip Release:** After final verification post-lock, authorized staff explicitly click **Release Payslips** (`released_at`, `released_by`) so employees view payslips via `payroll.read_own` on Web & Mobile.
7. Exports (PDF/XLSX/CSV) sanitize formula injection, store briefly in private R2 with signed URLs, and log to `data_export_logs`.

## 12. Public Inquiry / Lead CRM
1. Visitor submits form on `apps/public-web` with consent checkbox → `POST /v1/public/leads` (Turnstile + rate limit + idempotency + duplicate check).
2. Lead stored with target `branch_id` (if selected) and assigned to authorized staff (Realtime notification).
3. Staff logs contact attempts, notes, and trial outcomes in `lead_activities` on Web or Mobile.
4. Future enrollment conversion hooks via nullable `converted_student_id`.

## 13. Robotics Assets / Kits Lifecycle (P1)
1. Register categories and assets (QR code, `branch_id`, serialized or quantity mode).
2. Check out via QR scan (Mobile/Web) linked to class/session/employee; return records condition check.
3. Missing/damaged returns auto-create `asset_maintenance_logs` and notify CM/Admin.
4. Offboarding checks for unreturned assets assigned to the employee.

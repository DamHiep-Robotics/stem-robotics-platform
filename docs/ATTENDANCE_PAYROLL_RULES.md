# Attendance, Compliance and Payroll Rules (v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). References: `ADR-004`, `ADR-006`.  
*Note: Operational thresholds and statutory tax/insurance rules remain configurable or accountant-entered — never hardcoded legal assumptions.*

## 1. Staff Attendance Principles
- Linked strictly to an eligible assigned `teaching_session` or `training_participants` record.
- Foreground location only upon explicit user Check-in/Check-out (**no continuous tracking**).
- GPS is presence evidence, **not identity proof**.
- `server_timestamp` is authoritative; `client_timestamp` is diagnostic only.
- Supported on **both Mobile (native GPS) and Web (Browser Geolocation API — Option 3A)**.
- Raw evidence (`attendance_events`) is immutable; corrections append reviewed adjustments.

## 2. Geofence Evaluation & Immutable Snapshots
Calculated server-side in `apps/api` using PostGIS `ST_Distance` on `geography(Point, 4326)`:
- Inputs: location point, `geofence_radius_m`, `max_accepted_accuracy_m`, submitted coordinates & accuracy, optional mock-location flag (`is_mocked_flag` — risk flag only).
- **Snapshot persisted on `attendance_records`:** `location_lat_snapshot`, `location_lng_snapshot`, `geofence_radius_snapshot_m`, `max_accuracy_snapshot_m`, `computed_in_distance_m`, `computed_out_distance_m`, `policy_version`, `client_platform`.
- Outcomes:
  - Within radius & accuracy OK → `Within Geofence` (may still evaluate `Late` / `Early Leave`).
  - Accuracy > `max_accepted_accuracy_m` → `Low Accuracy / Pending Review`.
  - Distance > radius → `Outside Geofence / Pending Review`.
  - Permission denied / GPS unavailable / Web Wi-Fi error → `Manual Exception Required / Pending Review`.
  - **Never** silently auto-approve or auto-mark absent without review.

## 3. Attendance Windows, Missing Check-out & Online Training
- Windows configured dynamically via **`attendance_policies`** (per org / branch / work type).
- **Missing Check-out (Decision 4b):** Automated job flags sessions past `ends_at + missing_checkout_flag_after_min` with `check_out_at = NULL` (**never fabricating checkout time**), notifies the employee, and queues for review.
- **Offline:** No silent offline auto-approval; submit manual exception once connected.
- **Online Training (Decision 4c):** `delivery_mode = 'online'` skips GPS; attendance is confirmed by facilitator / HR / AM.
- **Optional QR (`FR-ATT-010`):** Rotating per-location token where enabled.
- **SoD:** Reviewers cannot approve their own exceptions (respects `policy_settings.sod_mode`).

## 4. Shared Report Compliance & Deduction Policy (Configurable)
- Planned lesson pre-assigned on `teaching_sessions`; **1 assigned staff** completing `teaching_reports` (`UNIQUE(session_id)`) — and `student_learning_logs` for **`present` students only** when enabled on the class — satisfies completion.
- Default configurable tiers (`report_compliance_policies` / `report_penalty_tiers`, measured from `session.ends_at` server clock):
  - **Tier 1:** 12 hours overdue → **50%** deduction (reminder at **11h** — 1h prior).
  - **Tier 2:** 24 hours overdue → **100%** deduction (reminder at **23h** — 1h prior).
- Target roles (`applies_to_roles`) configurable per tier (e.g., lead teacher only vs both teacher & assistant).
- Authorized managers may **`waive`** a deduction with mandatory reason and immutable audit log.
- *Legal review flag:* Confirm with Vietnamese legal/accounting advisors whether 50%/100% deductions are structured in contracts/policies as completion-bonus KPIs or wage deductions prior to production use.

## 5. Shift Swap Quota Policy (Configurable)
- All approved/recorded staff adjustments logged in `staff_adjustment_logs`.
- **`swap_quota_policies`** configures `period_type` (`month`/`quarter`/`year`), `max_adjustments`, and `over_quota_action` (`block_request` | `allow_with_warning` | `allow_with_penalty` + optional `penalty_amount_vnd`).
- Authorized managers may mark `exempt_from_quota = true` with mandatory reason and audit log.

## 6. Timesheet Generation & Disputes
- Only approved attendance, confirmed work events, and approved leave references feed payable timesheets.
- Every `timesheet_entries` row stores **`branch_id`** (cost allocation) and **`duration_minutes` (integer)**.
- Employees view draft timesheets on Web & Mobile and submit **`timesheet_disputes`** before lock (resolved with SoD).

## 7. Hybrid Payroll Engine & Immutability
- **Four combined calculation methods** allowed simultaneously per employee (`pay_profiles` + effective-dated `pay_rate_rules`):
  1. `monthly`: fixed base monthly salary (with `standard_workdays`, e.g. Mon–Fri).
  2. `hourly`: `(duration_minutes / 60) × rate_amount_vnd` with explicit snapshot rounding.
  3. `per_session`: eligible completed session × `rate_amount_vnd`.
  4. `allowance` / `bonus` / `deduction`: fixed or conditional lines.
- **Conditional triggers:**
  - `day_type_scope`: `workday` | `weekend` | `holiday` | `any` (e.g., call-in allowance on Sat/Sun for Mon–Fri fixed staff).
  - `quota_threshold_type`: `none` | `monthly_hours` | `monthly_sessions` (auto-generates over-quota allowance line when exceeded).
- **Exact precision:** **`bigint`** VND everywhere; rounding policy persisted in `payroll_runs.rounding_policy_json`.
- **Double-payment prevention:** `payroll_run_inputs` junction enforces unique inclusion of each `timesheet_entry_id` across active/locked runs.
- **Flexible accounting tax & insurance lines:** No hardcoded Vietnamese PIT/SI/HI/UI formulas. Authorized accountants/HR enter or import verified tax, insurance, bonus, and deduction lines (`is_accounting_manual = true`) during `Draft`/`Calculated`/`In Review` with reason and audit trail.
- **Branch cost allocation:** Every `payroll_item_lines` row carries `branch_id` for accurate branch P&L reporting while generating one consolidated payslip per employee.

## 8. Payroll Lifecycle & Separate Payslip Release
`Draft → Calculated → In Review → Approved → Locked → Exported`  
*(Auxiliary pre-lock states: `Returned`, `Cancelled`; post-lock corrections: `adjustment_run`.)*

- **Lock (`payroll.lock`):** Requires P0 MFA + step-up auth + SoD. DB triggers block all `UPDATE`/`DELETE` on locked runs, items, lines, and inputs.
- **Release Payslips (`payroll.release_payslip`):** Explicit step **separate from Lock**. Writes `payslips.released_at` / `released_by`; only then can employees access their own payslip via `payroll.read_own` on Web & Mobile.
- **Exports:** Sanitized against CSV/Excel formula injection, stored briefly in private R2 with signed URLs, logged in `data_export_logs`.

# ADR-004: Hybrid Payroll, Financial Precision & Immutability

- **Status:** Accepted
- **Date:** 2026-12-23

## Context
STEM Robotics staff include both fixed monthly teachers/managers (e.g., Mon–Fri baseline with weekend call-in allowances or over-quota hourly/session pay) and part-time hourly/per-session coaches. Payroll must prevent double counting, tampering, and unreviewed statutory formulas.

## Decision
1. **Hybrid Pay Profiles:** One employee may combine active `monthly`, `hourly`, `per_session`, and `allowance/bonus/deduction` rules simultaneously, including `standard_workdays`, `day_type_scope` (`workday`/`weekend`/`holiday`), and `quota_threshold_type` (`monthly_hours`/`monthly_sessions`) for over-quota allowances.
2. **Exact Arithmetic:** All VND amounts stored as PostgreSQL **`bigint`** (not 32-bit `integer`); payable time tracked in **`duration_minutes` (integer)** with explicit rounding policy stored in calculation snapshot.
3. **Double-Payment Prevention:** Typed `payroll_runs.scope_type` + `scope_branch_id`, plus junction table **`payroll_run_inputs(payroll_run_id, timesheet_entry_id)`** preventing the same timesheet entry from being paid in two non-cancelled runs.
4. **Branch Cost Allocation:** Store `branch_id` on `timesheet_entries` and `payroll_item_lines`.
5. **Flexible Accounting Adjustments:** Do not hardcode Vietnamese PIT/SI/HI/UI statutory formulas; authorized accountants/HR input/import verified tax/insurance/deduction lines during `Draft`/`In Review` with full audit trail.
6. **Immutability & Release Gate:** Database triggers block `UPDATE`/`DELETE` once a payroll run is `Locked` (post-lock fixes require `adjustment_run`). Separate **`payslips.released_at`** from `payroll_runs.locked_at` so employees view payslips only after explicit release.
7. **Compliance Integration:** Reference `session_report_compliance` (default 12h/50%, 24h/100%, configurable + waiver) and `swap_quota_policies` as transparent line items — pending Vietnamese legal/accounting review of wage vs KPI/bonus structuring.

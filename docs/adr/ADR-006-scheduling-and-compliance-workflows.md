# ADR-006: Operational Scheduling, Availability & Compliance Workflows

- **Status:** Accepted
- **Date:** 2026-12-23

## Context
Core center operations depend on strict ownership boundaries, shared partner schools, flexible class attendance modes, fair shift swaps, and transparent report completion tracking.

## Decision
1. **Shared Partner Schools:** Model `branch_locations` many-to-many so multiple branches can share one partner school geofence without duplicating coordinates.
2. **Availability Ownership & Batch Approval:** Employees solely own/edit their availability; managers **cannot edit** it and can only **Approve/Reject** via `pending_review` revisions (preserving previously approved slots until approved). Support 5 batch review scopes: `single_entry`, `week`, `month`, `employee_month`, and `all_pending_in_scope`, audited in `availability_review_batches`.
3. **Unified Conflict Detection:** Maintain `employee_busy_slots` (synchronized via triggers/advisory locks) across teaching sessions, training events (participants + facilitators), and approved `leave_requests`.
4. **Pre-planned Lessons & Shared Class Reporting:** Managers assign planned lesson references on `teaching_sessions`; `teaching_reports` removes manual `topics_covered` and requires only **one assigned teacher/staff member** to submit (`UNIQUE(session_id)`). Classes optionally toggle `requires_student_learning_log` (required for `present` students only, 1 submission per student per session).
5. **Escalating Report Deadlines (Configurable):** Default tiers from `session.ends_at` (server clock): 12h → 50% deduction, 24h → 100% deduction; reminders sent 1h prior to each tier (11h & 23h) to assigned teachers; target `assignment_role` and all thresholds/percentages are dynamic policies with audited `waive` override.
6. **Three Student Attendance Modes:** Configurable per course/class: `headcount_only`, `roster_checklist`, and `roster_with_photo` (private R2 + EXIF strip + retention).
7. **Shift Swaps & Quota Tracking:** Suggest both available and unavailable candidates (privacy-safe busy reasons); 2-step flow (`GV A → GV B consent → Manager approval`); log & report all adjustments against configurable `swap_quota_policies` (`block` / `warn` / `penalty` + audited `exempt_from_quota`).
8. **Missing Check-out & Online Training:** Automated job flags `Missing Check-out` without fabricating timestamps; `delivery_mode = 'online'` training skips GPS and uses organizer confirmation.

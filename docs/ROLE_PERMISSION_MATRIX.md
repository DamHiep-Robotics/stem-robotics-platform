# Role and Permission Matrix (v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). Reference: `ADR-003`.

## 1. Dynamic Configurable RBAC Model
Authorization is **permission-key driven**, never role-name driven:
- **`apps/api`**, **PostgreSQL RLS**, **`apps/admin-web`**, and **`apps/mobile`** evaluate **`(permission_key, scope)`** pairs exclusively — never `if (role === 'HR')`.
- **Role:** Editable container of permission grants. The 6 initial roles are **Seed Presets** that `Super Admin` (or holders of `permission.manage`) can modify at runtime on **both Web and Mobile** — and create new custom roles (e.g., *Admissions*, *Accountant*, *Curriculum Lead*) without code changes.
- **Permission:** Granular action (`module.action`), marked with `is_sensitive` and `allowed_scopes`.
- **Scope (4 engine levels):**
  1. `own`: records owned by / targeting the authenticated employee.
  2. `assigned_class`: classes/sessions where the employee is assigned.
  3. `branch`: branches explicitly assigned to the user (effective-dated).
  4. `org`: organization-wide.
- **Union-within-Scope:** Multi-role assignments are evaluated per `(role_scope, permission)` tuple to prevent cross-scope privilege leaks.
- **Default-Deny:** Any request lacking an explicit active grant is denied.

## 2. Five Hard Guardrails (Non-bypassable)
1. **Anti-lockout:** Cannot remove `permission.manage` / `role.assign` from, or deactivate, the last active `Super Admin`.
2. **Sensitive Permission Warnings:** Enabling/granting `is_sensitive = true` permissions (salary, payroll lock, child/PII data, bulk exports, org/security settings) triggers an explicit confirmation warning on Web and Mobile.
3. **Step-up Auth + Immutable Audit:** Any change to `roles`, `role_permissions`, or `user_role_assignments` requires re-authentication (password/OTP), mandatory reason, and immutable `audit_logs` (`before_json → after_json`).
4. **Live Permission Sync:** Any grant change increments `permission_version`, flushes API permission cache, and emits a lightweight Realtime broadcast so Web & Mobile refetch `GET /v1/me/permissions` immediately without re-login.
5. **Configurable Separation of Duties (SoD):** Default **ON** (*no self-approval* for attendance exceptions, leave, shift swaps, availability, timesheet adjustments/disputes, and payroll runs). For small teams lacking a second approver, `policy_settings` supports:
   - `escalate_to_super_admin` *(recommended default)*
   - `break_glass_with_audit` *(emergency only: mandatory reason, special audit flag, immediate alert to Super Admin)*

## 3. Mandatory MFA Policy (P0 — Decision 7.2A)
- **Required (P0):** `Super Admin` and any account holding `permission.manage`, `role.assign`, `payroll.approve`, or `payroll.lock`.
- **Optional:** Teachers, teaching assistants, and other roles (self-service enrollment supported).

## 4. Initial 6 Seed Preset Roles (Editable at Runtime)
| Role Preset | Default Scope | Default Responsibilities (Editable by `Super Admin`) |
|---|---|---|
| **Super Admin** | `org` | Full org config, branches/locations, users/roles/permissions, audit, policies, CMS/Leads/Reports, payroll approve/lock *(may split to a dedicated `Payroll Approver` role at any time)*. |
| **Center Manager** | `branch` | Branch dashboard, locations update, classes/students/guardians, availability review (5 batch scopes — read-only content), scheduling, shift swap/leave/attendance exception reviews, teaching report review, Leads/CRM, branch reports, Assets (P1). *(Payroll approve OFF by default.)* |
| **Academic Manager** | `org` *(narrowable to `branch`)* | Courses/lessons/staffing requirements, classes/students/guardians/consents, availability review, scheduling/publishing, teaching reports & learning log review, training, `cms.edit` for courses. *(No salary/payroll by default.)* |
| **HR / Operations** | `org` *(narrowable to `branch`)* | Employees/private HR profiles/documents, leave review, attendance review/adjust, timesheet prepare/submit & dispute review, pay profiles/rates, payroll `prepare/calculate`. *(`payroll.approve` and `payroll.lock` OFF by default for SoD.)* |
| **Teacher / Coach** | `own` / `assigned_class` | Own profile, assigned schedule, own availability create/edit, acknowledge, 2-step swap requests, leave requests, GPS/QR check-in/out & exceptions, shared teaching reports & student learning logs, student attendance (`3 modes`), read-only assigned-class guardian contact (audited), own timesheet/disputes & released payslip (`payroll.read_own`), borrow/report Assets (P1). |
| **Teaching Assistant** | `own` / `assigned_class` | Support-session view, own availability/swap/leave, GPS/QR check-in/out, shared teaching report/learning log/student attendance for assigned sessions, own timesheet & released payslip (`payroll.read_own`), borrow/report Assets (P1). No admin/scheduling/others' payroll access. |

## 5. Seed Preset Matrix (`Role × Module × Default Scope`)
`—` = Not granted by default · `Own` / `Class` / `Branch` / `Org` = default granted scope.

| Module | Super Admin | Center Manager | Academic Manager | HR / Operations | Teacher / Coach | Teaching Assistant |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Org, Policies, Settings & Audit | Org | — *(read holidays)* | — | — | — | — |
| Branches & Shared Locations (`branch_locations`) | Org | Branch *(read/upd loc)* | Branch *(read)* | Org *(read)* | Assigned *(read)* | Assigned *(read)* |
| Employees (general & skills) | Org | Branch *(read)* | Org *(read)* | Org *(manage)* | Own *(basic)* | Own *(basic)* |
| Employee Private Profile & Documents (`is_sensitive`) | Org | — | — | Org *(manage)* | Own *(read docs)* | Own *(read docs)* |
| Roles & Dynamic Permissions (`is_sensitive`) | Org | — | — | — | — | — |
| Courses, Lessons & Staffing Requirements | Org | Branch *(read)* | Org *(manage)* | — | Class *(read)* | Class *(read)* |
| Classes, Students & Enrollments | Org | Branch *(manage)* | Org *(manage)* | — | Class *(read)* | Class *(read)* |
| Guardians, Consents & Student Attendance (`3 modes`) | Org | Branch *(manage)* | Org *(manage)* | — | Class *(mark/read\*)* | Class *(mark/read\*)* |
| Availability (**staff edit only; mgr review only**) | Org *(review)* | Branch *(review)* | Org *(review)* | Org *(read)* | Own *(submit/edit)* | Own *(submit/edit)* |
| Teaching Schedules & Revisions | Org | Branch *(manage)* | Org *(manage)* | Org *(read)* | Own *(read/ack)* | Own *(read/ack)* |
| Shift Swaps & Quotas | Org | Branch *(review)* | Org *(review)* | Org *(read)* | Own *(request/consent)* | Own *(request/consent)* |
| Leave Requests | Org | Branch *(review)* | Org *(read impact)* | Org *(review)* | Own *(submit/read)* | Own *(submit/read)* |
| Training Events (`in_person` / `online` / `hybrid`) | Org | Branch *(manage)* | Org *(manage)* | Org *(manage)* | Own *(register/read)* | Own *(register/read)* |
| Teaching Reports & Student Learning Logs | Org *(read/waive)* | Branch *(review/waive)* | Org *(review/waive)* | — | Class *(submit/edit)* | Class *(submit/edit)* |
| Staff GPS/QR Attendance & Exceptions | Org *(review)* | Branch *(review/adj)* | Own *(if teaching)* | Org *(review/adj)* | Own *(check-in/req)* | Own *(check-in/req)* |
| Timesheets & Disputes | Org *(approve)* | Branch *(read)* | — | Org *(prepare/submit)* | Own *(read/dispute)* | Own *(read/dispute)* |
| Pay Profiles / Rates (`is_sensitive`) | Org | — | — | Org *(manage)* | — | — |
| Payroll Runs, Lock & Release (`is_sensitive`) | Org *(approve/lock/rel)* | — | — | Org *(prepare/calc)* | — | — |
| Own Released Payslip (`payroll.read_own`) | Own | Own | Own | Own | Own | Own |
| CMS (`cms.edit` vs `cms.publish` separated) | Org *(edit+publish)* | Branch *(edit)* | Org *(edit courses)* | — | — | — |
| Leads / CRM | Org | Branch *(manage)* | — | — | — | — |
| Assets / Robotics Kits (**P1**) | Org | Branch *(manage)* | Branch *(read/assign)* | Branch *(read)* | Class *(borrow/issue)* | Class *(borrow/issue)* |
| Reports & Exports (`data.export.*` sensitive) | Org | Branch | Branch *(academic)* | Org *(HR/time)* | Own | Own |

*\*Reading guardian phone numbers is audited; media publication requires `guardian_consents.media_public = granted`.*

## 6. Permission Catalog (v2.0)
- **IAM & Policy:** `organization.manage`, `policy.manage`, `branch.read`, `branch.manage`, `location.read`, `location.manage`, `user.invite`, `user.deactivate`, `role.assign`, `permission.manage`, `audit.read`
- **HR & Skills:** `employee.read`, `employee.manage`, `employee.private.read`, `employee.private.manage`, `employee.document.read`, `employee.document.manage`, `employee.salary.read`, `employee.salary.manage`, `skill.manage`
- **Education:** `course.read`, `course.manage`, `class.read`, `class.manage`, `student.read`, `student.manage`, `student.guardian.read`, `student.guardian.manage`, `student.consent.read`, `student.consent.manage`, `student.attendance.read`, `student.attendance.mark`, `student.learning_log.read`, `student.learning_log.write`, `student.learning_log.review`, `student.progress.manage`
- **Scheduling, Availability & Leave:** `availability.submit`, `availability.edit_own`, `availability.review`, `schedule.read`, `schedule.create`, `schedule.assign`, `schedule.publish`, `schedule.change`, `schedule.cancel`, `schedule.acknowledge`, `schedule.swap_request`, `schedule.swap_review`, `schedule.quota.manage`, `schedule.quota.exempt`, `leave.submit`, `leave.read`, `leave.review`, `leave.policy.manage`
- **Teaching Reports & Training:** `teaching_report.submit`, `teaching_report.read`, `teaching_report.review`, `teaching_report.waive_penalty`, `training.read`, `training.manage`, `training.attendance.manage`
- **Attendance:** `attendance.check_in`, `attendance.read`, `attendance.review`, `attendance.adjust`, `attendance.adjustment.submit`
- **Timesheets & Payroll:** `timesheet.read_own`, `timesheet.read`, `timesheet.prepare`, `timesheet.submit`, `timesheet.review`, `timesheet.approve`, `timesheet.adjust`, `timesheet.dispute.submit`, `timesheet.dispute.review`, `payroll.read_own`, `payroll.read`, `payroll.prepare`, `payroll.calculate`, `payroll.approve`, `payroll.lock`, `payroll.release_payslip`, `payroll.export`
- **CMS, CRM, Assets & Exports:** `cms.read`, `cms.edit`, `cms.publish`, `lead.read`, `lead.manage`, `asset.read`, `asset.manage`, `asset.assign`, `asset.report_issue`, `report.read`, `report.export`, `data.export.employees`, `data.export.students`

> **Hard separation note:** There is intentionally **no** `availability.edit_others` permission — managers can only review availability, never modify an employee's submitted availability.

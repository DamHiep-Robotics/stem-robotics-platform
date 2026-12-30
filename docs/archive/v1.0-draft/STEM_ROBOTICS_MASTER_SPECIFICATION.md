# STEM Robotics Management Platform — Master Specification
Version 1.0-draft | 2026-12-22


---

# Project Overview

## 1. Product vision
Build a reliable operating platform for a STEM Robotics education organization. It should support public discovery and lead generation while coordinating multi-branch operations, teaching staff, classes, schedules, attendance, training, timesheets, and payroll.

## 2. Product surfaces
### Public website
- Introduces the center, teaching philosophy, facilities, courses, events, achievements, projects, and contact information.
- Supports inquiry, trial-class, workshop, and consultation requests.
- Content is maintained through an authorized CMS interface.

### Admin web
- Used by management and operations.
- Provides organization-wide or branch-scoped administration according to permissions.
- Supports employee records, branches, locations, courses, classes, schedules, attendance review, timesheets, payroll, reporting, and content management.

### Native mobile app
- Used primarily by teachers, coaches, assistants, and managers.
- Shows personal schedule, availability, training, notifications, attendance actions, teaching reports, and requests.
- Uses native location and camera capabilities where permission is granted.
- Android and iOS are target platforms.

## 3. Confirmed operating model
| Decision | Baseline |
|---|---|
| Branches | Multiple |
| Workforce | 20–50 |
| Schedule assignment | Manager assigns |
| Availability | Staff submit availability; manager reviews |
| Attendance | GPS evidence plus manual exception/review |
| Payroll | Included in initial release |
| Platforms | Public web + admin web + native mobile |
| Roles | Six initial roles listed in README |

## 4. Product goals
- Reduce manual coordination of teaching schedules.
- Prevent avoidable schedule conflicts and uncovered classes.
- Record attendance with auditable location and time evidence.
- Convert approved work records into transparent timesheets and payroll drafts.
- Give employees a clear mobile-first experience.
- Give management accurate branch and organization-level visibility.
- Present a credible, conversion-oriented public brand.

## 5. Non-goals for initial release
- Full accounting/general ledger.
- Automated bank transfers.
- Complex customer billing and tuition collection unless separately approved.
- AI-based automatic employee assignment without manager approval.
- Facial recognition or biometric attendance.
- Offline attendance that silently self-approves.
- Student/parent self-service portal unless prioritized later.

## 6. Success measures
- Managers can publish a weekly teaching schedule without spreadsheet coordination.
- Schedule conflicts are detected before publication.
- Employees can see their own shifts and submit availability from mobile.
- Attendance records have timestamps, coordinates, accuracy, and review status.
- Approved timesheets reconcile to approved attendance and configured pay rules.
- Payroll periods can be calculated, reviewed, locked, and exported.
- Branch-level data access is enforced by server and database policies.
- Public inquiry submissions are stored and assigned for follow-up.

## 7. Key product principles
1. One source of truth for all clients.
2. Branch-aware data model from day one.
3. Least-privilege access.
4. Auditability for sensitive operations.
5. Manager approval for consequential changes.
6. Payroll calculations are explainable and reproducible.
7. Mobile UX is optimized for one-handed, time-sensitive tasks.
8. Avoid premature microservices; begin with a modular monolith.


---

# Software Requirements Specification (SRS)

## 1. Scope
The system consists of Public Website, Admin Web, Native Mobile App, shared API/business layer, PostgreSQL database, file storage, authentication, notifications, and audit logging.

Priority notation:
- P0: required for initial production release.
- P1: important, may follow core launch.
- P2: future enhancement.

## 2. Functional requirements

### 2.1 Identity and access
- FR-IAM-001 (P0): Users can sign in and sign out securely.
- FR-IAM-002 (P0): Admin can invite/create employee accounts.
- FR-IAM-003 (P0): Admin can deactivate accounts without deleting historical records.
- FR-IAM-004 (P0): A user can hold multiple roles and branch assignments.
- FR-IAM-005 (P0): Authorization is enforced server-side and through database policies.
- FR-IAM-006 (P0): Password reset and account recovery are supported.
- FR-IAM-007 (P1): Optional MFA for privileged roles.
- FR-IAM-008 (P0): Sensitive actions are recorded in audit logs.

### 2.2 Organization and branches
- FR-ORG-001 (P0): Manage organization profile and settings.
- FR-ORG-002 (P0): Create, update, archive branches.
- FR-ORG-003 (P0): Configure physical work locations with address, latitude, longitude, geofence radius, timezone, and active status.
- FR-ORG-004 (P0): A branch can have multiple teaching locations, including partner schools.
- FR-ORG-005 (P0): Assign employees to one or more branches with effective dates.
- FR-ORG-006 (P1): Configure branch-specific holidays and operating hours.

### 2.3 Employee management
- FR-HR-001 (P0): Maintain employee profile, employee code, contact details, employment status, start/end dates, and emergency contact where required.
- FR-HR-002 (P0): Assign roles and branch scopes with effective dates.
- FR-HR-003 (P0): Maintain skills, certifications, teaching capabilities, and training records.
- FR-HR-004 (P0): Search/filter employees by branch, role, status, and skill.
- FR-HR-005 (P1): Store employment documents with restricted access and retention policy.

### 2.4 Course, class, and teaching session
- FR-EDU-001 (P0): Manage course catalog and course versions.
- FR-EDU-002 (P0): Create classes linked to course, branch, location, start/end dates, and status.
- FR-EDU-003 (P0): Maintain class roster and assigned teacher/assistant.
- FR-EDU-004 (P0): Create teaching sessions with planned start/end time and location.
- FR-EDU-005 (P0): Record lesson completion and teaching report.
- FR-EDU-006 (P1): Maintain student progress and assessment records.
- FR-EDU-007 (P1): Attach lesson plans, files, and student project media.

### 2.5 Availability and scheduling
- FR-SCH-001 (P0): Employees submit recurring or date-specific availability/unavailability.
- FR-SCH-002 (P0): Availability has status Draft, Submitted, Approved, Rejected, or Withdrawn.
- FR-SCH-003 (P0): Managers create and assign teaching sessions.
- FR-SCH-004 (P0): System detects employee overlap, location/time conflicts, and assignment conflicts.
- FR-SCH-005 (P0): System warns if required teacher/assistant coverage is missing.
- FR-SCH-006 (P0): Employee can acknowledge assigned schedule.
- FR-SCH-007 (P0): Schedule changes create version/history and notify affected employees.
- FR-SCH-008 (P0): Employee can request shift swap or replacement; manager approves.
- FR-SCH-009 (P1): Calendar views by employee, class, branch, and week/month.
- FR-SCH-010 (P1): Export schedules to CSV/ICS.

### 2.6 Training
- FR-TRN-001 (P0): Create internal training events with facilitator, location, capacity, and schedule.
- FR-TRN-002 (P0): Employees can register or be assigned.
- FR-TRN-003 (P0): Record attendance and completion.
- FR-TRN-004 (P1): Attach resources and assessments.
- FR-TRN-005 (P1): Update employee skill/certification status after completion.

### 2.7 Attendance
- FR-ATT-001 (P0): Employee can check in/out only against an eligible assigned session or approved work event.
- FR-ATT-002 (P0): Capture server timestamp, client timestamp (diagnostic only), coordinates, reported GPS accuracy, device/platform metadata, and selected location.
- FR-ATT-003 (P0): Compare submitted coordinates against configured location geofence.
- FR-ATT-004 (P0): Attendance status can be Within Geofence, Outside Geofence, Low Accuracy, Missing Location, Late, Early, or Pending Review.
- FR-ATT-005 (P0): Manager/authorized HR can approve, reject, or request correction for exceptions with reason.
- FR-ATT-006 (P0): Duplicate check-in/out and invalid transitions are blocked.
- FR-ATT-007 (P0): Attendance records are immutable in normal user flows; corrections are appended as reviewed adjustments.
- FR-ATT-008 (P0): Employee can view own attendance history and submit correction requests.
- FR-ATT-009 (P0): Admin can review attendance by branch, employee, date, and status.
- FR-ATT-010 (P1): Optional QR confirmation at branch/location.
- FR-ATT-011 (P0): GPS failure does not silently create approved attendance.

### 2.8 Timesheet and payroll
- FR-PAY-001 (P0): Configure pay rules by employee, role, work type, or effective-dated contract/rate.
- FR-PAY-002 (P0): Support hourly, per-session, and fixed allowance components as configured.
- FR-PAY-003 (P0): Generate timesheet entries from approved sessions and attendance.
- FR-PAY-004 (P0): HR can review, adjust with reason, and submit a timesheet for approval.
- FR-PAY-005 (P0): Authorized manager approves timesheets within scope.
- FR-PAY-006 (P0): Generate payroll run for a defined period and branch/organization scope.
- FR-PAY-007 (P0): Payroll calculation records input references, rule version, calculation breakdown, and totals.
- FR-PAY-008 (P0): Payroll run supports Draft, Calculated, In Review, Approved, Locked, and Exported states.
- FR-PAY-009 (P0): Locked payroll cannot be silently edited; corrections require an adjustment run.
- FR-PAY-010 (P0): Export payroll summary and employee statements with restricted access.
- FR-PAY-011 (P0): Separate attendance evidence, approved payable time, and payroll amount.
- FR-PAY-012 (P1): Employee can view released payslip/earnings statement.
- FR-PAY-013 (P0): Prevent unauthorized users from viewing salary/rate data.

### 2.9 Public website and CMS
- FR-WEB-001 (P0): Public pages include Home, About, Courses, Projects/Achievements, News/Events, Contact.
- FR-WEB-002 (P0): Responsive design, SEO metadata, sitemap, and accessible navigation.
- FR-WEB-003 (P0): Public inquiry, consultation, trial-class, and workshop forms.
- FR-WEB-004 (P0): CMS allows authorized staff to draft, preview, publish, unpublish, and archive content.
- FR-WEB-005 (P0): Public forms are protected against spam and validated server-side.
- FR-WEB-006 (P1): Course detail pages include age range, learning outcomes, prerequisites, duration, and inquiry CTA.

### 2.10 Notifications and reports
- FR-NOT-001 (P0): In-app notifications for schedule assignment/change, approval requests, attendance exceptions, and payroll status.
- FR-NOT-002 (P1): Push notifications on mobile.
- FR-NOT-003 (P1): Email notifications for selected events.
- FR-REP-001 (P0): Dashboard shows role-appropriate summary metrics.
- FR-REP-002 (P0): Reports filter by date, branch, employee, class, and status.
- FR-REP-003 (P0): Export permissions follow data access scope.

## 3. Non-functional requirements
- NFR-SEC-001: Enforce HTTPS in production.
- NFR-SEC-002: No service-role secrets or privileged keys in browser/mobile bundles.
- NFR-SEC-003: Apply least privilege and database row-level security.
- NFR-SEC-004: Audit sensitive data access and mutations where appropriate.
- NFR-PRIV-001: Collect location only for a clear attendance action or approved workflow; do not continuously track staff.
- NFR-PRIV-002: Define retention, access, and deletion rules for location and employment data.
- NFR-PERF-001: Common dashboard and schedule views should target <2.5 seconds at p95 under expected 20–50 user workload, subject to hosting and data volume.
- NFR-REL-001: Database backups and tested restore process are required before production.
- NFR-UX-001: Core employee tasks must be usable on common Android/iOS phone sizes.
- NFR-A11Y-001: Follow practical WCAG 2.2 AA patterns for public web where feasible.
- NFR-OBS-001: Centralized error reporting and operational logs.
- NFR-DATA-001: Store timestamps in UTC and display using configured branch/user timezone.
- NFR-TEST-001: Critical authorization, attendance, and payroll paths require automated tests.

## 4. Acceptance baseline
A release is not production-ready until:
- Role and branch-scope tests pass.
- Schedule overlap tests pass.
- Attendance state-transition and exception tests pass.
- Payroll totals reconcile against approved timesheets using approved rule fixtures.
- Backup restore is demonstrated.
- Mobile permission-denial and GPS-unavailable states are tested.
- Security review finds no exposed privileged secrets or unrestricted sensitive tables.


---

# System Architecture

## 1. Architectural style
Start with a modular monolith and shared API/business layer. Avoid microservices for the initial 20–50 employee workload. Keep module boundaries clear so components can be separated later if scale or operational needs justify it.

## 2. Applications
### Public web
- Next.js + TypeScript.
- Server-rendered/indexable public content.
- CMS-backed pages and course content.
- Public inquiry forms call server endpoints; never expose privileged database credentials.

### Admin web
- Next.js + TypeScript.
- Authenticated routes.
- Role- and scope-aware navigation.
- All sensitive mutations call server-side business functions.

### Native mobile
- React Native + Expo + TypeScript.
- Employee schedule, availability, training, attendance, requests, notifications.
- Native location/camera/QR capability with explicit runtime permission.
- Secure token storage using platform secure storage.
- No privileged database key embedded in app.

## 3. Backend
- Supabase Auth for identity.
- PostgreSQL for transactional data.
- Row Level Security (RLS) for tenant/branch/record access.
- Server-side functions/API for critical workflows.
- Supabase Storage for approved documents and media.
- Realtime for selected schedule/notification updates.
- Scheduled jobs for reminders and payroll-period tasks.

## 4. Logical modules
1. Identity and access.
2. Organization and branches.
3. Employee and skills.
4. Courses, classes, students.
5. Scheduling and availability.
6. Training.
7. Attendance.
8. Timesheet and payroll.
9. CMS and public leads.
10. Notifications and audit.
11. Reporting.

## 5. Multi-branch data isolation
Use organization_id on organization-owned records and branch_id where the record belongs to one branch. Use explicit join tables for employees who work across multiple branches. For sessions at partner sites, reference a location_id that belongs to a branch or is explicitly shared under an approved rule.

Never rely only on hiding UI elements. Every query and mutation must be authorized server-side and protected by RLS where applicable.

## 6. Critical business logic boundaries
These operations must be server-side transactions or equivalent trusted functions:
- Role assignment and privilege changes.
- Schedule publication and assignment.
- Attendance check-in/out state transitions.
- Attendance exception approval/rejection.
- Timesheet generation and approval.
- Payroll calculation, approval, lock, and adjustment.
- Audit-log creation for privileged actions.

## 7. Attendance geolocation
- Mobile app requests location only after employee initiates check-in/out.
- Capture latitude, longitude, accuracy in meters, server timestamp, session/location reference, and result.
- Calculate geofence distance server-side.
- Apply configured radius and accuracy policy.
- If GPS accuracy is worse than configured threshold, mark Pending Review rather than treating it as valid.
- Do not claim GPS proves identity or is impossible to spoof.
- Optional QR code can add presence evidence but is not a replacement for authorization.

## 8. Payroll calculation architecture
- Store effective-dated pay rules/rates.
- Build payroll from approved timesheet entries, not raw GPS events.
- Preserve a calculation snapshot: input IDs, rate/rule version, units, adjustments, formula, and totals.
- Lock payroll runs after approval.
- Correct locked periods through adjustment entries/runs; do not overwrite history.

## 9. Environments and deployment
- Local development.
- Staging environment with anonymized/synthetic data.
- Production environment.
- Separate Supabase projects or isolated environments.
- CI checks: lint, typecheck, unit tests, integration tests, build.
- Web deployment on Vercel or equivalent.
- Mobile builds through Expo EAS or equivalent.
- Database migrations committed to version control.

## 10. Repository recommendation
Use a monorepo:
- `apps/public-web`
- `apps/admin-web`
- `apps/mobile`
- `packages/ui`
- `packages/types`
- `packages/validation`
- `packages/business-rules`
- `supabase/migrations`
- `supabase/functions`
- `docs`
- `tests`

A shared package may contain types and validation schemas, but client-side shared code must never include privileged business secrets.


---

# Role and Permission Matrix

## 1. Authorization model
Use RBAC plus scoped access:
- Role: what actions a user may perform.
- Permission: granular action, e.g. `schedule.assign`.
- Scope: organization, assigned branch, own records, or assigned class.
- Effective dates: role and branch assignments can start/end.
- Multiple roles: a user can hold multiple roles.

Default-deny: if no explicit permission/scope grant exists, deny.

## 2. Initial roles
### Super Admin
- Organization-wide configuration.
- Manage branches, users, roles, permissions, integrations.
- Full access to operational records.
- Privileged payroll access only with explicit permission and audit.

### Center Manager
- Manage assigned branch operations.
- View branch dashboard, staff, schedules, classes, attendance, and branch reports.
- Approve schedule changes and attendance exceptions within branch scope.
- Payroll approval only if separately granted.

### Academic Manager
- Manage courses, curriculum, classes, teaching sessions, teacher assignments.
- View employee skills and availability needed for scheduling.
- Review teaching reports and academic progress.
- No salary/rate access by default.

### HR / Operations
- Manage employee records within scope.
- Review attendance and timesheets.
- Configure or maintain pay rates only if explicitly granted.
- Prepare payroll runs; approval/locking should be segregated where practical.

### Teacher / Coach
- View own profile and assigned schedules.
- Submit availability/unavailability.
- Acknowledge schedule and request swaps/leave.
- Check in/out for own eligible sessions.
- Submit teaching reports.
- View own released timesheet/pay statement if enabled.

### Teaching Assistant
- View assigned support sessions.
- Check in/out for own assigned sessions if enabled.
- Submit support report and relevant class notes.
- No schedule assignment, employee administration, or payroll access by default.

## 3. Permission catalog (initial)
- `organization.manage`
- `branch.read`, `branch.manage`
- `location.read`, `location.manage`
- `user.invite`, `user.deactivate`
- `role.assign`, `permission.manage`
- `employee.read`, `employee.manage`
- `employee.salary.read`, `employee.salary.manage`
- `skill.manage`
- `course.read`, `course.manage`
- `class.read`, `class.manage`
- `student.read`, `student.manage`
- `schedule.read`, `schedule.create`, `schedule.assign`, `schedule.publish`, `schedule.change`
- `availability.submit`, `availability.review`
- `training.read`, `training.manage`, `training.attendance.manage`
- `attendance.check_in`, `attendance.read_own`, `attendance.read_branch`, `attendance.review`, `attendance.adjust`
- `timesheet.read_own`, `timesheet.read_branch`, `timesheet.review`, `timesheet.approve`
- `payroll.read`, `payroll.prepare`, `payroll.approve`, `payroll.lock`, `payroll.export`
- `cms.manage`
- `lead.read`, `lead.manage`
- `report.read_branch`, `report.read_org`, `report.export`
- `audit.read`

## 4. Scope rules
- Own: only records where user is the employee/owner.
- Assigned class/session: records linked to a class/session where user is assigned.
- Branch: only branches explicitly assigned to the user.
- Organization: organization-wide, reserved for explicit grants.
- Salary/payroll: separate permission even if user has general HR or manager role.

## 5. Separation of duties
Recommended controls:
- A person should not approve their own attendance exception.
- A person should not approve their own timesheet adjustment.
- Payroll preparer and final approver should be different users where staffing permits.
- Role/permission changes require audit log and ideally second-person approval for privileged roles.
- Emergency access must be time-limited and audited.


---

# Core Business Workflows

## 1. Employee onboarding
1. Authorized manager/HR creates employee profile.
2. System invites user to activate account.
3. HR assigns employee code, employment status, branch membership, and effective dates.
4. Manager assigns one or more roles with explicit scope.
5. Employee completes profile and reviews policies.
6. Skills/certifications are added and verified.

## 2. Availability submission and manager scheduling
1. Employee submits recurring or date-specific availability.
2. Availability is Submitted; it is not a shift.
3. Manager reviews availability and staffing needs.
4. Manager creates teaching sessions and assigns teacher/assistant.
5. System checks overlap, required staffing, employee status, branch/location, and skills.
6. Manager publishes schedule.
7. Employee receives notification and acknowledges.
8. Changes after publication create a new revision and notify affected employees.

## 3. Shift change / replacement
1. Employee submits change request with reason and proposed replacement if known.
2. Manager reviews eligibility, skills, availability, and overlap.
3. Manager approves or rejects.
4. On approval, assignment changes atomically and both employees are notified.
5. Original assignment and approval history remain auditable.

## 4. Teaching attendance
1. Employee opens an assigned session in mobile app.
2. App displays eligible check-in window and configured location.
3. Employee explicitly taps Check-in.
4. App requests location permission and obtains a location fix.
5. Server validates session assignment, time window, state transition, coordinates, accuracy, and geofence.
6. Server records evidence and result.
7. If outside radius, poor accuracy, missing GPS, or other exception, record Pending Review; do not silently approve.
8. Employee checks out after the session using the same controlled process.
9. Authorized manager/HR reviews exceptions with reason.
10. Approved attendance feeds timesheet generation.

## 5. Training attendance
Training events use the same attendance evidence model, but are linked to training_participants rather than teaching sessions. Training compensation, if any, must be explicitly configured as a payable work type.

## 6. Teaching report
1. After session, teacher submits completion status, topics covered, notes, issues, and optional media.
2. Assistant can submit supporting notes if permitted.
3. Academic Manager reviews exceptions or incomplete reports.
4. Report is linked to session and class.

## 7. Timesheet close
1. At period end, system generates draft timesheet entries from approved attendance and eligible work events.
2. HR reviews missing check-outs, exceptions, cancellations, late changes, and adjustments.
3. Employee may view own draft or raise a dispute if enabled.
4. HR submits timesheet for approval.
5. Authorized manager approves or returns for correction.
6. Approved timesheets become payroll inputs.

## 8. Payroll run
1. HR selects period and scope.
2. System snapshots approved timesheet entries and effective pay rules.
3. System calculates regular pay, per-session pay, allowances, approved overtime, deductions, and adjustments according to configured policy.
4. HR reviews calculation details and exceptions.
5. Authorized approver approves.
6. Payroll run is locked.
7. Export is generated with restricted access.
8. Later corrections are processed as adjustment entries/runs.

## 9. Public inquiry
1. Visitor submits inquiry/trial-class/workshop form.
2. Server validates, rate-limits, and stores the lead.
3. Lead is assigned to an authorized staff member.
4. Staff records contact attempts and outcome.
5. Lead can be converted to enrollment in a later phase.


---

# Logical Database Schema

This is a logical baseline. Final SQL types, indexes, constraints, RLS policies, and migration order must be reviewed before implementation.

## 1. Conventions
- Primary keys: UUID.
- Timestamps: `timestamptz`, stored in UTC.
- Money: integer minor units (e.g. VND đồng as integer) or `numeric(18,2)`; choose one convention and apply consistently. For VND, integer VND is recommended.
- Soft archive for business records where history matters.
- Every organization-owned row includes `organization_id`.
- Branch-owned rows include `branch_id` where applicable.
- Do not store computed payroll totals as the only source of truth; retain calculation details.

## 2. Identity and organization
### organizations
`id, name, legal_name, timezone, currency, settings_json, created_at`

### profiles
`user_id (auth.users FK), display_name, phone, avatar_path, status, created_at, updated_at`

### employees
`id, organization_id, user_id, employee_code, full_name, work_email, phone, employment_type, employment_status, start_date, end_date, created_at, updated_at`

### branches
`id, organization_id, code, name, address, timezone, status`

### locations
`id, organization_id, branch_id, name, address, latitude, longitude, geofence_radius_m, max_accepted_accuracy_m, location_type, status`

### employee_branch_assignments
`id, organization_id, employee_id, branch_id, effective_from, effective_to, is_primary`

### roles / permissions
`roles(id, organization_id, code, name)`
`permissions(id, code, description)`
`role_permissions(role_id, permission_id)`
`user_role_assignments(id, user_id, role_id, scope_type, scope_id, effective_from, effective_to, granted_by)`

## 3. Employee capability
### skills
`id, organization_id, code, name, description`

### employee_skills
`id, employee_id, skill_id, proficiency_level, verified_by, verified_at, expires_at`

### employee_documents
`id, employee_id, document_type, storage_path, visibility_level, expires_at, created_by`

## 4. Education
### courses
`id, organization_id, code, name, description, age_min, age_max, status`

### course_versions
`id, course_id, version, effective_from, effective_to, curriculum_json, status`

### classes
`id, organization_id, branch_id, location_id, course_id, code, name, start_date, end_date, status`

### students
`id, organization_id, full_name, date_of_birth, status`

### class_enrollments
`id, class_id, student_id, start_date, end_date, status`

### teaching_sessions
`id, organization_id, branch_id, class_id, location_id, starts_at, ends_at, status, published_at, created_by, revision`

### session_staff
`id, session_id, employee_id, assignment_role, assignment_status, acknowledged_at`

### teaching_reports
`id, session_id, employee_id, completion_status, topics_covered, notes, issues, submitted_at, reviewed_by, reviewed_at`

## 5. Scheduling
### availability_entries
`id, organization_id, employee_id, branch_id (nullable), starts_at, ends_at, availability_type, status, note, submitted_at, reviewed_by, reviewed_at`

### schedule_change_requests
`id, session_id, requester_employee_id, proposed_employee_id, reason, status, reviewed_by, reviewed_at`

### schedule_revisions
`id, session_id, revision, before_json, after_json, changed_by, change_reason, created_at`

## 6. Training
### training_events
`id, organization_id, branch_id, location_id, title, facilitator_employee_id, starts_at, ends_at, capacity, status`

### training_participants
`id, training_event_id, employee_id, registration_status, attendance_status, completion_status`

## 7. Attendance
### attendance_records
`id, organization_id, employee_id, work_item_type, work_item_id, location_id, check_in_at, check_out_at, check_in_latitude, check_in_longitude, check_in_accuracy_m, check_out_latitude, check_out_longitude, check_out_accuracy_m, check_in_geofence_result, check_out_geofence_result, status, review_status, created_at`

### attendance_events
`id, attendance_record_id, event_type, server_timestamp, client_timestamp, latitude, longitude, accuracy_m, device_metadata_json, result_code, created_by`

### attendance_adjustment_requests
`id, attendance_record_id, employee_id, requested_change_json, reason, status, reviewed_by, reviewed_at, reviewer_note`

## 8. Timekeeping and payroll
### pay_profiles
`id, organization_id, employee_id, effective_from, effective_to, currency, status`

### pay_rate_rules
`id, pay_profile_id, work_type, calculation_method, rate_amount, unit, overtime_multiplier, effective_from, effective_to, rule_version`

### pay_components
`id, organization_id, code, name, component_type, taxable_flag, active`

### timesheet_periods
`id, organization_id, period_start, period_end, status, created_by`

### timesheet_entries
`id, period_id, employee_id, source_type, source_id, work_date, units, unit_type, base_amount, adjustment_amount, status, approved_by, approved_at`

### timesheet_adjustments
`id, timesheet_entry_id, amount, units_delta, reason, created_by, approved_by, approved_at`

### payroll_runs
`id, organization_id, period_id, scope_json, status, calculated_at, approved_by, approved_at, locked_at, rule_snapshot_version`

### payroll_items
`id, payroll_run_id, employee_id, gross_amount, deduction_amount, net_amount, calculation_snapshot_json`

### payroll_item_lines
`id, payroll_item_id, component_code, description, quantity, rate, amount, source_reference`

### payroll_adjustments
`id, employee_id, original_payroll_run_id, adjustment_run_id, amount, reason, approved_by`

## 9. CMS, CRM, notifications, audit
### cms_pages / cms_posts
Store slug, title, body, SEO fields, status, author, published_at.

### leads
`id, organization_id, name, phone, email, inquiry_type, message, source, status, assigned_to, created_at`

### notifications
`id, user_id, type, title, body, data_json, read_at, created_at`

### audit_logs
`id, organization_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, reason, ip_address, created_at`

## 10. Key constraints and indexes
- Prevent overlapping active staff assignments for the same employee and time range where business rules require it.
- Prevent duplicate check-in for the same employee/work item.
- Ensure `check_out_at >= check_in_at`.
- Ensure session location belongs to the correct organization and permitted branch.
- Index `organization_id`, `branch_id`, `employee_id`, `starts_at`, `status`, and foreign keys used in filters.
- Use PostgreSQL exclusion constraints or transactional conflict checks for schedule overlap.
- Payroll run must reference immutable snapshots of approved inputs/rules.
- Restrict access to salary, employee documents, and student personal data.


---

# Attendance and Payroll Rules

## 1. Attendance principles
- Attendance is linked to a scheduled teaching session or approved training/work event.
- A user can only submit attendance for their own eligible assignment.
- Location is collected only when the user initiates check-in/out.
- GPS is evidence, not identity proof.
- The server timestamp is authoritative; client timestamp is diagnostic.
- Raw attendance evidence is retained; corrections are separate reviewed records.

## 2. Geofence evaluation
Inputs:
- Configured location latitude/longitude.
- Configured geofence radius in meters.
- Configured maximum acceptable GPS accuracy.
- Submitted coordinates and reported accuracy.

Suggested initial policy for pilot testing (must be configurable):
- Radius: 100 m default per location.
- Maximum accepted accuracy: 50 m.
- If accuracy exceeds threshold: Pending Review.
- If measured distance exceeds radius: Outside Geofence / Pending Review.
- If location permission is denied or no fix is available: Manual Exception Required.
- Do not automatically mark a rejected GPS attempt as absent without review.

Distance should be calculated server-side using a geodesic formula (e.g. PostGIS geography distance or a tested Haversine implementation).

## 3. Attendance windows and states
Attendance windows must be configured by organization/branch/work type. Suggested pilot defaults:
- Check-in opens 30 minutes before planned start.
- Late threshold is configurable; do not hardcode globally.
- Check-out opens near or after planned end, with configurable early checkout policy.

Suggested state model:
`Not Started -> Checked In -> Checked Out`
Review status:
`Not Required | Pending Review | Approved | Rejected | Correction Requested`

Business status:
`On Time | Late | Early Leave | Outside Geofence | Low Accuracy | Missing GPS | Absent | Cancelled`

An exception can be approved only by an authorized reviewer. Reviewer cannot approve their own exception.

## 4. Manual exception workflow
Examples:
- GPS unavailable.
- GPS accuracy too poor.
- Employee was sent to an alternate location.
- Device battery/network issue.
- Manager-approved offsite work.

Employee submits reason and supporting details. Reviewer checks schedule, location, and other evidence, then approves/rejects with a mandatory note. Every decision is audited.

## 5. Timesheet generation
- Only approved attendance and eligible approved work events feed payable time.
- Raw GPS records do not directly determine pay.
- Canceled sessions, no-shows, substitutions, and partial sessions require explicit policy.
- A teaching report may be required before a session becomes eligible for timesheet generation.
- All manual time adjustments require reason and approval.

## 6. Payroll configuration
Support these calculation methods:
- Hourly: approved payable hours × effective hourly rate.
- Per session: eligible completed session × effective session rate.
- Fixed allowance: configured amount per eligible event/period.
- Overtime: only if policy and approval rules are configured.
- Deductions: only approved and legally reviewed components.

Each employee may have effective-dated rates by work type, such as:
- Teaching.
- Assistant teaching.
- Internal training.
- Competition coaching.
- Approved travel/allowance.
- Other approved work.

## 7. Payroll lifecycle
`Draft -> Calculated -> In Review -> Approved -> Locked -> Exported`

- Recalculation before approval must create a new calculation version or replace draft snapshot with audit.
- Locked payroll is immutable.
- Post-lock corrections use adjustment entries or a subsequent adjustment run.
- Payroll export and payslips require restricted permissions.
- Record calculation inputs, rule version, formula, rounding, and line items.

## 8. Required decisions before production
Confirm pay frequency, pay basis by role, rates, overtime, cancellations, substitutions, late/early rules, training compensation, allowances, deductions, tax/insurance handling, approval chain, rounding, and payslip visibility. The platform must not invent legal payroll rules.


---

# API Contract and Service Boundaries

## 1. General conventions
- JSON request/response.
- HTTPS only.
- Authenticated endpoints require a valid user session.
- Server validates identity, role, scope, payload, and state transition.
- Use consistent error shape: `{ code, message, details?, request_id }`.
- Use pagination for collection endpoints.
- Use idempotency keys for operations that must not duplicate (attendance, payroll generation).
- Never expose service-role secrets to web/mobile clients.

## 2. Suggested service groups
### Identity and organization
- `GET /me`
- `GET /me/permissions`
- `GET /branches`
- `POST /branches`
- `GET /locations`
- `POST /locations`

### Employees
- `GET /employees`
- `POST /employees`
- `PATCH /employees/{id}`
- `POST /employees/{id}/roles`
- `POST /employees/{id}/branch-assignments`

### Availability and scheduling
- `POST /availability`
- `GET /availability`
- `POST /availability/{id}/submit`
- `POST /availability/{id}/review`
- `POST /sessions`
- `POST /sessions/{id}/assign-staff`
- `POST /sessions/{id}/publish`
- `POST /sessions/{id}/change-requests`
- `POST /change-requests/{id}/review`

### Attendance
- `POST /attendance/check-in`
- `POST /attendance/check-out`
- `GET /attendance/me`
- `GET /attendance/review-queue`
- `POST /attendance/{id}/exception-review`
- `POST /attendance/{id}/adjustment-requests`

### Timesheet and payroll
- `POST /timesheets/generate`
- `GET /timesheets`
- `POST /timesheets/{id}/submit`
- `POST /timesheets/{id}/approve`
- `POST /payroll-runs`
- `POST /payroll-runs/{id}/calculate`
- `POST /payroll-runs/{id}/approve`
- `POST /payroll-runs/{id}/lock`
- `POST /payroll-runs/{id}/export`

### Public CMS and leads
- `GET /public/pages/{slug}`
- `GET /public/courses`
- `POST /public/leads`

## 3. Attendance request example
`POST /attendance/check-in`
```json
{
  "session_id": "uuid",
  "location_id": "uuid",
  "latitude": 21.0,
  "longitude": 105.8,
  "accuracy_m": 18.5,
  "client_timestamp": "2026-12-22T09:00:00+07:00",
  "idempotency_key": "unique-client-generated-key"
}
```
Server derives employee identity from authenticated session. It must not trust an employee_id supplied by the client.

## 4. Payroll calculation response
Return a transparent breakdown:
- payroll_run_id
- employee_id (only to authorized caller)
- source timesheet entries
- work units
- rate/rule version
- component lines
- gross, deductions, net
- warnings/exceptions
- calculation timestamp

## 5. API security
- Validate all inputs server-side.
- Enforce permission and branch scope on every operation.
- Rate-limit public forms and sensitive endpoints.
- Prevent IDOR by checking ownership and scope.
- Use transactions for schedule assignment, attendance state changes, and payroll locking.
- Log privileged operations.


---

# UI/UX Guidelines

## 1. Product experience
The public website and internal management tools should have distinct visual systems while sharing brand tokens, typography, and core components.

## 2. Public website
Suggested sitemap:
- Home
- About the Center
- Learning Programs
- Robotics Projects
- Competitions and Achievements
- News and Events
- Teaching Team
- Contact / Register

Homepage sections:
1. Hero statement and primary CTA.
2. Center introduction and differentiators.
3. Learning pathways.
4. Hands-on projects and student outcomes.
5. Competition achievements.
6. Facilities and teaching environment.
7. Parent/student testimonials, if verified.
8. Latest news/events.
9. Contact and registration CTA.

Content should be authentic to the center. Do not invent awards, partnerships, testimonials, or student outcomes.

## 3. Admin web navigation
- Overview
- Organization / Branches / Locations
- Employees
- Courses
- Classes
- Schedule
- Availability
- Training
- Attendance
- Timesheets
- Payroll
- Assets
- Leads / CRM
- CMS
- Reports
- Settings / Audit

Navigation items are filtered by permissions, but route and API authorization remain mandatory.

## 4. Mobile app navigation
Recommended bottom tabs:
- Home
- Schedule
- Attendance
- Training
- Profile

Home screen:
- Next assigned session.
- Check-in eligibility/status.
- Today's schedule.
- Pending requests.
- Important notifications.

Attendance screen:
- Session and location details.
- Permission status.
- GPS accuracy and distance feedback in plain language.
- Check-in/out action.
- Exception request path.
- Attendance history.

## 5. UX states
Every data-driven screen must handle:
- Loading.
- Empty state.
- Error/retry.
- Permission denied.
- Offline/network interruption.
- Pending review.
- Success confirmation.
- Unauthorized access.

## 6. Design principles
- Mobile-first for employee actions.
- Desktop-first density for management tables and calendars.
- Clear status labels; never rely on color alone.
- Confirm destructive or payroll-lock actions.
- Show audit history for sensitive records.
- Use Vietnamese as initial UI language; keep localization-ready.
- Display timezone and local date/time clearly.
- Use accessible contrast, focus, and touch targets.


---

# Test Plan and Acceptance Criteria

## 1. Test layers
- Unit tests: calculations, permissions, geofence distance, state transitions.
- Integration tests: database, RLS, server workflows.
- End-to-end tests: web and mobile critical journeys.
- Security tests: role escalation, IDOR, branch isolation, secret exposure.
- Manual device tests: Android/iOS location permission and accuracy behavior.

## 2. Critical test scenarios
### Access control
- Teacher cannot view another employee's private attendance.
- Teacher cannot view salary or payroll.
- Center Manager sees only assigned branches.
- Academic Manager cannot access payroll unless explicitly granted.
- Deactivated user cannot access protected routes.
- User cannot grant themselves roles or change scope.

### Scheduling
- Same employee cannot be assigned to overlapping sessions.
- Manager cannot publish a session without required staff.
- Availability submission does not create an assignment.
- Schedule revision notifies affected employees.
- Shift swap requires approval and preserves history.

### Attendance
- Valid in-geofence check-in is recorded.
- Outside-geofence attempt becomes exception/pending review.
- Poor accuracy becomes pending review.
- GPS denied produces a clear manual exception path.
- Duplicate check-in is rejected idempotently.
- Employee cannot check in for another employee.
- Check-out before check-in is rejected.
- Reviewer cannot approve their own exception.
- Corrections preserve original evidence.

### Payroll
- Only approved eligible timesheet entries are included.
- Effective-dated rate selected correctly.
- Per-session and hourly rules calculate correctly.
- Adjustments require reason and approval.
- Locked payroll cannot be edited.
- Re-running calculation is traceable.
- Unauthorized user cannot view payroll export.

### Public website
- Inquiry form validates and rate-limits.
- CMS draft is not publicly visible.
- Published content has correct SEO metadata.
- Public pages are responsive and keyboard accessible.

## 3. Release gates
- All P0 automated tests pass.
- No critical/high security findings remain unresolved.
- RLS policy tests pass against real database roles.
- Payroll test fixtures reconcile exactly to expected values.
- Backup and restore procedure is tested.
- Mobile app tested on representative Android and iOS devices.
- Monitoring, error reporting, and support ownership are defined.


---

# Open Business and Technical Decisions

These decisions should be confirmed before production. Suggested values are proposals, not approved policy.

## A. Organization and branches
1. Exact branch list, addresses, timezones.
2. Can employees work across branches?
3. Are partner schools represented as locations under a branch or as external sites?
4. Who can create and deactivate branches/locations?

## B. Scheduling
1. Availability submission deadline and recurring pattern rules.
2. Does manager approval apply to availability or only to final assignment?
3. Employee acknowledgement deadline.
4. Minimum break between sessions and maximum daily hours.
5. Required teacher/assistant count by course.
6. Cancellation and replacement rules.
7. How are travel time and cross-branch travel handled?

## C. Attendance
1. Check-in opening window and late threshold.
2. Check-out policy and early leave threshold.
3. Geofence radius per location.
4. Maximum acceptable GPS accuracy.
5. Whether QR code is also required at selected sites.
6. Which roles can review exceptions?
7. Evidence retention period and employee privacy notice.
8. Offline behavior and manual exception process.

## D. Payroll
1. Pay frequency and payroll period.
2. Pay basis per role/work type: hourly, per session, monthly, or mixed.
3. Effective-dated rate ownership and approval.
4. Training and meeting compensation.
5. Travel allowance and other allowances.
6. Overtime, late arrival, early leave, cancellation, substitution policies.
7. Deduction components and legal review.
8. Payroll preparer, reviewer, final approver.
9. Rounding rules and currency convention.
10. Payslip visibility and export format.
11. Tax, insurance, and statutory reporting scope (if any).

## E. Mobile and distribution
1. Minimum Android/iOS versions.
2. Organization-owned or personal devices (BYOD).
3. App distribution: public stores, private distribution, or both.
4. Push notification provider and consent.
5. Device replacement and session revocation policy.

## F. Public website and CRM
1. Final brand name, logo, colors, typography.
2. Vietnamese only or bilingual.
3. Course catalog, age ranges, tuition display policy.
4. Lead assignment and follow-up SLA.
5. Consent and privacy text for public forms.
6. Domain, hosting ownership, analytics and SEO tools.

## G. Data governance
1. Data retention and deletion schedule.
2. Backup frequency and recovery objectives.
3. Who can export employee/student data?
4. Incident response and access review process.
5. Applicable Vietnamese privacy, employment, tax, and accounting requirements to be reviewed by qualified advisors.

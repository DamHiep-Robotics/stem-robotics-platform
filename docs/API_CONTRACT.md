# API Contract and Service Boundaries (v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). Implemented solely by **`apps/api`** (Node/TS modular monolith) with OpenAPI 3.1 generated from Zod schemas and consumed by both Web and Mobile via **`packages/api-client`**. Reference: `ADR-001`.

## 1. General Conventions
- Base path: **`/v1/...`** over HTTPS only.
- Request headers: `Authorization: Bearer <jwt>`, `X-Client-Platform` (`web` | `ios` | `android`), `X-App-Version`, `X-Request-Id`, `Idempotency-Key` (required on non-idempotent critical mutations).
- Standard error envelope: `{ code, message, details?, request_id }`.
- Pagination: consistent cursor/page pagination supporting both Web tables and Mobile infinite scroll.
- **Optimistic locking:** Mutable records return `version`; `PATCH` / `approve` / `lock` requests send `expected_version` and return **`409 Conflict`** on mismatch.
- **Identity safety:** `apps/api` always derives `actor_user_id`, `employee_id`, `organization_id`, and `server_timestamp` from the verified JWT and server clock.
- **Version check:** Returns **`426 Upgrade Required`** when `X-App-Version` is below `min_supported_version`.
- **Exports:** Server generates PDF/XLSX/CSV/ICS (with CSV formula sanitization), stores briefly in private Cloudflare R2, logs `data_export_logs`, returns short-lived signed URL.
- **No privileged secrets** in Web or Mobile bundles; no direct client mutations via Supabase PostgREST.

## 2. Endpoint Groups (`/v1`)

### System & App Lifecycle
- `GET /v1/health/live`, `GET /v1/health/ready`
- `GET /v1/app/version-policy`

### Identity, Sessions & Dynamic RBAC
- `GET /v1/me`, `GET /v1/me/permissions`
- `GET /v1/me/sessions`, `DELETE /v1/me/sessions/{id}`
- `POST /v1/me/device-tokens`, `DELETE /v1/me/device-tokens/{id}`
- `POST /v1/auth/invite`, `POST /v1/auth/deactivate/{userId}`
- `GET /v1/roles`, `POST /v1/roles`, `PATCH /v1/roles/{id}`, `GET /v1/permissions`, `PUT /v1/roles/{id}/permissions` *(step-up auth + anti-lockout + audit)*
- `POST /v1/employees/{id}/roles`, `DELETE /v1/employees/{id}/roles/{assignmentId}`

### Organization, Branches, Shared Locations & Policies
- `GET/PATCH /v1/organization`
- `GET/POST/PATCH /v1/branches`
- `GET/POST/PATCH /v1/locations`, `PUT /v1/locations/{id}/branches` (`branch_locations`)
- `GET/PUT /v1/policies/attendance`, `/v1/policies/scheduling`, `/v1/policies/report-compliance`, `/v1/policies/swap-quota`, `/v1/policies/general`
- `GET/POST/PATCH /v1/holidays`, `/v1/work-types`

### Employees & Capabilities
- `GET/POST/PATCH /v1/employees`, `GET/PATCH /v1/employees/{id}/private-profile`
- `POST /v1/employees/{id}/branch-assignments`
- `GET/POST/PATCH /v1/skills`, `POST /v1/employees/{id}/skills`
- `GET/POST/DELETE /v1/employees/{id}/documents` *(R2 signed URLs)*

### Courses, Classes, Students, Guardians & Student Attendance
- `GET/POST/PATCH /v1/courses`, `POST /v1/courses/{id}/versions`, `GET/POST/PATCH /v1/course-versions/{id}/lessons`, `PUT /v1/courses/{id}/staffing-requirements`
- `GET/POST/PATCH /v1/classes`, `GET/POST/DELETE /v1/classes/{id}/enrollments`
- `GET/POST/PATCH /v1/students`, `GET/POST /v1/students/{id}/guardians`, `PATCH /v1/guardians/{id}`
- `GET/POST /v1/students/{id}/consents`, `POST /v1/consents/{id}/revoke`
- `GET/PUT /v1/sessions/{id}/student-attendance` *(supports all 3 modes; idempotent)*
- `POST /v1/sessions/{id}/student-attendance/{studentId}/photo` *(signed upload, EXIF strip)*
- `GET/POST /v1/students/{id}/assessments` *(P1)*

### Availability, Scheduling, Shift Swaps & Leave
- `GET/POST/PATCH /v1/availability`, `POST /v1/availability/recurring`, `POST /v1/availability/{id}/submit`, `POST /v1/availability/{id}/withdraw`
- **`POST /v1/availability/review-batch`** *(scopes: `single_entry`, `week`, `month`, `employee_month`, `all_pending_in_scope`; NO manager edit endpoint exists)*
- `GET/POST/PATCH /v1/sessions`, `POST /v1/sessions/recurring`, `POST /v1/sessions/{id}/assign-staff`, `POST /v1/sessions/{id}/publish`, `POST /v1/sessions/{id}/acknowledge`, `POST /v1/sessions/{id}/cancel`, `GET /v1/sessions/{id}/revisions`
- **`GET /v1/sessions/{id}/replacement-candidates`** *(returns `available` & privacy-safe `unavailable` groups)*
- `POST /v1/sessions/{id}/change-requests`, **`POST /v1/change-requests/{id}/replacement-respond`**, `POST /v1/change-requests/{id}/review`
- `GET /v1/schedules/export` *(CSV/ICS)*
- `GET/POST/PATCH /v1/leave-types`, `GET/POST/PATCH /v1/leave-requests`, `POST /v1/leave-requests/{id}/submit`, `POST /v1/leave-requests/{id}/withdraw`, `POST /v1/leave-requests/{id}/review`

### Teaching Reports, Learning Logs & Compliance
- `GET/PUT /v1/sessions/{id}/teaching-report`, `POST /v1/sessions/{id}/teaching-report/media`
- `GET/PUT /v1/sessions/{id}/learning-logs` *(for `present` students when enabled)*
- `GET /v1/teaching-reports/review-queue`, `POST /v1/teaching-reports/{id}/review`
- `POST /v1/sessions/{id}/compliance/waive` *(mandatory reason + audit)*

### Training
- `GET/POST/PATCH /v1/training-events`, `POST /v1/training-events/{id}/participants`, `PUT /v1/training-events/{id}/attendance`, `POST /v1/training-events/{id}/complete`

### Staff Attendance
- `POST /v1/attendance/check-in`, `POST /v1/attendance/check-out` *(supports Mobile native GPS & Web Browser Geolocation 3A)*
- `POST /v1/attendance/qr-verify` *(P1 optional)*
- `GET /v1/me/attendance`, `GET /v1/attendance/review-queue`, `GET /v1/attendance/{id}/evidence`
- `POST /v1/attendance/{id}/exception-review`, `POST /v1/attendance/{id}/adjustment-requests`, `POST /v1/attendance/adjustments/{id}/review`

### Timesheets, Disputes & Hybrid Payroll
- `POST /v1/timesheets/generate`, `GET /v1/timesheets`, `GET /v1/me/timesheets`
- `POST /v1/timesheets/{id}/adjustments`, `POST /v1/timesheets/{id}/submit`, `POST /v1/timesheets/{id}/approve`, `POST /v1/timesheets/{id}/return`
- `POST /v1/timesheet-disputes`, `POST /v1/timesheet-disputes/{id}/review`
- `GET/POST/PATCH /v1/pay-profiles`, `/v1/pay-rate-rules`, `/v1/pay-components`
- `GET/POST /v1/payroll-runs`, `POST /v1/payroll-runs/{id}/calculate`, `POST /v1/payroll-runs/{id}/manual-lines` *(flexible tax/insurance/bonus entries)*, `POST /v1/payroll-runs/{id}/submit`, `POST /v1/payroll-runs/{id}/return`, `POST /v1/payroll-runs/{id}/approve`, `POST /v1/payroll-runs/{id}/lock` *(step-up auth + MFA)*, `POST /v1/payroll-runs/{id}/cancel`, `POST /v1/payroll-runs/{id}/adjustment-runs`, `POST /v1/payroll-runs/{id}/export`, **`POST /v1/payroll-runs/{id}/release-payslips`**
- `GET /v1/me/payslips`, `GET /v1/me/payslips/{id}/pdf`

### Assets (P1)
- `GET/POST/PATCH /v1/asset-categories`, `/v1/assets`
- `POST /v1/assets/{id}/assign`, `POST /v1/asset-assignments/{id}/return`
- `POST /v1/assets/{id}/issues`, `PATCH /v1/asset-maintenance/{id}`

### Public Website, CMS Admin & Leads/CRM
- Public (unauthenticated, Turnstile + rate limit): `GET /v1/public/pages/{slug}`, `GET /v1/public/courses`, `GET /v1/public/posts`, `GET /v1/public/team`, `POST /v1/public/leads`
- CMS Admin: `GET/POST/PATCH /v1/cms/pages`, `/v1/cms/posts`, `/v1/cms/team-profiles`, `/v1/cms/media` *(signed R2 upload)*, `POST /v1/cms/{type}/{id}/publish|unpublish|archive`, `GET /v1/cms/{type}/{id}/preview-token`
- CRM: `GET /v1/leads`, `PATCH /v1/leads/{id}`, `POST /v1/leads/{id}/activities`, `POST /v1/leads/export`

### Dashboard, Notifications, Reports & Audit
- `GET /v1/dashboard/summary`
- `GET /v1/notifications`, `POST /v1/notifications/{id}/read`, `POST /v1/notifications/read-all`, `GET/PUT /v1/notification-preferences`
- `GET /v1/reports/{type}` *(incl. `staff-adjustments`, `report-compliance`, `branch-payroll-cost`)*, `POST /v1/reports/{type}/export`
- `GET /v1/audit-logs`, `GET /v1/data-export-logs`

## 3. Sample Check-in Request
`POST /v1/attendance/check-in`
```json
{
  "session_id": "uuid",
  "location_id": "uuid",
  "latitude": 21.0285,
  "longitude": 105.8542,
  "accuracy_m": 18.5,
  "is_mocked_flag": false,
  "client_timestamp": "2026-12-23T09:00:00+07:00"
}
```
Headers: `Authorization: Bearer ...`, `X-Client-Platform: android`, `X-App-Version: 1.0.0`, `Idempotency-Key: uuid`.

# UI/UX Guidelines (v2.0-baseline)

**Status:** Approved architectural baseline (2026-12-23). Enforces **100% Feature Parity** between `apps/admin-web` and `apps/mobile` for all internal modules. Reference: `ADR-002`.

## 1. Visual Architecture
Public website and internal apps maintain distinct visual systems while sharing brand/status tokens from **`packages/design-tokens`**. Never rely on color alone for statuses — always pair with text labels/icons.

## 2. Public Website (`apps/public-web`)
Sitemap: Home · About · Learning Programs · Robotics Projects *(consent-verified media only)* · Competitions & Achievements · News & Events · Teaching Team *(`cms_team_profiles`, never `employees`)* · Contact / Register (Turnstile + privacy consent checkbox).  
Video optimization: embed long marketing videos via YouTube where appropriate.

## 3. Admin Web (`apps/admin-web`) Navigation
Filtered dynamically by `(permission_key, scope)` — API & RLS enforcement remain mandatory:
- Overview (Dashboard)
- Organization / Branches / Shared Locations / Policies
- Employees / Skills / Documents
- Roles & Dynamic Permissions
- Courses / Lessons / Classes / Students / Guardians / Consents
- Schedule / Availability Batch Review / Shift Swaps & Quotas / Leave
- Training
- Teaching Reports & Student Learning Logs
- Attendance (GPS check-in/out Web 3A + Exception Review Queue)
- Timesheets & Disputes
- Payroll & Payslips
- Assets / Robotics Kits *(P1)*
- Leads / CRM
- CMS & Media
- Reports & Exports
- Settings / Devices / Audit Logs

## 4. Native Mobile (`apps/mobile`) — Role-Adaptive 5-Tab Shell (100% Parity)
| Bottom Tab | Content (permission-filtered, zero dropped capabilities) |
|---|---|
| **1. Home** | Role-adaptive: Teachers/TAs see next session, 1-tap check-in, overdue report alerts; Managers/HR/Admin see branch KPIs, conflicts, and today's approval shortcuts. |
| **2. Schedule** | Personal/class/branch agenda & calendar, availability create/edit (employees only), 5-scope batch review (managers), recurring scheduling, 2-step swaps, leave requests, CSV/ICS export. |
| **3. Attendance** | Native foreground GPS (+ optional QR) check-in/out with plain-language distance/accuracy feedback, personal history, exception requests, **+ Review Queue sub-tab** with mini-map comparison. |
| **4. Inbox & Approvals** | Realtime notifications (deep links) **+ unified approval queue** (availability batches, swaps, leave, attendance exceptions, teaching reports, timesheets/disputes, payroll). |
| **5. More / Management** | Full access to every remaining authorized module: Branches/Locations (map pin + *"Use current location"*), Employees/Docs, Roles & Dynamic Permissions, Courses/Classes/Students/3-mode Attendance/Learning Logs, Training, Timesheets & Disputes, Payroll/Lock/Release/Payslips, CMS & Draft Preview WebView, Leads/CRM, Assets (P1), Reports, Settings/Devices, Audit Logs. |

## 5. Desktop → Mobile Adaptation Patterns (No Feature Removal)
- **Wide tables** → Card lists (3–5 key fields) + Filter/Sort bottom sheet + Detail stack.
- **Multi-staff calendar** → Agenda / Day-lane / Mini-month preserving all filters.
- **CMS Rich-Text Editor** → Shared structured JSON block editor + SEO accordion + Draft Preview WebView (short-lived token).
- **Geofence setup** → Full-screen map pin picker + radius slider + live GPS capture button.
- **Exports (PDF/XLSX/CSV/ICS)** → Server signed R2 URL → browser download (Web) / OS Share Sheet (Mobile).
- **Student attendance (`roster_with_photo`)** → Single-handed camera capture with automatic compression & EXIF stripping.
- **Teaching reports** → Shared card badge (*"Completed by [name]"*) preventing duplicate work.
- **Deep linking parity:** Identical semantic paths across Next.js App Router and Expo Router (e.g., `/attendance/exceptions/[id]`, `/payroll/runs/[id]`, `/sessions/[id]`).

## 6. High-Risk Action Confirmations
- Explicit impact confirmation modals on **Lock Payroll**, **Publish Schedule**, **Batch Approve Availability**, **Deactivate Employee**, and **Sensitive Permission Grants**.
- **Step-up authentication** (password/OTP) required for **Lock Payroll** and **Roles/Permissions changes**.

## 7. Required UX States & Offline Boundary
Every screen handles: **Loading · Empty · Error/Retry · Permission Denied · Unauthorized · Pending Review · Success · Conflict (`409` optimistic lock reload) · Offline/Network Interruption**.  
Offline boundary: read-only cache for current week's schedule + local teaching report draft; **no** offline auto-approved attendance (direct users to manual exception submission once online).  
Initial language: **Vietnamese** (localization-ready), explicit local timezone formatting, accessible contrast and touch targets.

# Open Policy, Operational & Vendor Decisions (v2.0-baseline)

**Status:** Architectural & workflow blockers from Review v1.0 are **CLOSED** (recorded in `docs/adr/` and `docs/DECISIONS_AND_UPDATES_V2.md`).  
Remaining items below are **operational parameters, vendor selections, and legal/accounting sign-offs** to confirm during implementation/before production — **do not hardcode guessed values**.

## A. Closed Decisions (Reference Summary)
- Single-Organization, Multi-Branch (`organization_id` retained) · Assets = P1 (fully specified) · Guardians/Consents, 3-mode Student Attendance & Leave = P0 · 100% Parity for all internal modules + CMS/CRM + draft preview WebView.
- Backend API = Option B (`apps/api` modular monolith `/v1` + Supabase Auth/DB/PostGIS/RLS/Realtime).
- Mobile 5-tab Role-Adaptive Shell · Web GPS Attendance = Option 3A · BYOD + optional local biometric unlock.
- Dynamic Configurable RBAC (6 roles = editable seed presets, 5 guardrails) · P0 MFA for privileged roles.
- Shared partner schools (`branch_locations`) · Employee-only availability editing + 5-scope manager batch approval.
- Pre-planned lessons + shared teaching reports (no manual `topics_covered`) + optional student learning logs (`present` students) + configurable 12h/50% & 24h/100% tiers + 1h prior reminders.
- 2-step shift swaps (available + unavailable privacy-safe suggestions) + configurable adjustment quota · Missing Check-out flag · Online training skips GPS.
- Hybrid payroll (`monthly`, `hourly`, `per_session`, allowances/over-quota/weekend call-in), flexible accountant tax/insurance lines, `branch_id` allocation, `timesheet_disputes`, immutable locked runs, separate `payslips` release.
- Hosting = `ap-southeast-1` (Singapore) + Cloudflare R2 (`$0` egress, optional Drive/OneDrive backup P1/P2) · `docs/` + `docs/adr/` as Single Source of Truth.

## B. Operational Parameters to Configure (Before Pilot / Production)
1. **Organization & Branches:** Exact branch list, addresses, partner schools (`branch_locations`), holidays, operating hours.
2. **Scheduling & Availability:** Availability submission deadline, schedule acknowledgement deadline, minimum break between sessions, max daily teaching hours, default staffing requirements per course.
3. **Attendance (`attendance_policies`):** Check-in open window, late/early thresholds, default geofence radius & `max_accepted_accuracy_m` per location, which locations require rotating QR, hours before `Missing Check-out` flag.
4. **Reports, Learning Logs & Swap Quotas:** Confirm exact `applies_to_roles` for report compliance deductions (lead teacher only vs both), confirm whether `late` students count as requiring learning logs, exact `swap_quota_policies` numbers (`month`/`quarter`/`year`, penalty/warning mode), cancellation `payroll_treatment`.
5. **Leave (`leave_types`):** Exact leave type catalog, paid/unpaid flags, advance notice rules, attachment requirements.
6. **Payroll:** Pay frequency/cut-off dates, exact rates/allowances/quotas per employee/role, rounding rule (nearest 1,000 VND / 1 VND / etc.), export template format (Excel/PDF).
7. **Assets (P1):** Track individual spare parts or kit-level only; cross-branch transfer/take-home approval rule.
8. **Guardians & Privacy:** Exact retention periods for student attendance photos (`roster_with_photo`), raw GPS coordinates, HR documents, and payroll records.

## C. Vendor & Tooling Selections (Before Phase 1 / Phase 6)
1. Hosting provider for `apps/api` in Singapore (`Fly.io` / `Cloud Run` / `Railway`).
2. Map provider for geofence pickers (Google Maps / Mapbox / OpenStreetMap).
3. Email provider (Resend / AWS SES / SMTP) & confirmation of Expo Push Service.
4. Error monitoring provider with PII scrubbing (e.g., Sentry) & anti-spam CAPTCHA (Cloudflare Turnstile).
5. Optional Drive/OneDrive backup target (P1/P2).
6. Final brand identity (name, logo, colors, typography), domain ownership, Vietnamese-only vs bilingual UI.
7. Confirmation on minimum Android/iOS OS versions matching chosen Expo SDK at scaffold time.

## D. Mandatory Legal & Accounting Review (Before Production Go-Live)
1. Vietnamese personal data & children's data protection compliance (GPS evidence, student photos, guardian consents, **cross-border transfer notice** for `ap-southeast-1` hosting & Cloudflare R2).
2. Legal/contract structuring of **report-compliance deductions (50%/100%)** and **over-quota swap penalties** (e.g., completion-bonus KPI vs wage deduction under Vietnamese Labor Code).
3. Accounting review of payroll tax/insurance manual entry workflow, rounding, payslip format, and statutory retention periods.
4. Cleanup decision on legacy duplicate root files (`MASTER_SPECIFICATION.md`, `STEM_ROBOTICS_MASTER_SPECIFICATION.md`) — kept untouched until explicitly authorized by the project owner.

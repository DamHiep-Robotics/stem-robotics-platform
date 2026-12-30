# Logical Database Schema (v2.0-baseline)

**Status:** Approved logical baseline (2026-12-23). Final SQL migrations, indexes, PostGIS setup, RLS policies, and triggers are implemented in Phase 1+. References: `ADR-001` through `ADR-006`.

## 1. Conventions
- **Primary keys:** `uuid` (`gen_random_uuid()`).
- **Timestamps:** `timestamptz`, stored in UTC; displayed in branch/user timezone.
- **Money (VND):** **`bigint`** (never 32-bit `integer`, never floating point).
- **Time duration:** **`duration_minutes` (`integer`)**; explicit rounding policy saved in calculation snapshots.
- **Coordinates:** **PostGIS `geography(Point, 4326)`** (plus validated `latitude`/`longitude` DTO fields at API boundary).
- **Tenant & Branch isolation:** **`organization_id`** on **all** organization-owned and child tables (composite FKs `(organization_id, parent_id)` where appropriate) — Single-Organization Multi-Branch now, SaaS-ready later. **`branch_id`** on work-location entities for RLS scoping and cost allocation.
- **No free polymorphic FKs:** Use explicit nullable FK columns + `CHECK (num_nonnulls(...) = 1)` instead of `(entity_type, entity_id)` strings for relational records.
- **Concurrency & lifecycle:** Standard `created_at`, `updated_at`, `created_by`, `updated_by`, `version integer DEFAULT 1` (optimistic locking), and `archived_at` (soft archive) on mutable business tables.
- **Immutability:** `REVOKE UPDATE, DELETE` + DB triggers on `audit_logs`, `attendance_events`, `schedule_revisions`, and locked payroll tables.

## 2. System Infrastructure & Dynamic Policies
- `app_version_policies(id, platform [ios|android], min_supported_version, latest_version, update_mode [none|soft|force], store_url, message, updated_by, updated_at)`
- `idempotency_keys(id, organization_id, key, scope, request_hash, response_status, response_body_json, expires_at, created_at)` — `UNIQUE(organization_id, scope, key)`
- `device_tokens(id, organization_id, user_id, platform [ios|android|web], token, device_label, last_seen_at, revoked_at, created_at)`
- `notification_preferences(id, organization_id, user_id, event_type, in_app_enabled, push_enabled, email_enabled, updated_at)`
- `data_export_logs(id, organization_id, branch_id [nullable], actor_user_id, export_type, filter_json, row_count, file_storage_key, ip_address, client_platform, created_at)`
- `policy_settings(id, organization_id, branch_id [nullable], policy_key, value_json, version, updated_by, updated_at)` *(includes `sod_mode`: `strict` | `escalate_to_super_admin` | `break_glass_with_audit`)*
- `attendance_policies(id, organization_id, branch_id [nullable], work_type_id [nullable], check_in_open_before_min, late_threshold_min, early_leave_threshold_min, missing_checkout_flag_after_min, default_geofence_radius_m, default_max_accuracy_m, require_qr, policy_version, active, updated_at)`
- `scheduling_policies(id, organization_id, branch_id [nullable], availability_deadline_rule_json, acknowledge_deadline_hours, min_break_between_sessions_min, max_daily_teaching_min, updated_at)`
- `work_types(id, organization_id, code, name, is_payable_default, active)` — `UNIQUE(organization_id, code)`
- `holidays(id, organization_id, branch_id [nullable], holiday_date, name, day_multiplier_note, active)`
- `branch_operating_hours(id, organization_id, branch_id, weekday [0..6], open_time, close_time, is_closed)`

## 3. Identity, Dynamic RBAC & Organization
- `organizations(id, name, legal_name, timezone, currency, settings_json, created_at, updated_at)`
- `profiles(user_id [auth.users FK], display_name, avatar_key, status, mfa_required_override, last_active_at, created_at, updated_at)`
- `employees(id, organization_id, user_id [nullable FK], employee_code, full_name, work_email, phone, employment_type, employment_status, start_date, end_date, version, archived_at, created_at, updated_at)` — `UNIQUE(organization_id, employee_code)`, `UNIQUE(organization_id, user_id) WHERE user_id IS NOT NULL`.
- `employee_private_profiles(employee_id PK, organization_id, national_id_number, tax_code, bank_name, bank_account_number, bank_account_holder, emergency_contact_name, emergency_contact_phone, home_address, personal_email, updated_by, updated_at)` *(isolated from general employee profile for column-level security via RLS)*.
- `branches(id, organization_id, code, name, address, timezone, status, version, archived_at, created_at, updated_at)` — `UNIQUE(organization_id, code)`
- `locations(id, organization_id, name, address, geo_point geography(Point,4326), geofence_radius_m, max_accepted_accuracy_m, qr_enabled, location_type [branch_campus|partner_school|external], status, version, archived_at, created_at, updated_at)` — `CHECK (geofence_radius_m > 0 AND max_accepted_accuracy_m > 0)`
- **`branch_locations(id, organization_id, branch_id, location_id, is_primary_owner, status, effective_from, effective_to)`** — enables shared partner schools across multiple branches (`UNIQUE(branch_id, location_id, effective_from)`).
- `employee_branch_assignments(id, organization_id, employee_id, branch_id, effective_from, effective_to, is_primary, created_at)` — `CHECK (effective_to IS NULL OR effective_to > effective_from)`
- `roles(id, organization_id, code, name, description, is_system_role, is_protected, status, permission_version, version, created_at, updated_at)` — `UNIQUE(organization_id, code)`
- `permissions(id, code, module_code, description_vi, is_sensitive, allowed_scopes text[])` — `UNIQUE(code)` *(intentionally excludes `availability.edit_others`)*.
- `role_permissions(organization_id, role_id, permission_id, granted_scope [own|assigned_class|branch|org], granted_by, granted_at)` — `PK(role_id, permission_id)`
- `user_role_assignments(id, organization_id, user_id, role_id, scope_type [own|assigned_class|branch|org], scope_branch_id [nullable], scope_class_id [nullable], effective_from, effective_to, status [active|revoked], granted_by, revoked_by, revoked_at, revoke_reason, created_at)` — explicit FK scope checks.

## 4. Employee Capabilities
- `skills(id, organization_id, code, name, description, status)` — `UNIQUE(organization_id, code)`
- `employee_skills(id, organization_id, employee_id, skill_id, proficiency_level, verified_by, verified_at, expires_at)` — `UNIQUE(employee_id, skill_id)`
- `employee_documents(id, organization_id, employee_id, document_type, storage_key, mime_type, size_bytes, visibility_level, expires_at, created_by, created_at)` *(Cloudflare R2 private key)*.

## 5. Education, Guardians, Consents & Student Attendance
- `courses(id, organization_id, code, name, description, age_min, age_max, default_student_attendance_mode [headcount_only|roster_checklist|roster_with_photo], default_requires_learning_log boolean, status, version, archived_at, created_at, updated_at)` — `UNIQUE(organization_id, code)`
- `course_versions(id, organization_id, course_id, version_no, effective_from, effective_to, curriculum_json, status, created_at)`
- `course_lessons(id, organization_id, course_version_id, lesson_order, code, title, objectives, duration_minutes, materials_json)` *(pre-planned lessons referenced by `teaching_sessions`)*.
- `course_staffing_requirements(id, organization_id, course_id, assignment_role, min_count, max_students_per_staff)`
- `classes(id, organization_id, branch_id, location_id, course_id, course_version_id, code, name, start_date, end_date, student_attendance_mode, requires_student_learning_log, status, version, archived_at, created_at, updated_at)` — `UNIQUE(organization_id, code)`
- `students(id, organization_id, student_code, home_branch_id, full_name, nickname, date_of_birth, note, status, version, archived_at, created_at, updated_at)` — `UNIQUE(organization_id, student_code)`
- `student_guardians(id, organization_id, full_name, phone, email, relationship_note, status, created_at, updated_at)`
- `student_guardian_links(id, organization_id, student_id, guardian_id, relationship, is_primary, is_emergency_contact)` — `UNIQUE(student_id, guardian_id)`
- `guardian_consents(id, organization_id, student_id, guardian_id, consent_type [data_processing|communication|media_public], policy_version, status [granted|revoked], evidence_source [form|paper_scan|in_person], evidence_storage_key [nullable], granted_at, revoked_at, recorded_by)`
- `class_enrollments(id, organization_id, branch_id, class_id, student_id, start_date, end_date, status)` — `UNIQUE(class_id, student_id, start_date)`
- `session_recurrence_rules(id, organization_id, branch_id, class_id, location_id, weekday_mask, start_time, end_time, starts_on, ends_on, timezone, created_by, created_at)`
- `teaching_sessions(id, organization_id, branch_id, class_id, location_id, recurrence_rule_id [nullable], course_lesson_id [nullable], planned_lesson_title, planned_lesson_notes, make_up_of_session_id [nullable], work_type_id, starts_at, ends_at, status [draft|published|in_progress|completed|cancelled], cancel_reason, payroll_treatment, published_at, created_by, revision, version, created_at, updated_at)` — `CHECK (ends_at > starts_at)`
- `session_staff(id, organization_id, branch_id, session_id, employee_id, assignment_role, assignment_status, acknowledged_at, version)` — `UNIQUE(session_id, employee_id)`
- `session_headcount_reports(id, organization_id, branch_id, session_id, expected_count, present_count, absent_count, note, recorded_by, recorded_at, updated_at, version)` — `UNIQUE(session_id)` *(for `headcount_only` mode)*.
- `student_attendance(id, organization_id, branch_id, session_id, student_id, status [present|absent_unexcused|absent_excused|late|left_early], photo_storage_key [nullable], photo_captured_at [nullable], check_in_note, marked_by, marked_at, updated_at, version)` — `UNIQUE(session_id, student_id)` *(for `roster_checklist` & `roster_with_photo`)*.
- `student_assessments(id, organization_id, branch_id, class_id, student_id, assessment_date, rubric_json, note, recorded_by, created_at)` *(P1)*.

## 6. Teaching Reports, Learning Logs & Compliance Policies
- **`teaching_reports(id, organization_id, branch_id, session_id, completion_status [completed|partial|interrupted], notes, issues, submitted_by_employee_id, last_edited_by, submitted_at, reviewed_by, reviewed_at, version, created_at, updated_at)`** — **`UNIQUE(session_id)`** (1 staff suffices; **no manual `topics_covered`**).
- `teaching_report_media(id, organization_id, teaching_report_id, storage_key, media_type [image|document|video], size_bytes, uploaded_by, created_at)` *(R2 private key, EXIF stripped)*.
- **`student_learning_logs(id, organization_id, branch_id, class_id, session_id, student_id, note, skill_tags text[], media_keys text[], status [draft|submitted|reviewed], submitted_by_employee_id, submitted_at, reviewed_by, reviewed_at, version, created_at, updated_at)`** — **`UNIQUE(session_id, student_id)`** (required for `present` students only when class enables `requires_student_learning_log`).
- `report_compliance_policies(id, organization_id, branch_id [nullable], name, active, version, updated_by, updated_at)`
- `report_penalty_tiers(id, organization_id, policy_id, tier_order, overdue_minutes, reminder_lead_minutes, deduction_percent, applies_to_roles text[], active)` *(default seeds: tier 1 = 720m / 60m lead / 50%; tier 2 = 1440m / 60m lead / 100%)*.
- `session_report_compliance(id, organization_id, branch_id, session_id, policy_version, status [pending|completed_on_time|completed_tier_1|completed_tier_2|waived], completed_at, applied_tier_id [nullable], deduction_percent_snapshot, waived_by [nullable], waived_reason [nullable], waived_at [nullable], updated_at)` — `UNIQUE(session_id)`
- `session_report_notifications_sent(id, organization_id, session_id, tier_id, recipient_employee_id, sent_at)` — `UNIQUE(session_id, tier_id, recipient_employee_id)` (prevents duplicate reminders).

## 7. Availability, Batch Approvals, Shift Swaps, Quotas & Leave
- `availability_recurrence_rules(id, organization_id, employee_id, weekday_mask, start_time, end_time, starts_on, ends_on, timezone, status, created_at)`
- `availability_entries(id, organization_id, employee_id, branch_id [nullable], recurrence_rule_id [nullable], supersedes_entry_id [nullable FK], starts_at, ends_at, availability_type, status [draft|submitted|approved|rejected|withdrawn|superseded], note, submitted_at, reviewed_by, reviewed_at, review_batch_id [nullable], reviewer_note, version, created_at, updated_at)` — `CHECK (ends_at > starts_at)`.
- `availability_review_batches(id, organization_id, branch_id [nullable], review_scope [single_entry|week|month|employee_month|all_pending_in_scope], filter_json, decision [approve|reject], reason, affected_count, reviewed_by, created_at)`
- `schedule_change_requests(id, organization_id, branch_id, session_id, requester_employee_id, proposed_employee_id [nullable], request_type [swap|replacement], reason, status [pending_replacement_consent|replacement_declined|pending_manager_approval|approved|rejected|cancelled], replacement_responded_at, replacement_note, reviewed_by, reviewed_at, reviewer_note, exempt_from_quota boolean DEFAULT false, exempt_reason, exempt_by, version, created_at, updated_at)`
- `swap_quota_policies(id, organization_id, branch_id [nullable], applies_to_roles text[], period_type [month|quarter|year], max_adjustments, over_quota_action [block_request|allow_with_warning|allow_with_penalty], penalty_amount_vnd bigint [nullable], penalty_note, active, version, updated_at)`
- `staff_adjustment_logs(id, organization_id, branch_id, employee_id, session_id, change_request_id [nullable], adjustment_type, exempt_from_quota boolean, over_quota_flag boolean, applied_penalty_vnd bigint, recorded_at)`
- `schedule_revisions(id, organization_id, branch_id, session_id, revision, before_json, after_json, changed_by, change_reason, created_at)` *(immutable)*.
- `leave_types(id, organization_id, code, name, is_paid_flag, requires_attachment, active)`
- `leave_requests(id, organization_id, branch_id [nullable], employee_id, leave_type_id, starts_at, ends_at, reason, attachment_storage_key [nullable], status [draft|submitted|approved|rejected|withdrawn|cancelled], reviewed_by, reviewed_at, reviewer_note, version, created_at, updated_at)` — `CHECK (ends_at > starts_at)`
- `leave_session_impacts(id, organization_id, branch_id, leave_request_id, session_id, resolution_status [pending_replacement|reassigned|cancelled_session], resolved_by, resolved_at)`
- **`employee_busy_slots(id, organization_id, employee_id, source_session_id [nullable], source_training_id [nullable], source_leave_id [nullable], starts_at, ends_at, slot_type [teaching|training|leave], active)`** — `CHECK (num_nonnulls(source_session_id, source_training_id, source_leave_id) = 1)` + GiST index & transactional `pg_advisory_xact_lock` preventing double booking across all 3 sources.

## 8. Training
- `training_events(id, organization_id, branch_id, location_id [nullable for online], title, delivery_mode [in_person|online|hybrid], facilitator_employee_id, starts_at, ends_at, capacity, work_type_id, status, version, created_at, updated_at)` — `CHECK (ends_at > starts_at)`
- `training_participants(id, organization_id, branch_id, training_event_id, employee_id, registration_status, attendance_status, completion_status, confirmed_by, confirmed_at)` — `UNIQUE(training_event_id, employee_id)`

## 9. Staff Attendance (Immutable Evidence & Snapshots)
- `attendance_records(id, organization_id, branch_id, employee_id, session_id [nullable], training_participant_id [nullable], location_id [nullable], check_in_at, check_out_at, check_in_point geography(Point,4326), check_out_point geography(Point,4326), check_in_accuracy_m, check_out_accuracy_m, location_lat_snapshot, location_lng_snapshot, geofence_radius_snapshot_m, max_accuracy_snapshot_m, computed_in_distance_m, computed_out_distance_m, policy_version, client_platform [web|ios|android], check_in_geofence_result, check_out_geofence_result, status, review_status, missing_checkout_flagged_at [nullable], version, created_at, updated_at)` — `CHECK (num_nonnulls(session_id, training_participant_id) = 1)`, `CHECK (check_out_at IS NULL OR check_out_at >= check_in_at)`, partial unique index preventing duplicate active check-in per `(employee_id, session_id / training_participant_id)`.
- `attendance_events(id, organization_id, attendance_record_id, event_type, server_timestamp, client_timestamp, geo_point geography(Point,4326), accuracy_m, is_mocked_flag boolean, client_platform, device_metadata_json, result_code, idempotency_key, created_by)` *(immutable — every attempt recorded)*.
- `attendance_adjustment_requests(id, organization_id, branch_id, attendance_record_id, employee_id, requested_change_json, reason, evidence_storage_key [nullable], status [submitted|approved|rejected], reviewed_by, reviewed_at, reviewer_note, version, created_at)`
- `attendance_qr_tokens(id, organization_id, location_id, token_hash, valid_from, valid_to, created_by)` *(P1 optional rotating QR)*.

## 10. Timekeeping & Hybrid Payroll
- `pay_profiles(id, organization_id, employee_id, effective_from, effective_to, currency, standard_workdays int[], monthly_hour_quota int [nullable], monthly_session_quota int [nullable], status, version, created_at, updated_at)`
- `pay_rate_rules(id, organization_id, pay_profile_id, work_type_id [nullable], calculation_method [monthly|hourly|per_session|allowance|bonus|deduction], day_type_scope [any|workday|weekend|holiday], quota_threshold_type [none|monthly_hours|monthly_sessions], rate_amount_vnd bigint, unit, effective_from, effective_to, rule_version, status)`
- `pay_components(id, organization_id, code, name, component_type [earning|allowance|bonus|deduction|tax|insurance], is_accounting_manual boolean, taxable_flag boolean [nullable], active)`
- `timesheet_periods(id, organization_id, period_start, period_end, status [open|review|locked], created_by, locked_at, version)`
- `timesheet_entries(id, organization_id, branch_id, period_id, employee_id, attendance_record_id [nullable], training_participant_id [nullable], leave_request_id [nullable], work_type_id, work_date, duration_minutes integer, units numeric(10,4), unit_type, compliance_deduction_pct numeric(5,2) DEFAULT 0, status [draft|submitted|approved|returned], approved_by, approved_at, version, created_at)` — `branch_id` ensures branch cost allocation.
- `timesheet_adjustments(id, organization_id, branch_id, timesheet_entry_id, duration_minutes_delta integer, amount_delta_vnd bigint, reason, created_by, approved_by, approved_at, status)`
- `timesheet_disputes(id, organization_id, branch_id, timesheet_entry_id, employee_id, reason, attachment_storage_key [nullable], status [submitted|under_review|resolved_adjusted|rejected], reviewed_by, reviewed_at, reviewer_note, version, created_at, updated_at)`
- `payroll_runs(id, organization_id, period_id, scope_type [org|branch], scope_branch_id [nullable], run_type [regular|adjustment], status [draft|calculated|in_review|returned|approved|locked|exported|cancelled], calculated_at, approved_by, approved_at, locked_at, rule_snapshot_version, rounding_policy_json, created_by, version, created_at)`
- **`payroll_run_inputs(id, organization_id, payroll_run_id, timesheet_entry_id, is_adjustment boolean DEFAULT false)`** — partial unique index on `timesheet_entry_id` across non-cancelled/non-adjustment runs prevents **double payment**.
- `payroll_items(id, organization_id, payroll_run_id, employee_id, gross_amount_vnd bigint, deduction_amount_vnd bigint, net_amount_vnd bigint, calculation_snapshot_json)`
- `payroll_item_lines(id, organization_id, branch_id, payroll_item_id, component_code, description, quantity numeric(12,4), rate_vnd bigint, amount_vnd bigint, source_reference_type, source_reference_id, entered_by [nullable for manual tax/insurance], reason [nullable])`
- `payroll_adjustments(id, organization_id, employee_id, original_payroll_run_id, adjustment_run_id, amount_vnd bigint, reason, approved_by, created_at)`
- **`payslips(id, organization_id, payroll_run_id, payroll_item_id, employee_id, released_at [nullable], released_by [nullable], viewed_at [nullable], pdf_storage_key [nullable])`** — `UNIQUE(payroll_run_id, employee_id)` (decouples `released_at` from `locked_at`).

## 11. CMS, Leads/CRM, Notifications, Audit & Assets (P1)
- `cms_pages`, `cms_posts`: `id, organization_id, slug, title, body_json (structured blocks), seo_json, status [draft|published|archived], author_id, published_by, published_at, version, created_at, updated_at`
- `cms_team_profiles(id, organization_id, employee_id [nullable], display_name, title, bio_json, photo_storage_key, consent_confirmed boolean, display_order, status)` *(public teaching team — never expose `employees`)*.
- `cms_media(id, organization_id, storage_key, media_type, size_bytes, linked_student_ids uuid[], uploaded_by, created_at)` *(checks `guardian_consents.media_public` before public use)*.
- `leads(id, organization_id, branch_id [nullable], name, phone, email, inquiry_type, message, source, consent_granted boolean, consent_version, status, assigned_to, converted_student_id [nullable], created_at, updated_at)`
- `lead_activities(id, organization_id, branch_id [nullable], lead_id, activity_type [call|message|email|visit|trial_booking|note|status_change], summary, outcome, next_follow_up_at, created_by, created_at)`
- `notifications(id, organization_id, user_id, type, title, body, deep_link_path, data_json, read_at, created_at)`
- `audit_logs(id, organization_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, reason, request_id, client_platform, ip_address, user_agent, created_at)` *(immutable)*.
- **Assets (P1):** `asset_categories`, `assets`, `asset_assignments`, `asset_maintenance_logs` (fully specified in `DECISIONS_AND_UPDATES_V2.md` §1.2).

## 12. Key Indexes & Database Protections
- GiST spatial index on `locations.geo_point`; GiST range index on `employee_busy_slots(employee_id, tstzrange(starts_at, ends_at))`.
- B-tree indexes on `(organization_id, branch_id, status)`, `(employee_id, starts_at)`, foreign keys used in joins/RLS, and `(period_id, employee_id)`.
- SQL triggers enforcing immutability on `audit_logs`, `attendance_events`, `schedule_revisions`, and locked `payroll_runs` / `payroll_items` / `payroll_item_lines` / `payroll_run_inputs`.
- Helper function `is_active_user()` + `has_permission(perm_key, scope, branch_id, class_id)` defined with `SECURITY DEFINER` and `SET search_path = ''`.

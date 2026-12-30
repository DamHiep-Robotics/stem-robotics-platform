import type {
  AuthUserContext,
  AvailabilityReviewScope,
  AvailabilityStatus,
  DayTypeScope,
  LeaveRequestStatus,
  PayCalculationMethod,
  PayrollRunStatus,
  PermissionGrant,
  ScopeLevel,
  StudentAttendanceMode,
  StudentAttendanceStatus,
  SwapOverQuotaAction,
  SwapRequestStatus,
  TrainingDeliveryMode,
} from "@stem/types";

export interface DemoBranch {
  id: string;
  code: string;
  name: string;
  address: string;
  timezone: string;
  status: "active" | "inactive";
}

export interface DemoLocation {
  id: string;
  name: string;
  short_name: string;
  address: string;
  google_maps_url: string;
  latitude: number;
  longitude: number;
  geofence_radius_m: number;
  max_accepted_accuracy_m: number;
  qr_enabled: boolean;
  location_type: "branch_campus" | "partner_school" | "external";
  branch_ids: string[];
}

export interface DemoClassFormatItem {
  code: string;
  label: string;
  description: string;
}

export interface DemoRole {
  id: string;
  code: string;
  name: string;
  description: string;
  is_protected: boolean;
  permission_version: number;
  permissions: Array<{ permission_key: string; granted_scope: ScopeLevel }>;
}

export interface DemoEmployee {
  id: string;
  user_id: string;
  employee_code: string;
  full_name: string;
  work_email: string;
  phone: string;
  employment_type: "full_time" | "part_time";
  employment_status: "active" | "inactive";
  branch_ids: string[];
  role_ids: string[];
  skills: string[];
  teaching_capabilities: string[];
  home_area: string;
  mfa_verified: boolean;
  title_vi: string;
  private_profile: {
    national_id_number: string;
    tax_code: string;
    bank_name: string;
    bank_account_number: string;
    emergency_contact_phone: string;
    home_address: string;
  };
}

export interface DemoStudent {
  id: string;
  student_code: string;
  full_name: string;
  date_of_birth: string;
  guardian_name: string;
  guardian_phone: string;
  media_public_consent: boolean;
}

export type ClassFormat = string;
export type ScheduleCadence = "weekly" | "biweekly" | "two_on_two_off";
export type ClassPlanningMode = "fixed_count" | "monthly";

export interface DemoClass {
  id: string;
  code: string;
  name: string;
  course_name: string;
  class_format: ClassFormat;
  lesson_coefficient: number;
  branch_id: string;
  location_id: string;
  room_name: string;
  schedule_days: number[];
  start_time: string;
  end_time: string;
  schedule_cadence: ScheduleCadence;
  planning_mode: ClassPlanningMode;
  total_sessions: number | null;
  generated_until_date: string | null;
  schedule_text: string;
  default_kit_name: string;
  default_kit_quantity: number;
  default_teacher_employee_id: string | null;
  default_assistant_employee_id: string | null;
  default_assistant_employee_ids: string[];
  student_attendance_mode: StudentAttendanceMode;
  student_attendance_modes: StudentAttendanceMode[];
  requires_student_learning_log: boolean;
  publish_status: "draft" | "published";
  student_ids: string[];
}

export interface DemoRoomHandover {
  status: "pending" | "completed";
  checklist_note: string;
  media: Array<{
    name: string;
    kind: "image" | "video";
    resolution: "720p HD";
    visibility: "private_internal_only";
    parent_visible: false;
    uploaded_at: string;
  }>;
  completed_by_employee_id: string | null;
  completed_at: string | null;
}

export interface DemoSession {
  id: string;
  class_id: string;
  branch_id: string;
  location_id: string;
  room_name: string;
  planned_lesson_title: string;
  starts_at: string;
  ends_at: string;
  day_type: Exclude<DayTypeScope, "any">;
  duration_minutes: number;
  status: "draft" | "published" | "completed" | "cancelled";
  teacher_employee_id: string | null;
  assistant_employee_id: string | null;
  assistant_employee_ids: string[];
  acknowledged_by_employee_ids: string[];
  conflict_override_reason: string | null;
  conflict_override_by: string | null;
  kit_name: string;
  kit_quantity: number;
  revision: number;
  version: number;
  headcount_report: {
    expected_count: number;
    present_count: number;
    absent_count: number;
    note: string;
    recorded_by: string | null;
  } | null;
  student_attendance: Array<{
    student_id: string;
    status: StudentAttendanceStatus;
    photo_name: string | null;
    note: string;
  }>;
  teaching_report: {
    completion_status: "completed" | "partial" | "interrupted";
    notes: string;
    issues: string;
    media_names: string[];
    submitted_by_employee_id: string;
    submitted_at: string;
  } | null;
  room_handover: DemoRoomHandover | null;
  learning_logs: Array<{
    student_id: string;
    note: string;
    submitted_by_employee_id: string;
    submitted_at: string;
  }>;
  compliance: {
    status: "pending" | "completed_on_time" | "completed_tier_1" | "completed_tier_2" | "waived";
    deduction_percent: number;
    overdue_hours: number;
    reminder_stage: "none" | "reminded_11h" | "reminded_23h";
    waived_by: string | null;
    waived_reason: string | null;
  };
}

export interface DemoAvailability {
  id: string;
  employee_id: string;
  branch_id: string;
  starts_at: string;
  ends_at: string;
  note: string;
  status: AvailabilityStatus;
  supersedes_id: string | null;
  pending_action?: "edit" | "delete" | null;
  reviewer_id: string | null;
  reviewer_note: string | null;
  reviewed_at: string | null;
}

export interface DemoSwapRequest {
  id: string;
  session_id: string;
  requester_employee_id: string;
  proposed_employee_id: string;
  reason: string;
  status: SwapRequestStatus;
  exempt_from_quota: boolean;
  reminder_count: number;
  last_reminded_at: string | null;
  reviewer_note: string | null;
  created_at: string;
}

export interface DemoLeaveRequest {
  id: string;
  employee_id: string;
  submitted_by_employee_id: string;
  branch_id: string;
  leave_type: string;
  starts_at: string;
  ends_at: string;
  reason: string;
  status: LeaveRequestStatus;
  impacted_session_ids: string[];
  reviewer_note: string | null;
  created_at: string;
}

export interface DemoAttendanceRecord {
  id: string;
  employee_id: string;
  branch_id: string;
  session_id: string | null;
  training_id: string | null;
  location_id: string | null;
  client_platform: "web" | "ios" | "android";
  check_in_at: string;
  check_out_at: string | null;
  latitude_snapshot: number | null;
  longitude_snapshot: number | null;
  location_lat_snapshot: number | null;
  location_lng_snapshot: number | null;
  computed_distance_m: number | null;
  geofence_radius_snapshot_m: number | null;
  max_accuracy_snapshot_m: number | null;
  accuracy_m: number | null;
  geofence_result:
    | "within_geofence"
    | "outside_geofence"
    | "low_accuracy"
    | "missing_gps"
    | "online_confirmed";
  evaluated_reason_vi: string;
  review_status: "not_required" | "pending_review" | "approved" | "rejected";
  missing_checkout_flag: boolean;
  note: string;
  reviewed_by: string | null;
  reviewer_note: string | null;
}

export interface DemoTraining {
  id: string;
  title: string;
  branch_id: string;
  delivery_mode: TrainingDeliveryMode;
  facilitator_employee_id: string;
  starts_at: string;
  ends_at: string;
  participant_ids: string[];
  confirmed_ids: string[];
}

export interface DemoTimesheetEntry {
  id: string;
  employee_id: string;
  branch_id: string;
  session_id: string;
  work_date: string;
  duration_minutes: number;
  day_type: Exclude<DayTypeScope, "any">;
  work_type: "teaching" | "assistant" | "training";
  compliance_deduction_pct: number;
  status: "draft" | "approved";
  dispute: {
    reason: string;
    status: "submitted" | "resolved_adjusted" | "rejected";
    reviewer_note: string | null;
  } | null;
}

export interface DemoPayRule {
  employee_id: string;
  method: PayCalculationMethod;
  rate_vnd: number;
  day_type_scope: DayTypeScope;
  label: string;
}

export interface DemoPayProfile {
  employee_id: string;
  standard_workdays: string;
  monthly_hour_quota: number;
  rules: DemoPayRule[];
}

export interface DemoPayrollLine {
  branch_id: string;
  employee_id: string;
  component_code: string;
  description: string;
  amount_vnd: number;
  source_ref: string;
  is_manual: boolean;
}

export interface DemoPayrollRun {
  id: string;
  period_label: string;
  scope_type: "org" | "branch";
  scope_branch_id: string | null;
  status: PayrollRunStatus;
  created_by_user_id: string;
  confirmation_requested_at: string | null;
  confirmed_employee_ids: string[];
  locked_at: string | null;
  released_at: string | null;
  lines: DemoPayrollLine[];
  next_period_adjustments: Array<{
    id: string;
    original_payroll_run_id: string;
    employee_id: string;
    amount_vnd: number;
    reason: string;
    created_by_name: string;
    created_at: string;
  }>;
  version: number;
}

export interface DemoLead {
  id: string;
  name: string;
  phone: string;
  email: string;
  branch_id: string;
  inquiry_type: string;
  message: string;
  consent_granted: boolean;
  status: "new" | "contacted" | "trial_booked" | "enrolled";
  activities: Array<{ note: string; by: string; at: string }>;
  created_at: string;
}

export interface DemoAsset {
  id: string;
  asset_code: string;
  name: string;
  category: string;
  branch_id: string;
  status: "available" | "assigned" | "in_maintenance";
  assigned_to: string | null;
  issues: string[];
}

export interface DemoNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  deep_link_path: string;
  read_at: string | null;
  created_at: string;
}

export interface DemoAuditLog {
  id: string;
  actor_user_id: string;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  reason: string;
  before_summary: string;
  after_summary: string;
  client_platform: string;
  created_at: string;
}

export interface DemoDataExportLog {
  id: string;
  actor_name: string;
  export_type: string;
  row_count: number;
  client_platform: string;
  created_at: string;
}

export interface DemoStore {
  organization: { id: string; name: string; timezone: string; currency: string };
  policies: {
    sod_mode: "strict" | "escalate_to_super_admin" | "break_glass_with_audit";
    report_tier_1_hours: number;
    report_tier_1_deduction_pct: number;
    report_tier_2_hours: number;
    report_tier_2_deduction_pct: number;
    reminder_lead_hours: number;
    swap_quota_max_per_month: number;
    swap_over_quota_action: SwapOverQuotaAction;
    swap_penalty_vnd: number;
  };
  branches: DemoBranch[];
  locations: DemoLocation[];
  class_formats: DemoClassFormatItem[];
  permission_catalog: Array<{ key: string; module: string; label_vi: string; is_sensitive: boolean }>;
  roles: DemoRole[];
  employees: DemoEmployee[];
  students: DemoStudent[];
  classes: DemoClass[];
  sessions: DemoSession[];
  availabilities: DemoAvailability[];
  availability_batches: Array<{
    id: string;
    scope: AvailabilityReviewScope;
    decision: "approve" | "reject";
    count: number;
    reviewed_by: string;
    reason: string;
    created_at: string;
  }>;
  swap_requests: DemoSwapRequest[];
  staff_adjustment_logs: Array<{
    id: string;
    employee_id: string;
    session_id: string;
    reason: string;
    exempt_from_quota: boolean;
    at: string;
  }>;
  leave_requests: DemoLeaveRequest[];
  trainings: DemoTraining[];
  attendance_records: DemoAttendanceRecord[];
  timesheet_entries: DemoTimesheetEntry[];
  pay_profiles: DemoPayProfile[];
  payroll_runs: DemoPayrollRun[];
  cms_team_profiles: Array<{ id: string; display_name: string; title: string; bio: string; specialty: string }>;
  cms_courses: Array<{ id: string; code: string; name: string; age_range: string; summary: string; lessons: number }>;
  cms_projects: Array<{ id: string; title: string; summary: string; consent_verified: boolean; tag: string }>;
  leads: DemoLead[];
  assets: DemoAsset[];
  notifications: DemoNotification[];
  audit_logs: DemoAuditLog[];
  data_export_logs: DemoDataExportLog[];
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const DAY_SHORT_VI: Record<number, string> = {
  1: "T2",
  2: "T3",
  3: "T4",
  4: "T5",
  5: "T6",
  6: "T7",
  7: "CN",
};

export function calcDurationMinutes(startTime: string, endTime: string): number {
  const [sh = 0, sm = 0] = startTime.split(":").map(Number);
  const [eh = 0, em = 0] = endTime.split(":").map(Number);
  return (eh * 60 + em) - (sh * 60 + sm);
}

export function formatScheduleText(days: number[], startTime: string, endTime: string): string {
  const uniq = [...new Set(days)].filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b);
  const dayStr = uniq.map((d) => DAY_SHORT_VI[d] ?? "").filter(Boolean).join(", ");
  return dayStr ? `${dayStr} · ${startTime}–${endTime}` : `${startTime}–${endTime}`;
}

function isoWeekday(dateIso: string): number {
  const d = new Date(`${dateIso}T12:00:00+07:00`).getDay();
  return d === 0 ? 7 : d;
}

function addDaysStr(dateIso: string, delta: number): string {
  const d = new Date(`${dateIso}T12:00:00+07:00`);
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseDecimalLocale(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  const cleaned = String(raw ?? "").trim().replace(/\s+/g, "").replace(",", ".");
  if (!cleaned || !/^\d+(\.\d+)?$/.test(cleaned)) return NaN;
  return Number(cleaned);
}

export function parseGoogleMapsCoords(input: string): { lat: number; lng: number } | null {
  const s = String(input ?? "").trim();
  if (!s) return null;
  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        return { lat, lng };
      }
    }
  }
  return null;
}

export function cadenceAllowsWeek(cadence: ScheduleCadence, weekIdx: number): boolean {
  if (cadence === "biweekly") return weekIdx % 2 === 0;
  if (cadence === "two_on_two_off") return weekIdx % 4 < 2;
  return true;
}

export function generateClassSessions(
  cls: DemoClass,
  fromDateIso: string,
  weeks = 3,
  initialStatus: "draft" | "published" = "draft",
  opts?: { startLessonIndex?: number; maxSessions?: number | null; endDateIso?: string | null },
): DemoSession[] {
  const durationMinutes = calcDurationMinutes(cls.start_time, cls.end_time);
  if (durationMinutes <= 0 || cls.schedule_days.length === 0) return [];
  const results: DemoSession[] = [];
  const targetCount = opts?.maxSessions ?? (cls.planning_mode === "fixed_count" && cls.total_sessions ? cls.total_sessions : null);
  const maxDays = targetCount ? Math.min(365, Math.max(90, targetCount * 14)) : opts?.endDateIso ? 120 : Math.max(7, weeks * 7);
  let lessonIdx = opts?.startLessonIndex ?? 1;
  const startMonOffset = isoWeekday(fromDateIso) - 1;

  for (let i = 0; i < maxDays; i++) {
    const date = addDaysStr(fromDateIso, i);
    if (opts?.endDateIso && date > opts.endDateIso) break;
    const weekIdx = Math.floor((startMonOffset + i) / 7);
    if (!cadenceAllowsWeek(cls.schedule_cadence || "weekly", weekIdx)) continue;
    const wd = isoWeekday(date);
    if (!cls.schedule_days.includes(wd)) continue;
    const assistants = [...new Set(cls.default_assistant_employee_ids.filter(Boolean))];
    results.push({
      id: `ses-${cls.id}-${date}-${cls.start_time.replace(":", "")}-${lessonIdx}`,
      class_id: cls.id,
      branch_id: cls.branch_id,
      location_id: cls.location_id,
      room_name: cls.room_name || "P.101",
      planned_lesson_title: `${cls.name} — Buổi ${lessonIdx}`,
      starts_at: `${date}T${cls.start_time}:00+07:00`,
      ends_at: `${date}T${cls.end_time}:00+07:00`,
      day_type: wd === 6 || wd === 7 ? "weekend" : "workday",
      duration_minutes: durationMinutes,
      status: initialStatus,
      teacher_employee_id: cls.default_teacher_employee_id,
      assistant_employee_id: assistants[0] ?? null,
      assistant_employee_ids: assistants,
      acknowledged_by_employee_ids: [],
      conflict_override_reason: null,
      conflict_override_by: null,
      kit_name: cls.default_kit_name,
      kit_quantity: cls.default_kit_quantity,
      revision: 1,
      version: 1,
      headcount_report: null,
      student_attendance: cls.student_ids.map((sid) => ({
        student_id: sid,
        status: "present" as const,
        photo_name: null,
        note: "",
      })),
      teaching_report: null,
      room_handover: null,
      learning_logs: [],
      compliance: {
        status: "pending",
        deduction_percent: 0,
        overdue_hours: 0,
        reminder_stage: "none",
        waived_by: null,
        waived_reason: null,
      },
    });
    lessonIdx += 1;
    if (targetCount && results.length >= targetCount) break;
  }
  return results;
}

export function createSeedStore(): DemoStore {
  const store = {
    organization: {
      id: "org-1",
      name: "STEM Robotics Academy",
      timezone: "Asia/Ho_Chi_Minh",
      currency: "VND",
    },
    policies: {
      sod_mode: "escalate_to_super_admin",
      report_tier_1_hours: 12,
      report_tier_1_deduction_pct: 50,
      report_tier_2_hours: 24,
      report_tier_2_deduction_pct: 100,
      reminder_lead_hours: 1,
      swap_quota_max_per_month: 2,
      swap_over_quota_action: "allow_with_warning",
      swap_penalty_vnd: 100000,
    },
    branches: [
      {
        id: "br-q1",
        code: "Q1",
        name: "Cơ sở Quận 1",
        address: "12 Nguyễn Huệ, P. Bến Nghé, Q.1, TP.HCM",
        timezone: "Asia/Ho_Chi_Minh",
        status: "active",
      },
      {
        id: "br-q7",
        code: "Q7",
        name: "Cơ sở Quận 7",
        address: "88 Nguyễn Đức Cảnh, P. Tân Phong, Q.7, TP.HCM",
        timezone: "Asia/Ho_Chi_Minh",
        status: "active",
      },
    ],
    locations: [
      {
        id: "loc-q1",
        name: "Campus Quận 1",
        short_name: "Campus Q1",
        address: "12 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP.HCM",
        google_maps_url: "https://www.google.com/maps?q=10.7745,106.7035",
        latitude: 10.7745,
        longitude: 106.7035,
        geofence_radius_m: 100,
        max_accepted_accuracy_m: 50,
        qr_enabled: true,
        location_type: "branch_campus",
        branch_ids: ["br-q1"],
      },
      {
        id: "loc-q7",
        name: "Campus Quận 7",
        short_name: "Campus Q7",
        address: "88 Nguyễn Đức Cảnh, P. Tân Phong, Quận 7, TP.HCM",
        google_maps_url: "https://www.google.com/maps?q=10.7289,106.7082",
        latitude: 10.7289,
        longitude: 106.7082,
        geofence_radius_m: 120,
        max_accepted_accuracy_m: 50,
        qr_enabled: false,
        location_type: "branch_campus",
        branch_ids: ["br-q7"],
      },
      {
        id: "loc-abc",
        name: "Trường TH ABC",
        short_name: "TH ABC",
        address: "45 Trần Hưng Đạo, P. Cầu Ông Lãnh, Quận 1, TP.HCM",
        google_maps_url: "https://www.google.com/maps?q=10.7682,106.6951",
        latitude: 10.7682,
        longitude: 106.6951,
        geofence_radius_m: 150,
        max_accepted_accuracy_m: 60,
        qr_enabled: true,
        location_type: "partner_school",
        branch_ids: ["br-q1", "br-q7"],
      },
      {
        id: "loc-leloi",
        name: "Trường THCS Lê Lợi",
        short_name: "THCS Lê Lợi",
        address: "102 Nguyễn Thị Thập, P. Bình Thuận, Quận 7, TP.HCM",
        google_maps_url: "https://www.google.com/maps?q=10.7351,106.7165",
        latitude: 10.7351,
        longitude: 106.7165,
        geofence_radius_m: 140,
        max_accepted_accuracy_m: 60,
        qr_enabled: true,
        location_type: "partner_school",
        branch_ids: ["br-q7"],
      },
    ],
    class_formats: [
      { code: "chinh_khoa", label: "Chính khóa", description: "Lớp giảng dạy theo chương trình chính thức" },
      { code: "doi_tuyen", label: "Đội tuyển", description: "Lớp huấn luyện thi đấu Robotics" },
      { code: "clb", label: "CLB", description: "Câu lạc bộ ngoại khóa tại trường liên kết" },
      { code: "workshop", label: "Workshop", description: "Buổi trải nghiệm ngắn hạn / sự kiện" },
    ],
    permission_catalog: [
      { key: "organization.manage", module: "IAM", label_vi: "Quản trị tổ chức", is_sensitive: true },
      { key: "permission.manage", module: "IAM", label_vi: "Chỉnh ma trận quyền động", is_sensitive: true },
      { key: "role.assign", module: "IAM", label_vi: "Gán vai trò nhân sự", is_sensitive: true },
      { key: "audit.read", module: "IAM", label_vi: "Xem Audit Log", is_sensitive: true },
      { key: "branch.read", module: "Cơ sở", label_vi: "Xem cơ sở & địa điểm", is_sensitive: false },
      { key: "branch.manage", module: "Cơ sở", label_vi: "Thêm/sửa/đổi tên cơ sở", is_sensitive: false },
      { key: "branch.delete", module: "Cơ sở", label_vi: "Xóa/ngừng hoạt động cơ sở", is_sensitive: true },
      { key: "location.manage", module: "Cơ sở", label_vi: "Thêm/sửa/xóa địa điểm giảng dạy", is_sensitive: false },
      { key: "location.geofence.manage", module: "Cơ sở", label_vi: "Gắn định vị & chỉnh bán kính chấm công", is_sensitive: true },
      { key: "employee.read", module: "Nhân sự", label_vi: "Xem hồ sơ nhân sự", is_sensitive: false },
      { key: "employee.private.read", module: "Nhân sự", label_vi: "Xem CCCD / Ngân hàng / Thuế", is_sensitive: true },
      { key: "availability.submit", module: "Lịch rảnh", label_vi: "Tự tạo/sửa lịch rảnh cá nhân", is_sensitive: false },
      { key: "availability.review", module: "Lịch rảnh", label_vi: "Duyệt lịch rảnh (5 chế độ)", is_sensitive: false },
      { key: "schedule.read", module: "Lịch dạy", label_vi: "Xem lịch dạy", is_sensitive: false },
      { key: "schedule.swap_request", module: "Lịch dạy", label_vi: "Đề xuất đổi ca / dạy thay", is_sensitive: false },
      { key: "schedule.swap_review", module: "Lịch dạy", label_vi: "Duyệt đổi ca / dạy thay", is_sensitive: false },
      { key: "leave.submit", module: "Nghỉ phép", label_vi: "Gửi đơn xin nghỉ phép", is_sensitive: false },
      { key: "leave.review", module: "Nghỉ phép", label_vi: "Duyệt đơn nghỉ phép", is_sensitive: false },
      { key: "student.attendance.mark", module: "Học viên", label_vi: "Điểm danh học viên (3 chế độ)", is_sensitive: false },
      { key: "teaching_report.submit", module: "Báo cáo", label_vi: "Nộp báo cáo giảng dạy chung", is_sensitive: false },
      { key: "teaching_report.waive_penalty", module: "Báo cáo", label_vi: "Miễn trừ khấu trừ báo cáo", is_sensitive: true },
      { key: "attendance.check_in", module: "Chấm công", label_vi: "Check-in/out GPS", is_sensitive: false },
      { key: "attendance.review", module: "Chấm công", label_vi: "Duyệt ngoại lệ chấm công", is_sensitive: false },
      { key: "timesheet.read", module: "Bảng công", label_vi: "Xem bảng công", is_sensitive: false },
      { key: "timesheet.dispute.submit", module: "Bảng công", label_vi: "Gửi khiếu nại bảng công", is_sensitive: false },
      { key: "payroll.prepare", module: "Lương", label_vi: "Tính lương & thêm dòng kế toán", is_sensitive: true },
      { key: "payroll.lock", module: "Lương", label_vi: "Khóa bảng lương bất biến", is_sensitive: true },
      { key: "payroll.release_payslip", module: "Lương", label_vi: "Phát hành phiếu lương", is_sensitive: true },
      { key: "payroll.read_own", module: "Lương", label_vi: "Xem phiếu lương cá nhân", is_sensitive: false },
      { key: "payroll.export", module: "Lương", label_vi: "Xuất bảng lương CSV", is_sensitive: true },
      { key: "lead.manage", module: "CRM", label_vi: "Quản lý Leads tuyển sinh", is_sensitive: false },
      { key: "asset.manage", module: "Thiết bị", label_vi: "Quản lý bộ kit Robotics (P1)", is_sensitive: false },
    ],
    roles: [
      {
        id: "role-super-admin",
        code: "super_admin",
        name: "Super Admin",
        description: "Toàn quyền cấu hình, phân quyền động & phê duyệt cấp cao",
        is_protected: true,
        permission_version: 1,
        permissions: [
          { permission_key: "organization.manage", granted_scope: "org" },
          { permission_key: "permission.manage", granted_scope: "org" },
          { permission_key: "role.assign", granted_scope: "org" },
          { permission_key: "audit.read", granted_scope: "org" },
          { permission_key: "branch.read", granted_scope: "org" },
          { permission_key: "branch.manage", granted_scope: "org" },
          { permission_key: "branch.delete", granted_scope: "org" },
          { permission_key: "location.manage", granted_scope: "org" },
          { permission_key: "location.geofence.manage", granted_scope: "org" },
          { permission_key: "employee.read", granted_scope: "org" },
          { permission_key: "employee.private.read", granted_scope: "org" },
          { permission_key: "availability.review", granted_scope: "org" },
          { permission_key: "schedule.read", granted_scope: "org" },
          { permission_key: "schedule.swap_review", granted_scope: "org" },
          { permission_key: "leave.review", granted_scope: "org" },
          { permission_key: "student.attendance.mark", granted_scope: "org" },
          { permission_key: "teaching_report.waive_penalty", granted_scope: "org" },
          { permission_key: "attendance.review", granted_scope: "org" },
          { permission_key: "timesheet.read", granted_scope: "org" },
          { permission_key: "payroll.prepare", granted_scope: "org" },
          { permission_key: "payroll.lock", granted_scope: "org" },
          { permission_key: "payroll.release_payslip", granted_scope: "org" },
          { permission_key: "payroll.read_own", granted_scope: "own" },
          { permission_key: "payroll.export", granted_scope: "org" },
          { permission_key: "lead.manage", granted_scope: "org" },
          { permission_key: "asset.manage", granted_scope: "org" },
        ],
      },
      {
        id: "role-center-manager",
        code: "center_manager",
        name: "Center Manager",
        description: "Quản lý vận hành theo cơ sở được phân công (Q1)",
        is_protected: false,
        permission_version: 1,
        permissions: [
          { permission_key: "branch.read", granted_scope: "branch" },
          { permission_key: "location.manage", granted_scope: "branch" },
          { permission_key: "location.geofence.manage", granted_scope: "branch" },
          { permission_key: "employee.read", granted_scope: "branch" },
          { permission_key: "availability.review", granted_scope: "branch" },
          { permission_key: "schedule.read", granted_scope: "branch" },
          { permission_key: "schedule.swap_review", granted_scope: "branch" },
          { permission_key: "leave.review", granted_scope: "branch" },
          { permission_key: "student.attendance.mark", granted_scope: "branch" },
          { permission_key: "teaching_report.waive_penalty", granted_scope: "branch" },
          { permission_key: "attendance.review", granted_scope: "branch" },
          { permission_key: "timesheet.read", granted_scope: "branch" },
          { permission_key: "payroll.read_own", granted_scope: "own" },
          { permission_key: "lead.manage", granted_scope: "branch" },
          { permission_key: "asset.manage", granted_scope: "branch" },
        ],
      },
      {
        id: "role-academic-manager",
        code: "academic_manager",
        name: "Academic Manager",
        description: "Quản lý chương trình, lịch dạy, duyệt lịch rảnh & báo cáo học vụ",
        is_protected: false,
        permission_version: 1,
        permissions: [
          { permission_key: "branch.read", granted_scope: "org" },
          { permission_key: "employee.read", granted_scope: "org" },
          { permission_key: "availability.review", granted_scope: "org" },
          { permission_key: "schedule.read", granted_scope: "org" },
          { permission_key: "schedule.swap_review", granted_scope: "org" },
          { permission_key: "student.attendance.mark", granted_scope: "org" },
          { permission_key: "teaching_report.waive_penalty", granted_scope: "org" },
          { permission_key: "payroll.read_own", granted_scope: "own" },
          { permission_key: "asset.manage", granted_scope: "branch" },
        ],
      },
      {
        id: "role-hr",
        code: "hr_operations",
        name: "HR / Operations",
        description: "Nhân sự, chấm công, bảng công & tính lương (mặc định chưa bật Khóa lương để đảm bảo SoD)",
        is_protected: false,
        permission_version: 1,
        permissions: [
          { permission_key: "branch.read", granted_scope: "org" },
          { permission_key: "employee.read", granted_scope: "org" },
          { permission_key: "employee.private.read", granted_scope: "org" },
          { permission_key: "leave.review", granted_scope: "org" },
          { permission_key: "attendance.review", granted_scope: "org" },
          { permission_key: "timesheet.read", granted_scope: "org" },
          { permission_key: "payroll.prepare", granted_scope: "org" },
          { permission_key: "payroll.read_own", granted_scope: "own" },
          { permission_key: "payroll.export", granted_scope: "org" },
        ],
      },
      {
        id: "role-teacher",
        code: "teacher_coach",
        name: "Teacher / Coach",
        description: "Giáo viên giảng dạy, chấm công, lịch rảnh & báo cáo lớp",
        is_protected: false,
        permission_version: 1,
        permissions: [
          { permission_key: "branch.read", granted_scope: "branch" },
          { permission_key: "availability.submit", granted_scope: "own" },
          { permission_key: "schedule.read", granted_scope: "own" },
          { permission_key: "schedule.swap_request", granted_scope: "own" },
          { permission_key: "leave.submit", granted_scope: "own" },
          { permission_key: "student.attendance.mark", granted_scope: "assigned_class" },
          { permission_key: "teaching_report.submit", granted_scope: "assigned_class" },
          { permission_key: "attendance.check_in", granted_scope: "own" },
          { permission_key: "timesheet.dispute.submit", granted_scope: "own" },
          { permission_key: "payroll.read_own", granted_scope: "own" },
        ],
      },
      {
        id: "role-ta",
        code: "teaching_assistant",
        name: "Teaching Assistant",
        description: "Trợ giảng hỗ trợ các buổi học được phân công",
        is_protected: false,
        permission_version: 1,
        permissions: [
          { permission_key: "branch.read", granted_scope: "branch" },
          { permission_key: "availability.submit", granted_scope: "own" },
          { permission_key: "schedule.read", granted_scope: "own" },
          { permission_key: "leave.submit", granted_scope: "own" },
          { permission_key: "student.attendance.mark", granted_scope: "assigned_class" },
          { permission_key: "teaching_report.submit", granted_scope: "assigned_class" },
          { permission_key: "attendance.check_in", granted_scope: "own" },
          { permission_key: "timesheet.dispute.submit", granted_scope: "own" },
          { permission_key: "payroll.read_own", granted_scope: "own" },
        ],
      },
    ],
    employees: [
      {
        id: "emp-admin",
        user_id: "usr-admin",
        employee_code: "NV001",
        full_name: "Nguyễn Minh Quân",
        work_email: "quan.nguyen@stem.edu.vn",
        phone: "0901000001",
        employment_type: "full_time",
        employment_status: "active",
        branch_ids: ["br-q1", "br-q7"],
        role_ids: ["role-super-admin"],
        skills: ["Quản trị", "Robotics Strategy"],
        teaching_capabilities: ["Quản lý học vụ", "Workshop"],
        home_area: "Quận 1, TP.HCM",
        mfa_verified: true,
        title_vi: "Giám đốc",
        private_profile: {
          national_id_number: "079090001111",
          tax_code: "8001112223",
          bank_name: "Vietcombank",
          bank_account_number: "0071000999991",
          emergency_contact_phone: "0909888771",
          home_address: "21 Lê Lợi, P. Bến Nghé, Quận 1, TP.HCM",
        },
      },
      {
        id: "emp-cm",
        user_id: "usr-cm",
        employee_code: "NV002",
        full_name: "Trần Thị Bảo Trâm",
        work_email: "tram.tran@stem.edu.vn",
        phone: "0901000002",
        employment_type: "full_time",
        employment_status: "active",
        branch_ids: ["br-q1"],
        role_ids: ["role-center-manager"],
        skills: ["Vận hành cơ sở", "Chăm sóc phụ huynh"],
        teaching_capabilities: ["Workshop", "CLB"],
        home_area: "Quận 3, TP.HCM",
        mfa_verified: false,
        title_vi: "Quản lý cơ sở Q1",
        private_profile: {
          national_id_number: "079092002222",
          tax_code: "8002223334",
          bank_name: "ACB",
          bank_account_number: "1234567892",
          emergency_contact_phone: "0909888772",
          home_address: "55 Võ Văn Tần, Quận 3, TP.HCM",
        },
      },
      {
        id: "emp-am",
        user_id: "usr-am",
        employee_code: "NV003",
        full_name: "Lê Hoàng Nam",
        work_email: "nam.le@stem.edu.vn",
        phone: "0901000003",
        employment_type: "full_time",
        employment_status: "active",
        branch_ids: ["br-q1", "br-q7"],
        role_ids: ["role-academic-manager"],
        skills: ["VEX IQ", "SPIKE Prime", "Arduino"],
        teaching_capabilities: ["Chính khóa", "Đội tuyển", "Workshop"],
        home_area: "Quận 7, TP.HCM",
        mfa_verified: false,
        title_vi: "Quản lý Học vụ",
        private_profile: {
          national_id_number: "079091003333",
          tax_code: "8003334445",
          bank_name: "Techcombank",
          bank_account_number: "19034567893",
          emergency_contact_phone: "0909888773",
          home_address: "110 Nguyễn Thị Thập, Quận 7, TP.HCM",
        },
      },
      {
        id: "emp-hr",
        user_id: "usr-hr",
        employee_code: "NV004",
        full_name: "Phạm Ngọc Anh",
        work_email: "anh.pham@stem.edu.vn",
        phone: "0901000004",
        employment_type: "full_time",
        employment_status: "active",
        branch_ids: ["br-q1", "br-q7"],
        role_ids: ["role-hr"],
        skills: ["C&B", "Chấm công", "Tuyển dụng"],
        teaching_capabilities: ["Hỗ trợ sự kiện"],
        home_area: "Bình Thạnh, TP.HCM",
        mfa_verified: true,
        title_vi: "Nhân sự & Vận hành",
        private_profile: {
          national_id_number: "079094004444",
          tax_code: "8004445556",
          bank_name: "MB Bank",
          bank_account_number: "9998887774",
          emergency_contact_phone: "0909888774",
          home_address: "42 Điện Biên Phủ, Bình Thạnh, TP.HCM",
        },
      },
      {
        id: "emp-gv1",
        user_id: "usr-gv1",
        employee_code: "GV001",
        full_name: "Võ Thị Lan",
        work_email: "lan.vo@stem.edu.vn",
        phone: "0901000005",
        employment_type: "full_time",
        employment_status: "active",
        branch_ids: ["br-q1", "br-q7"],
        role_ids: ["role-teacher"],
        skills: ["LEGO SPIKE Prime", "Python Robotics"],
        teaching_capabilities: ["Giáo viên chính", "Chính khóa", "Đội tuyển"],
        home_area: "Quận 4, TP.HCM",
        mfa_verified: false,
        title_vi: "Giáo viên chính (T2–T6 cố định)",
        private_profile: {
          national_id_number: "079096005555",
          tax_code: "8005556667",
          bank_name: "Vietcombank",
          bank_account_number: "0071000555555",
          emergency_contact_phone: "0909888775",
          home_address: "18 Hoàng Diệu, Quận 4, TP.HCM",
        },
      },
      {
        id: "emp-gv2",
        user_id: "usr-gv2",
        employee_code: "GV002",
        full_name: "Đặng Quốc Hùng",
        work_email: "hung.dang@stem.edu.vn",
        phone: "0901000006",
        employment_type: "part_time",
        employment_status: "active",
        branch_ids: ["br-q1", "br-q7"],
        role_ids: ["role-teacher"],
        skills: ["LEGO SPIKE Prime", "Arduino", "VEX IQ"],
        teaching_capabilities: ["Giáo viên chính", "CLB", "Đội tuyển"],
        home_area: "Quận 7, TP.HCM",
        mfa_verified: false,
        title_vi: "Giáo viên Coach",
        private_profile: {
          national_id_number: "079097006666",
          tax_code: "8006667778",
          bank_name: "ACB",
          bank_account_number: "8886665556",
          emergency_contact_phone: "0909888776",
          home_address: "76 Huỳnh Tấn Phát, Quận 7, TP.HCM",
        },
      },
      {
        id: "emp-ta1",
        user_id: "usr-ta1",
        employee_code: "TG001",
        full_name: "Bùi Gia Huy",
        work_email: "huy.bui@stem.edu.vn",
        phone: "0901000007",
        employment_type: "part_time",
        employment_status: "active",
        branch_ids: ["br-q1"],
        role_ids: ["role-ta"],
        skills: ["Hỗ trợ lắp ráp", "LEGO WeDo"],
        teaching_capabilities: ["Trợ giảng", "CLB", "Chính khóa"],
        home_area: "Phú Nhuận, TP.HCM",
        mfa_verified: false,
        title_vi: "Trợ giảng",
        private_profile: {
          national_id_number: "079099007777",
          tax_code: "8007778889",
          bank_name: "TPBank",
          bank_account_number: "0112233447",
          emergency_contact_phone: "0909888777",
          home_address: "33 Phan Xích Long, Phú Nhuận, TP.HCM",
        },
      },
      {
        id: "emp-gv3",
        user_id: "usr-gv3",
        employee_code: "GV003",
        full_name: "Trần Thanh Tùng",
        work_email: "tung.tran@stem.edu.vn",
        phone: "0901000008",
        employment_type: "full_time",
        employment_status: "active",
        branch_ids: ["br-q1", "br-q7"],
        role_ids: ["role-teacher"],
        skills: ["LEGO SPIKE Prime", "VEX IQ", "Scratch"],
        teaching_capabilities: ["Giáo viên chính", "Chính khóa", "Đội tuyển"],
        home_area: "Quận 3, TP.HCM",
        mfa_verified: false,
        title_vi: "Giáo viên Robotics",
        private_profile: {
          national_id_number: "079095008888",
          tax_code: "8008889990",
          bank_name: "Vietcombank",
          bank_account_number: "0071000888888",
          emergency_contact_phone: "0909888778",
          home_address: "152 Võ Văn Tần, Quận 3, TP.HCM",
        },
      },
      {
        id: "emp-gv4",
        user_id: "usr-gv4",
        employee_code: "GV004",
        full_name: "Nguyễn Phương Thảo",
        work_email: "thao.nguyen@stem.edu.vn",
        phone: "0901000009",
        employment_type: "part_time",
        employment_status: "active",
        branch_ids: ["br-q1", "br-q7"],
        role_ids: ["role-teacher"],
        skills: ["Arduino", "Python", "WeDo 2.0"],
        teaching_capabilities: ["Giáo viên chính", "CLB", "Workshop"],
        home_area: "Quận 5, TP.HCM",
        mfa_verified: false,
        title_vi: "Giáo viên STEM",
        private_profile: {
          national_id_number: "079096009999",
          tax_code: "8009990001",
          bank_name: "Techcombank",
          bank_account_number: "19039990009",
          emergency_contact_phone: "0909888779",
          home_address: "215 Nguyễn Trãi, Quận 5, TP.HCM",
        },
      },
      {
        id: "emp-ta2",
        user_id: "usr-ta2",
        employee_code: "TG002",
        full_name: "Lý Hoàng Bảo",
        work_email: "bao.ly@stem.edu.vn",
        phone: "0901000010",
        employment_type: "part_time",
        employment_status: "active",
        branch_ids: ["br-q1", "br-q7"],
        role_ids: ["role-ta"],
        skills: ["Hỗ trợ lắp ráp", "Arduino", "SPIKE Essential"],
        teaching_capabilities: ["Trợ giảng", "Chính khóa", "Workshop"],
        home_area: "Tân Bình, TP.HCM",
        mfa_verified: false,
        title_vi: "Trợ giảng Robotics",
        private_profile: {
          national_id_number: "079099010101",
          tax_code: "8010101012",
          bank_name: "MB Bank",
          bank_account_number: "8881010101",
          emergency_contact_phone: "0909888780",
          home_address: "68 Cộng Hòa, Tân Bình, TP.HCM",
        },
      },
    ],
    students: [
      {
        id: "stu-1",
        student_code: "HV001",
        full_name: "Nguyễn Minh Khôi",
        date_of_birth: "2016-04-12",
        guardian_name: "Chị Hương (Mẹ)",
        guardian_phone: "0912333441",
        media_public_consent: true,
      },
      {
        id: "stu-2",
        student_code: "HV002",
        full_name: "Trần Bảo Ngọc",
        date_of_birth: "2015-08-21",
        guardian_name: "Anh Tuấn (Bố)",
        guardian_phone: "0912333442",
        media_public_consent: false,
      },
      {
        id: "stu-3",
        student_code: "HV003",
        full_name: "Phạm Gia Bảo",
        date_of_birth: "2016-11-02",
        guardian_name: "Chị Mai (Mẹ)",
        guardian_phone: "0912333443",
        media_public_consent: true,
      },
      {
        id: "stu-4",
        student_code: "HV004",
        full_name: "Lê Khánh Vy",
        date_of_birth: "2014-02-17",
        guardian_name: "Anh Long (Bố)",
        guardian_phone: "0912333444",
        media_public_consent: true,
      },
    ],
    classes: [
      {
        id: "cls-spike-01",
        code: "SPK-Q1-01",
        name: "SPIKE Prime Robotics S1",
        course_name: "LEGO SPIKE Prime (9–12 tuổi)",
        class_format: "chinh_khoa",
        lesson_coefficient: 1.0,
        branch_id: "br-q1",
        location_id: "loc-q1",
        room_name: "P.101",
        schedule_days: [1, 3],
        start_time: "17:30",
        end_time: "19:00",
        schedule_cadence: "weekly",
        planning_mode: "fixed_count",
        total_sessions: 16,
        generated_until_date: "2027-01-31",
        schedule_text: "T2, T4 · 17:30–19:00",
        default_kit_name: "SPIKE Prime",
        default_kit_quantity: 6,
        default_teacher_employee_id: "emp-gv1",
        default_assistant_employee_id: "emp-ta1",
        default_assistant_employee_ids: ["emp-ta1"],
        student_attendance_mode: "roster_with_photo",
        student_attendance_modes: ["roster_with_photo"],
        requires_student_learning_log: true,
        publish_status: "published",
        student_ids: ["stu-1", "stu-2", "stu-3"],
      },
      {
        id: "cls-vex-01",
        code: "VEX-ABC-02",
        name: "Đội tuyển VEX IQ Trường ABC",
        course_name: "VEX IQ Thi đấu (10–14 tuổi)",
        class_format: "doi_tuyen",
        lesson_coefficient: 1.5,
        branch_id: "br-q7",
        location_id: "loc-abc",
        room_name: "Lab B",
        schedule_days: [4, 7],
        start_time: "08:30",
        end_time: "10:30",
        schedule_cadence: "weekly",
        planning_mode: "monthly",
        total_sessions: null,
        generated_until_date: "2027-01-03",
        schedule_text: "T5, CN · 08:30–10:30",
        default_kit_name: "VEX IQ",
        default_kit_quantity: 4,
        default_teacher_employee_id: "emp-am",
        default_assistant_employee_id: "emp-gv2",
        default_assistant_employee_ids: ["emp-gv2"],
        student_attendance_mode: "roster_checklist",
        student_attendance_modes: ["roster_checklist"],
        requires_student_learning_log: false,
        publish_status: "published",
        student_ids: ["stu-1", "stu-3", "stu-4"],
      },
      {
        id: "cls-wedo-01",
        code: "WD-Q1-03",
        name: "CLB STEM WeDo",
        course_name: "LEGO WeDo Junior (6–8 tuổi)",
        class_format: "clb",
        lesson_coefficient: 1.1,
        branch_id: "br-q1",
        location_id: "loc-q1",
        room_name: "P.102",
        schedule_days: [2, 6],
        start_time: "18:00",
        end_time: "19:30",
        schedule_cadence: "weekly",
        planning_mode: "monthly",
        total_sessions: null,
        generated_until_date: "2027-01-03",
        schedule_text: "T3, T7 · 18:00–19:30",
        default_kit_name: "WeDo 2.0",
        default_kit_quantity: 8,
        default_teacher_employee_id: "emp-gv2",
        default_assistant_employee_id: "emp-ta1",
        default_assistant_employee_ids: ["emp-ta1"],
        student_attendance_mode: "headcount_only",
        student_attendance_modes: ["headcount_only"],
        requires_student_learning_log: false,
        publish_status: "published",
        student_ids: ["stu-2", "stu-4"],
      },
      {
        id: "cls-ard-01",
        code: "ARD-LL-04",
        name: "CLB Arduino Lê Lợi",
        course_name: "Arduino Cơ bản (11–14 tuổi)",
        class_format: "clb",
        lesson_coefficient: 1.2,
        branch_id: "br-q7",
        location_id: "loc-leloi",
        room_name: "P.STEM 2",
        schedule_days: [1, 5],
        start_time: "14:00",
        end_time: "15:30",
        schedule_cadence: "biweekly",
        planning_mode: "monthly",
        total_sessions: null,
        generated_until_date: "2027-01-03",
        schedule_text: "T2, T6 · 14:00–15:30",
        default_kit_name: "Arduino Uno",
        default_kit_quantity: 10,
        default_teacher_employee_id: "emp-gv2",
        default_assistant_employee_id: "emp-cm",
        default_assistant_employee_ids: ["emp-cm"],
        student_attendance_mode: "roster_checklist",
        student_attendance_modes: ["roster_checklist"],
        requires_student_learning_log: false,
        publish_status: "published",
        student_ids: ["stu-1", "stu-4"],
      },
      {
        id: "cls-ws-01",
        code: "WS-Q7-05",
        name: "Workshop Khám phá Robot",
        course_name: "Workshop Trải nghiệm (6–12 tuổi)",
        class_format: "workshop",
        lesson_coefficient: 1.3,
        branch_id: "br-q7",
        location_id: "loc-q7",
        room_name: "Hội trường A",
        schedule_days: [6],
        start_time: "14:00",
        end_time: "16:00",
        schedule_cadence: "two_on_two_off",
        planning_mode: "fixed_count",
        total_sessions: 8,
        generated_until_date: "2027-01-31",
        schedule_text: "T7 · 14:00–16:00",
        default_kit_name: "SPIKE Essential",
        default_kit_quantity: 12,
        default_teacher_employee_id: "emp-gv1",
        default_assistant_employee_id: "emp-ta1",
        default_assistant_employee_ids: ["emp-ta1", "emp-ta2"],
        student_attendance_mode: "headcount_only",
        student_attendance_modes: ["headcount_only", "roster_with_photo"],
        requires_student_learning_log: false,
        publish_status: "published",
        student_ids: ["stu-1", "stu-2", "stu-3", "stu-4"],
      },
    ],
    sessions: [
      {
        id: "ses-1",
        class_id: "cls-spike-01",
        branch_id: "br-q1",
        location_id: "loc-q1",
        room_name: "P.101",
        planned_lesson_title: "Bài 4: Cảm biến siêu âm",
        starts_at: "2026-12-28T17:30:00+07:00",
        ends_at: "2026-12-28T19:00:00+07:00",
        day_type: "workday",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv1",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: ["emp-gv1"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "SPIKE Prime",
        kit_quantity: 6,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [
          { student_id: "stu-1", status: "present", photo_name: "khoi_checkin.webp", note: "" },
          { student_id: "stu-2", status: "present", photo_name: null, note: "Chưa có đồng ý đăng ảnh công khai" },
          { student_id: "stu-3", status: "absent_excused", photo_name: null, note: "Phụ huynh xin nghỉ ốm" },
        ],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 11.2, reminder_stage: "reminded_11h", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-2",
        class_id: "cls-vex-01",
        branch_id: "br-q7",
        location_id: "loc-abc",
        room_name: "Lab B",
        planned_lesson_title: "Bài 7: Tay gắp VEX",
        starts_at: "2026-12-27T09:00:00+07:00",
        ends_at: "2026-12-27T11:00:00+07:00",
        day_type: "weekend",
        duration_minutes: 120,
        status: "completed",
        teacher_employee_id: "emp-gv1",
        assistant_employee_id: null,
        acknowledged_by_employee_ids: ["emp-gv1"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "VEX IQ",
        kit_quantity: 4,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [
          { student_id: "stu-1", status: "present", photo_name: null, note: "" },
          { student_id: "stu-3", status: "present", photo_name: null, note: "" },
          { student_id: "stu-4", status: "present", photo_name: null, note: "" },
        ],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "completed_tier_1", deduction_percent: 50, overdue_hours: 14, reminder_stage: "reminded_11h", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-3",
        class_id: "cls-wedo-01",
        branch_id: "br-q1",
        location_id: "loc-q1",
        room_name: "P.102",
        planned_lesson_title: "Bài 2: Quạt thông minh",
        starts_at: "2026-12-29T18:00:00+07:00",
        ends_at: "2026-12-29T19:30:00+07:00",
        day_type: "workday",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv2",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: [],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "WeDo 2.0",
        kit_quantity: 8,
        revision: 1,
        version: 1,
        headcount_report: { expected_count: 10, present_count: 9, absent_count: 1, note: "1 bé báo nghỉ trước", recorded_by: "emp-ta1" },
        student_attendance: [],
        teaching_report: {
          completion_status: "completed",
          notes: "Các bé lắp xong mô hình sớm, hào hứng.",
          issues: "Thiếu 1 cảm biến nghiêng ở hộp #4.",
          media_names: ["wedo_group_01.webp"],
          submitted_by_employee_id: "emp-ta1",
          submitted_at: "2026-12-28T10:00:00+07:00",
        },
        room_handover: {
          status: "completed",
          checklist_note: "Đã tắt nguồn, xếp gọn bộ kit và lau bàn.",
          media: [{ name: "ban_giao_phong_720p.mp4", kind: "video", resolution: "720p HD", visibility: "private_internal_only", parent_visible: false, uploaded_at: "2026-12-28T10:05:00+07:00" }],
          completed_by_employee_id: "emp-ta1",
          completed_at: "2026-12-28T10:05:00+07:00",
        },
        learning_logs: [],
        compliance: { status: "completed_on_time", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-4",
        class_id: "cls-spike-01",
        branch_id: "br-q1",
        location_id: "loc-q1",
        room_name: "P.101",
        planned_lesson_title: "Bài 5: Dò line kép",
        starts_at: "2026-12-30T17:30:00+07:00",
        ends_at: "2026-12-30T19:00:00+07:00",
        day_type: "workday",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv1",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: ["emp-gv1"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "SPIKE Prime",
        kit_quantity: 6,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [
          { student_id: "stu-1", status: "present", photo_name: null, note: "" },
          { student_id: "stu-2", status: "present", photo_name: null, note: "" },
          { student_id: "stu-3", status: "present", photo_name: null, note: "" },
        ],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-5",
        class_id: "cls-vex-01",
        branch_id: "br-q7",
        location_id: "loc-abc",
        room_name: "Lab B",
        planned_lesson_title: "Bài 8: Sa bàn thi đấu",
        starts_at: "2026-12-31T08:30:00+07:00",
        ends_at: "2026-12-31T10:30:00+07:00",
        day_type: "workday",
        duration_minutes: 120,
        status: "published",
        teacher_employee_id: "emp-am",
        assistant_employee_id: "emp-gv2",
        acknowledged_by_employee_ids: ["emp-am"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "VEX IQ",
        kit_quantity: 4,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [
          { student_id: "stu-1", status: "present", photo_name: null, note: "" },
          { student_id: "stu-3", status: "present", photo_name: null, note: "" },
          { student_id: "stu-4", status: "present", photo_name: null, note: "" },
        ],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-6",
        class_id: "cls-wedo-01",
        branch_id: "br-q1",
        location_id: "loc-q1",
        room_name: "P.102",
        planned_lesson_title: "Bài 3: Robot cá sấu",
        starts_at: "2027-01-02T09:00:00+07:00",
        ends_at: "2027-01-02T10:30:00+07:00",
        day_type: "weekend",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv2",
        assistant_employee_id: "emp-cm",
        acknowledged_by_employee_ids: ["emp-gv2"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "WeDo 2.0",
        kit_quantity: 8,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-7",
        class_id: "cls-ard-01",
        branch_id: "br-q7",
        location_id: "loc-leloi",
        room_name: "P.STEM 2",
        planned_lesson_title: "Bài 1: Đèn giao thông LED",
        starts_at: "2026-12-28T08:30:00+07:00",
        ends_at: "2026-12-28T10:00:00+07:00",
        day_type: "workday",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv2",
        assistant_employee_id: "emp-cm",
        acknowledged_by_employee_ids: ["emp-gv2"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "Arduino Uno",
        kit_quantity: 10,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [{ student_id: "stu-1", status: "present", photo_name: null, note: "" }, { student_id: "stu-4", status: "present", photo_name: null, note: "" }],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-8",
        class_id: "cls-ard-01",
        branch_id: "br-q7",
        location_id: "loc-leloi",
        room_name: "P.STEM 2",
        planned_lesson_title: "Bài 2: Cảm biến ánh sáng",
        starts_at: "2026-12-28T14:00:00+07:00",
        ends_at: "2026-12-28T15:30:00+07:00",
        day_type: "workday",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-am",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: ["emp-am"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "Arduino Uno",
        kit_quantity: 10,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [{ student_id: "stu-1", status: "present", photo_name: null, note: "" }, { student_id: "stu-4", status: "present", photo_name: null, note: "" }],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-9",
        class_id: "cls-ws-01",
        branch_id: "br-q7",
        location_id: "loc-q7",
        room_name: "Hội trường A",
        planned_lesson_title: "Chuyên đề: Xe tự hành Mini",
        starts_at: "2026-12-29T09:00:00+07:00",
        ends_at: "2026-12-29T11:00:00+07:00",
        day_type: "workday",
        duration_minutes: 120,
        status: "published",
        teacher_employee_id: "emp-gv1",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: ["emp-gv1"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "SPIKE Essential",
        kit_quantity: 12,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-10",
        class_id: "cls-vex-01",
        branch_id: "br-q7",
        location_id: "loc-abc",
        room_name: "Lab B",
        planned_lesson_title: "Bài 9: Tự động hóa 60s",
        starts_at: "2026-12-29T14:00:00+07:00",
        ends_at: "2026-12-29T16:00:00+07:00",
        day_type: "workday",
        duration_minutes: 120,
        status: "published",
        teacher_employee_id: "emp-am",
        assistant_employee_id: null,
        acknowledged_by_employee_ids: ["emp-am"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "VEX IQ",
        kit_quantity: 5,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-11",
        class_id: "cls-wedo-01",
        branch_id: "br-q1",
        location_id: "loc-q1",
        room_name: "P.102",
        planned_lesson_title: "Bài 4: Cần cẩu nâng hạ",
        starts_at: "2026-12-30T09:00:00+07:00",
        ends_at: "2026-12-30T10:30:00+07:00",
        day_type: "workday",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv2",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: ["emp-gv2"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "WeDo 2.0",
        kit_quantity: 8,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-12",
        class_id: "cls-ard-01",
        branch_id: "br-q7",
        location_id: "loc-leloi",
        room_name: "P.STEM 2",
        planned_lesson_title: "Bài 3: Còi báo động siêu âm",
        starts_at: "2026-12-30T17:30:00+07:00",
        ends_at: "2026-12-30T19:00:00+07:00",
        day_type: "workday",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv2",
        assistant_employee_id: "emp-cm",
        acknowledged_by_employee_ids: ["emp-gv2"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "Arduino Uno",
        kit_quantity: 10,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-13",
        class_id: "cls-spike-01",
        branch_id: "br-q1",
        location_id: "loc-q1",
        room_name: "P.101",
        planned_lesson_title: "Bài 6: Tay máy phân loại",
        starts_at: "2027-01-01T15:30:00+07:00",
        ends_at: "2027-01-01T17:00:00+07:00",
        day_type: "workday",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv1",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: [],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "SPIKE Prime",
        kit_quantity: 6,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-14",
        class_id: "cls-ws-01",
        branch_id: "br-q7",
        location_id: "loc-q7",
        room_name: "Hội trường A",
        planned_lesson_title: "Workshop: Đua Robot Vượt Chướng Ngại",
        starts_at: "2027-01-02T14:00:00+07:00",
        ends_at: "2027-01-02T16:00:00+07:00",
        day_type: "weekend",
        duration_minutes: 120,
        status: "published",
        teacher_employee_id: "emp-gv1",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: ["emp-gv1"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "SPIKE Essential",
        kit_quantity: 12,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-15",
        class_id: "cls-vex-01",
        branch_id: "br-q7",
        location_id: "loc-abc",
        room_name: "Lab B",
        planned_lesson_title: "Bài 10: Thi đấu thử vòng bảng",
        starts_at: "2027-01-03T08:30:00+07:00",
        ends_at: "2027-01-03T10:30:00+07:00",
        day_type: "weekend",
        duration_minutes: 120,
        status: "published",
        teacher_employee_id: "emp-am",
        assistant_employee_id: "emp-gv2",
        acknowledged_by_employee_ids: ["emp-am"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "VEX IQ",
        kit_quantity: 6,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
      {
        id: "ses-16",
        class_id: "cls-ard-01",
        branch_id: "br-q7",
        location_id: "loc-leloi",
        room_name: "P.STEM 2",
        planned_lesson_title: "Bài 4: Xe điều khiển Bluetooth",
        starts_at: "2027-01-03T14:00:00+07:00",
        ends_at: "2027-01-03T15:30:00+07:00",
        day_type: "weekend",
        duration_minutes: 90,
        status: "published",
        teacher_employee_id: "emp-gv2",
        assistant_employee_id: "emp-ta1",
        acknowledged_by_employee_ids: ["emp-gv2"],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: "Arduino Uno",
        kit_quantity: 10,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: null,
        room_handover: null,
        learning_logs: [],
        compliance: { status: "pending", deduction_percent: 0, overdue_hours: 0, reminder_stage: "none", waived_by: null, waived_reason: null },
      },
    ],
    availabilities: [
      {
        id: "av-1",
        employee_id: "emp-gv1",
        branch_id: "br-q1",
        starts_at: "2026-12-30T17:30:00+07:00",
        ends_at: "2026-12-30T20:30:00+07:00",
        note: "Rảnh tối Thứ 4 (đã duyệt)",
        status: "approved",
        supersedes_id: null,
        reviewer_id: "emp-am",
        reviewer_note: "Đã ghi nhận",
        reviewed_at: "2026-12-26T09:00:00+07:00",
      },
      {
        id: "av-2",
        employee_id: "emp-gv1",
        branch_id: "br-q1",
        starts_at: "2026-12-30T18:00:00+07:00",
        ends_at: "2026-12-30T21:00:00+07:00",
        note: "Xin dời khung giờ rảnh T4 sang 18:00–21:00",
        status: "submitted",
        supersedes_id: "av-1",
        reviewer_id: null,
        reviewer_note: null,
        reviewed_at: null,
      },
      {
        id: "av-3",
        employee_id: "emp-gv2",
        branch_id: "br-q1",
        starts_at: "2026-12-28T17:00:00+07:00",
        ends_at: "2026-12-28T20:00:00+07:00",
        note: "Rảnh hỗ trợ dạy thay tối T2",
        status: "approved",
        supersedes_id: null,
        reviewer_id: "emp-am",
        reviewer_note: "OK",
        reviewed_at: "2026-12-25T10:00:00+07:00",
      },
      {
        id: "av-4",
        employee_id: "emp-ta1",
        branch_id: "br-q1",
        starts_at: "2026-12-31T17:30:00+07:00",
        ends_at: "2026-12-31T20:30:00+07:00",
        note: "Rảnh tối T5 cuối năm",
        status: "submitted",
        supersedes_id: null,
        reviewer_id: null,
        reviewer_note: null,
        reviewed_at: null,
      },
      {
        id: "av-5",
        employee_id: "emp-gv1",
        branch_id: "br-q1",
        starts_at: "2026-12-29T13:30:00+07:00",
        ends_at: "2026-12-29T16:30:00+07:00",
        note: "Rảnh chiều Thứ 3",
        status: "approved",
        supersedes_id: null,
        reviewer_id: "emp-am",
        reviewer_note: "OK",
        reviewed_at: "2026-12-26T08:00:00+07:00",
      },
      {
        id: "av-6",
        employee_id: "emp-gv2",
        branch_id: "br-q7",
        starts_at: "2027-01-01T08:30:00+07:00",
        ends_at: "2027-01-01T11:30:00+07:00",
        note: "Rảnh sáng Thứ 6",
        status: "approved",
        supersedes_id: null,
        reviewer_id: "emp-am",
        reviewer_note: "OK",
        reviewed_at: "2026-12-26T08:30:00+07:00",
      },
      {
        id: "av-7",
        employee_id: "emp-ta1",
        branch_id: "br-q1",
        starts_at: "2027-01-02T13:30:00+07:00",
        ends_at: "2027-01-02T17:00:00+07:00",
        note: "Rảnh chiều Thứ 7 hỗ trợ Workshop",
        status: "approved",
        supersedes_id: null,
        reviewer_id: "emp-cm",
        reviewer_note: "OK",
        reviewed_at: "2026-12-27T09:00:00+07:00",
      },
    ],
    availability_batches: [],
    swap_requests: [
      {
        id: "sw-1",
        session_id: "ses-1",
        requester_employee_id: "emp-gv1",
        proposed_employee_id: "emp-gv2",
        reason: "Bận họp phụ huynh trường ngoài giờ",
        status: "pending_replacement_consent",
        exempt_from_quota: false,
        reminder_count: 0,
        last_reminded_at: null,
        reviewer_note: null,
        created_at: "2026-12-28T08:30:00+07:00",
      },
    ],
    staff_adjustment_logs: [
      {
        id: "adj-1",
        employee_id: "emp-gv1",
        session_id: "ses-2",
        reason: "Đổi lịch đầu tháng 12",
        exempt_from_quota: false,
        at: "2026-12-05T10:00:00+07:00",
      },
    ],
    leave_requests: [
      {
        id: "lv-1",
        employee_id: "emp-gv2",
        submitted_by_employee_id: "emp-gv2",
        branch_id: "br-q1",
        leave_type: "Việc riêng không lương",
        starts_at: "2026-12-29T17:00:00+07:00",
        ends_at: "2026-12-29T21:00:00+07:00",
        reason: "Khám sức khỏe định kỳ",
        status: "submitted",
        impacted_session_ids: ["ses-3"],
        reviewer_note: null,
        created_at: "2026-12-28T09:00:00+07:00",
      },
    ],
    trainings: [
      {
        id: "tr-1",
        title: "Đào tạo cập nhật SPIKE Prime v3",
        branch_id: "br-q1",
        delivery_mode: "online",
        facilitator_employee_id: "emp-am",
        starts_at: "2026-12-30T14:00:00+07:00",
        ends_at: "2026-12-30T16:00:00+07:00",
        participant_ids: ["emp-gv1", "emp-gv2", "emp-ta1"],
        confirmed_ids: ["emp-gv1"],
      },
    ],
    attendance_records: [
      {
        id: "att-1",
        employee_id: "emp-gv1",
        branch_id: "br-q7",
        session_id: "ses-2",
        training_id: null,
        location_id: "loc-abc",
        client_platform: "android",
        check_in_at: "2026-12-27T08:52:00+07:00",
        check_out_at: null,
        latitude_snapshot: 10.76985,
        longitude_snapshot: 106.6951,
        location_lat_snapshot: 10.7682,
        location_lng_snapshot: 106.6951,
        computed_distance_m: 183,
        geofence_radius_snapshot_m: 150,
        max_accuracy_snapshot_m: 60,
        accuracy_m: 28,
        geofence_result: "outside_geofence",
        evaluated_reason_vi: "Cách tâm 183m, vượt bán kính 150m.",
        review_status: "pending_review",
        missing_checkout_flag: true,
        note: "Đứng ở cổng phụ Trường TH ABC; quên chấm công ra do hết pin.",
        reviewed_by: null,
        reviewer_note: null,
      },
    ],
    timesheet_entries: [
      { id: "ts-1", employee_id: "emp-gv1", branch_id: "br-q1", session_id: "ses-1", work_date: "2026-12-28", duration_minutes: 90, day_type: "workday", work_type: "teaching", compliance_deduction_pct: 0, status: "approved", dispute: null },
      { id: "ts-2", employee_id: "emp-gv1", branch_id: "br-q7", session_id: "ses-2", work_date: "2026-12-27", duration_minutes: 120, day_type: "weekend", work_type: "teaching", compliance_deduction_pct: 50, status: "approved", dispute: null },
      { id: "ts-3", employee_id: "emp-gv2", branch_id: "br-q1", session_id: "ses-3", work_date: "2026-12-29", duration_minutes: 90, day_type: "workday", work_type: "teaching", compliance_deduction_pct: 0, status: "approved", dispute: null },
      { id: "ts-4", employee_id: "emp-gv2", branch_id: "br-q7", session_id: "ses-7", work_date: "2026-12-28", duration_minutes: 90, day_type: "workday", work_type: "teaching", compliance_deduction_pct: 0, status: "approved", dispute: null },
      { id: "ts-5", employee_id: "emp-am", branch_id: "br-q7", session_id: "ses-8", work_date: "2026-12-28", duration_minutes: 90, day_type: "workday", work_type: "teaching", compliance_deduction_pct: 0, status: "approved", dispute: null },
      { id: "ts-6", employee_id: "emp-ta1", branch_id: "br-q1", session_id: "ses-1", work_date: "2026-12-28", duration_minutes: 90, day_type: "workday", work_type: "assistant", compliance_deduction_pct: 0, status: "approved", dispute: null },
      { id: "ts-7", employee_id: "emp-gv1", branch_id: "br-q1", session_id: "ses-1", work_date: "2026-12-21", duration_minutes: 90, day_type: "workday", work_type: "teaching", compliance_deduction_pct: 0, status: "approved", dispute: null },
      { id: "ts-8", employee_id: "emp-gv1", branch_id: "br-q7", session_id: "ses-2", work_date: "2026-12-20", duration_minutes: 120, day_type: "weekend", work_type: "teaching", compliance_deduction_pct: 0, status: "approved", dispute: null },
      { id: "ts-9", employee_id: "emp-gv2", branch_id: "br-q7", session_id: "ses-7", work_date: "2026-12-22", duration_minutes: 90, day_type: "workday", work_type: "teaching", compliance_deduction_pct: 0, status: "approved", dispute: null },
      { id: "ts-10", employee_id: "emp-ta1", branch_id: "br-q1", session_id: "ses-1", work_date: "2026-12-23", duration_minutes: 90, day_type: "workday", work_type: "assistant", compliance_deduction_pct: 0, status: "approved", dispute: null },
    ],
    pay_profiles: [
      {
        employee_id: "emp-admin",
        standard_workdays: "Thứ 2 – Thứ 6",
        monthly_hour_quota: 0,
        rules: [
          { employee_id: "emp-admin", method: "monthly", rate_vnd: 28_000_000, day_type_scope: "workday", label: "Lương cố định Giám đốc" },
          { employee_id: "emp-admin", method: "bonus", rate_vnd: 3_000_000, day_type_scope: "any", label: "Thưởng điều hành" },
        ],
      },
      {
        employee_id: "emp-cm",
        standard_workdays: "Thứ 2 – Thứ 6",
        monthly_hour_quota: 0,
        rules: [
          { employee_id: "emp-cm", method: "monthly", rate_vnd: 16_000_000, day_type_scope: "workday", label: "Lương cố định Quản lý cơ sở" },
          { employee_id: "emp-cm", method: "allowance", rate_vnd: 300_000, day_type_scope: "weekend", label: "Phụ cấp sự kiện cuối tuần" },
        ],
      },
      {
        employee_id: "emp-am",
        standard_workdays: "Thứ 2 – Thứ 6",
        monthly_hour_quota: 4,
        rules: [
          { employee_id: "emp-am", method: "monthly", rate_vnd: 18_000_000, day_type_scope: "workday", label: "Lương cố định Quản lý học vụ" },
          { employee_id: "emp-am", method: "hourly", rate_vnd: 220_000, day_type_scope: "any", label: "Giờ dạy & huấn luyện đội tuyển" },
        ],
      },
      {
        employee_id: "emp-hr",
        standard_workdays: "Thứ 2 – Thứ 6",
        monthly_hour_quota: 0,
        rules: [
          { employee_id: "emp-hr", method: "monthly", rate_vnd: 14_000_000, day_type_scope: "workday", label: "Lương cố định Nhân sự & Vận hành" },
        ],
      },
      {
        employee_id: "emp-gv1",
        standard_workdays: "Thứ 2 – Thứ 6",
        monthly_hour_quota: 3,
        rules: [
          { employee_id: "emp-gv1", method: "monthly", rate_vnd: 12_000_000, day_type_scope: "workday", label: "Lương cố định (T2–T6)" },
          { employee_id: "emp-gv1", method: "hourly", rate_vnd: 180_000, day_type_scope: "any", label: "Giờ dạy thực tế" },
          { employee_id: "emp-gv1", method: "allowance", rate_vnd: 250_000, day_type_scope: "weekend", label: "Phụ cấp cuối tuần / sự kiện" },
        ],
      },
      {
        employee_id: "emp-gv2",
        standard_workdays: "Linh hoạt theo ca",
        monthly_hour_quota: 0,
        rules: [
          { employee_id: "emp-gv2", method: "per_session", rate_vnd: 400_000, day_type_scope: "any", label: "Giờ dạy / buổi giảng" },
          { employee_id: "emp-gv2", method: "allowance", rate_vnd: 200_000, day_type_scope: "weekend", label: "Phụ cấp cuối tuần / sự kiện" },
        ],
      },
      {
        employee_id: "emp-ta1",
        standard_workdays: "Linh hoạt theo ca",
        monthly_hour_quota: 0,
        rules: [
          { employee_id: "emp-ta1", method: "hourly", rate_vnd: 75_000, day_type_scope: "any", label: "Thù lao trợ giảng theo giờ" },
        ],
      },
      {
        employee_id: "emp-gv3",
        standard_workdays: "Thứ 2 – Thứ 6",
        monthly_hour_quota: 4,
        rules: [
          { employee_id: "emp-gv3", method: "monthly", rate_vnd: 13_500_000, day_type_scope: "workday", label: "Lương cố định Giáo viên" },
          { employee_id: "emp-gv3", method: "hourly", rate_vnd: 190_000, day_type_scope: "any", label: "Giờ dạy thực tế" },
          { employee_id: "emp-gv3", method: "allowance", rate_vnd: 250_000, day_type_scope: "weekend", label: "Phụ cấp cuối tuần / sự kiện" },
        ],
      },
      {
        employee_id: "emp-gv4",
        standard_workdays: "Linh hoạt theo ca",
        monthly_hour_quota: 0,
        rules: [
          { employee_id: "emp-gv4", method: "per_session", rate_vnd: 420_000, day_type_scope: "any", label: "Thù lao theo buổi giảng" },
          { employee_id: "emp-gv4", method: "allowance", rate_vnd: 200_000, day_type_scope: "weekend", label: "Phụ cấp cuối tuần / sự kiện" },
        ],
      },
      {
        employee_id: "emp-ta2",
        standard_workdays: "Linh hoạt theo ca",
        monthly_hour_quota: 0,
        rules: [
          { employee_id: "emp-ta2", method: "hourly", rate_vnd: 80_000, day_type_scope: "any", label: "Thù lao trợ giảng theo giờ" },
          { employee_id: "emp-ta2", method: "allowance", rate_vnd: 120_000, day_type_scope: "weekend", label: "Phụ cấp hỗ trợ cuối tuần" },
        ],
      },
    ],
    payroll_runs: [
      {
        id: "pr-2026-12",
        period_label: "Tháng 12/2026",
        scope_type: "org",
        scope_branch_id: null,
        status: "draft",
        created_by_user_id: "usr-hr",
        confirmation_requested_at: null,
        confirmed_employee_ids: [],
        locked_at: null,
        released_at: null,
        lines: [],
        next_period_adjustments: [],
        version: 1,
      },
    ],
    cms_team_profiles: [
      {
        id: "team-1",
        display_name: "Thầy Lê Hoàng Nam",
        title: "Trưởng bộ môn Robotics",
        bio: "6+ năm huấn luyện đội tuyển VEX IQ & SPIKE Prime.",
        specialty: "VEX IQ · Arduino",
      },
      {
        id: "team-2",
        display_name: "Cô Võ Thị Lan",
        title: "Giảng viên chính STEM",
        bio: "Chuyên sâu tư duy lập trình Python & robotics ứng dụng cho học sinh 9–14 tuổi.",
        specialty: "SPIKE Prime · Python",
      },
      {
        id: "team-3",
        display_name: "Thầy Đặng Quốc Hùng",
        title: "Huấn luyện viên Thi đấu",
        bio: "Đồng hành cùng hơn 15 đội robotics tham dự giải khu vực.",
        specialty: "VEX IQ · Thiết kế cơ khí",
      },
    ],
    cms_courses: [
      { id: "c1", code: "WD", name: "LEGO WeDo Junior", age_range: "6–8 tuổi", summary: "Làm quen cơ khí, cảm biến cơ bản và tư duy logic thông qua dự án trực quan.", lessons: 12 },
      { id: "c2", code: "SPK", name: "LEGO SPIKE Prime", age_range: "9–12 tuổi", summary: "Lắp ráp robot tự hành, lập trình Scratch/Python và giải quyết bài toán thực tế.", lessons: 16 },
      { id: "c3", code: "VEX", name: "VEX IQ Thi đấu", age_range: "10–14 tuổi", summary: "Thiết kế cơ khí nâng cao, chiến thuật sân đấu và làm việc nhóm theo chuẩn quốc tế.", lessons: 20 },
    ],
    cms_projects: [
      { id: "p1", title: "Robot Phân loại Rác thông minh", summary: "Kết hợp cảm biến màu & cánh tay kẹp tự động (SPIKE Prime).", consent_verified: true, tag: "Dự án học viên" },
      { id: "p2", title: "Xe Tự hành Tránh Vật cản", summary: "Thuật toán đo khoảng cách siêu âm đa hướng (Arduino).", consent_verified: true, tag: "STEM Lab" },
      { id: "p3", title: "Cánh tay Robot Gắp Khối", summary: "Giải pháp thi đấu đồng đội tại vòng loại câu lạc bộ.", consent_verified: true, tag: "VEX IQ" },
    ],
    leads: [
      {
        id: "lead-1",
        name: "Nguyễn Thị Hồng",
        phone: "0988111222",
        email: "hong.nguyen@example.com",
        branch_id: "br-q1",
        inquiry_type: "Học thử SPIKE Prime",
        message: "Quan tâm lớp cuối tuần cho bé 10 tuổi.",
        consent_granted: true,
        status: "new",
        activities: [{ note: "Đăng ký từ Website công khai", by: "Hệ thống", at: "2026-12-28T08:00:00+07:00" }],
        created_at: "2026-12-28T08:00:00+07:00",
      },
    ],
    assets: [
      { id: "ast-1", asset_code: "KIT-SPK-01", name: "Bộ LEGO SPIKE Prime #01", category: "LEGO Kit", branch_id: "br-q1", status: "assigned", assigned_to: "Lớp SPK-Q1-01", issues: [] },
      { id: "ast-2", asset_code: "KIT-VEX-04", name: "Bộ VEX IQ Super Kit #04", category: "VEX Kit", branch_id: "br-q7", status: "available", assigned_to: null, issues: [] },
      { id: "ast-3", asset_code: "SEN-WD-04", name: "Cảm biến nghiêng WeDo #04", category: "Cảm biến", branch_id: "br-q1", status: "in_maintenance", assigned_to: null, issues: ["Báo thiếu từ buổi SPK/WeDo ngày 28/12"] },
    ],
    notifications: [
      {
        id: "noti-1",
        user_id: "usr-gv1",
        type: "report_reminder",
        title: "Nhắc nộp báo cáo (mốc 11h)",
        body: "Buổi SPK-Q1-01 còn dưới 1 giờ tới mốc 12h (trừ 50%).",
        deep_link_path: "/sessions/ses-1",
        read_at: null,
        created_at: "2026-12-28T09:10:00+07:00",
      },
      {
        id: "noti-2",
        user_id: "usr-gv2",
        type: "swap_consent",
        title: "Yêu cầu xác nhận dạy thay",
        body: "Cô Võ Thị Lan đề xuất bạn dạy thay buổi SPK-Q1-01.",
        deep_link_path: "/schedule",
        read_at: null,
        created_at: "2026-12-28T08:30:00+07:00",
      },
    ],
    audit_logs: [
      {
        id: "aud-1",
        actor_user_id: "usr-admin",
        actor_name: "Nguyễn Minh Quân",
        action: "seed.initialized",
        entity_type: "system",
        entity_id: "org-1",
        reason: "Khởi tạo dữ liệu nền v2.0",
        before_summary: "—",
        after_summary: "4 địa điểm dạy, 10 nhân sự, 6 vai trò động",
        client_platform: "system",
        created_at: "2026-12-28T07:00:00+07:00",
      },
    ],
    data_export_logs: [],
  } as unknown as DemoStore;

  // Normalize assistant_employee_ids on seeded sessions
  for (const s of store.sessions) {
    if (!Array.isArray(s.assistant_employee_ids)) {
      s.assistant_employee_ids = s.assistant_employee_id ? [s.assistant_employee_id] : [];
    }
  }

  // Seed at least 10 teaching sessions EACH for the 3 new staff members (emp-gv3, emp-gv4, emp-ta2)
  const extraSpecs: Array<{
    idPrefix: string;
    class_id: string;
    branch_id: string;
    location_id: string;
    room_name: string;
    teacher_employee_id: string | null;
    assistant_employee_ids: string[];
    kit_name: string;
    kit_quantity: number;
    slots: Array<{ date: string; start: string; end: string; lesson: string }>;
  }> = [
    {
      idPrefix: "ses-gv3",
      class_id: "cls-spike-01",
      branch_id: "br-q1",
      location_id: "loc-abc",
      room_name: "Lab A",
      teacher_employee_id: "emp-gv3",
      assistant_employee_ids: ["emp-ta2"],
      kit_name: "SPIKE Prime",
      kit_quantity: 8,
      slots: [
        { date: "2026-12-16", start: "08:30", end: "10:00", lesson: "Bài 1: Khởi động Hub SPIKE" },
        { date: "2026-12-18", start: "14:00", end: "15:30", lesson: "Bài 2: Động cơ & truyền động" },
        { date: "2026-12-21", start: "09:00", end: "10:30", lesson: "Bài 3: Cảm biến màu sắc" },
        { date: "2026-12-23", start: "16:00", end: "17:30", lesson: "Bài 4: Bám vạch tự động" },
        { date: "2026-12-26", start: "09:30", end: "11:00", lesson: "Bài 5: Cánh tay nâng khối" },
        { date: "2026-12-28", start: "08:30", end: "10:00", lesson: "Bài 6: Tránh vật cản siêu âm" },
        { date: "2026-12-30", start: "09:00", end: "10:30", lesson: "Bài 7: Tối ưu thuật toán PID" },
        { date: "2027-01-01", start: "14:00", end: "15:30", lesson: "Bài 8: Dự án robot kho vận" },
        { date: "2027-01-03", start: "09:00", end: "10:30", lesson: "Bài 9: Chạy thử sa bàn" },
        { date: "2027-01-05", start: "17:30", end: "19:00", lesson: "Bài 10: Báo cáo sản phẩm cuối khóa" },
      ],
    },
    {
      idPrefix: "ses-gv4",
      class_id: "cls-ard-01",
      branch_id: "br-q7",
      location_id: "loc-leloi",
      room_name: "P.STEM 3",
      teacher_employee_id: "emp-gv4",
      assistant_employee_ids: ["emp-ta1", "emp-ta2"],
      kit_name: "Arduino Uno",
      kit_quantity: 10,
      slots: [
        { date: "2026-12-15", start: "15:30", end: "17:00", lesson: "Bài 1: Mạch LED nhấp nháy" },
        { date: "2026-12-17", start: "18:00", end: "19:30", lesson: "Bài 2: Đọc tín hiệu nút nhấn" },
        { date: "2026-12-20", start: "14:00", end: "15:30", lesson: "Bài 3: Cảm biến nhiệt ẩm DHT" },
        { date: "2026-12-22", start: "15:30", end: "17:00", lesson: "Bài 4: Hiển thị màn hình LCD" },
        { date: "2026-12-25", start: "14:00", end: "15:30", lesson: "Bài 5: Điều khiển động cơ Servo" },
        { date: "2026-12-29", start: "09:30", end: "11:00", lesson: "Bài 6: Còi báo động hồng ngoại" },
        { date: "2026-12-31", start: "14:00", end: "15:30", lesson: "Bài 7: Xe tránh vật cản mini" },
        { date: "2027-01-02", start: "08:30", end: "10:00", lesson: "Bài 8: Điều khiển qua Bluetooth" },
        { date: "2027-01-04", start: "17:30", end: "19:00", lesson: "Bài 9: Nhà thông minh IoT" },
        { date: "2027-01-06", start: "15:30", end: "17:00", lesson: "Bài 10: Triển lãm mô hình STEM" },
      ],
    },
    {
      idPrefix: "ses-ta2",
      class_id: "cls-wedo-01",
      branch_id: "br-q7",
      location_id: "loc-q7",
      room_name: "P.201",
      teacher_employee_id: "emp-gv2",
      assistant_employee_ids: ["emp-ta2"],
      kit_name: "WeDo 2.0",
      kit_quantity: 8,
      slots: [
        { date: "2026-12-19", start: "09:00", end: "10:30", lesson: "WeDo 1: Robot Milo khám phá" },
        { date: "2026-12-20", start: "09:00", end: "10:30", lesson: "WeDo 2: Quạt gió cảm biến" },
        { date: "2026-12-24", start: "16:00", end: "17:30", lesson: "WeDo 3: Xe đua tốc độ" },
        { date: "2026-12-26", start: "15:30", end: "17:00", lesson: "WeDo 4: Cá sấu ngoạm mồi" },
        { date: "2026-12-27", start: "15:30", end: "17:00", lesson: "WeDo 5: Trực thăng cứu hộ" },
        { date: "2026-12-28", start: "15:30", end: "17:00", lesson: "WeDo 6: Cánh tay kéo hàng" },
        { date: "2026-12-30", start: "16:00", end: "17:30", lesson: "WeDo 7: Robot dọn phòng" },
        { date: "2027-01-01", start: "10:30", end: "12:00", lesson: "WeDo 8: Chú ếch nhảy xa" },
        { date: "2027-01-02", start: "16:00", end: "17:30", lesson: "WeDo 9: Thú cưng thông minh" },
        { date: "2027-01-03", start: "10:30", end: "12:00", lesson: "WeDo 10: Ngày hội lắp ráp nhí" },
      ],
    },
  ];

  for (const spec of extraSpecs) {
    spec.slots.forEach((slot, idx) => {
      const wd = isoWeekday(slot.date);
      const dur = calcDurationMinutes(slot.start, slot.end);
      const isPast = slot.date < "2026-12-28";
      const sesId = `${spec.idPrefix}-${idx + 1}`;
      store.sessions.push({
        id: sesId,
        class_id: spec.class_id,
        branch_id: spec.branch_id,
        location_id: spec.location_id,
        room_name: spec.room_name,
        planned_lesson_title: slot.lesson,
        starts_at: `${slot.date}T${slot.start}:00+07:00`,
        ends_at: `${slot.date}T${slot.end}:00+07:00`,
        day_type: wd === 6 || wd === 7 ? "weekend" : "workday",
        duration_minutes: dur,
        status: isPast ? "completed" : "published",
        teacher_employee_id: spec.teacher_employee_id,
        assistant_employee_id: spec.assistant_employee_ids[0] ?? null,
        assistant_employee_ids: [...spec.assistant_employee_ids],
        acknowledged_by_employee_ids: spec.teacher_employee_id ? [spec.teacher_employee_id] : [],
        conflict_override_reason: null,
        conflict_override_by: null,
        kit_name: spec.kit_name,
        kit_quantity: spec.kit_quantity,
        revision: 1,
        version: 1,
        headcount_report: null,
        student_attendance: [],
        teaching_report: isPast
          ? {
              completion_status: "completed",
              notes: "Hoàn thành tốt nội dung bài học.",
              issues: "",
              media_names: [],
              submitted_by_employee_id: spec.teacher_employee_id ?? spec.assistant_employee_ids[0] ?? "emp-gv1",
              submitted_at: `${slot.date}T${slot.end}:00+07:00`,
            }
          : null,
        room_handover: null,
        learning_logs: [],
        compliance: {
          status: isPast ? "completed_on_time" : "pending",
          deduction_percent: 0,
          overdue_hours: 0,
          reminder_stage: "none",
          waived_by: null,
          waived_reason: null,
        },
      });
      if (isPast && idx < 2) {
        const tsEmp = spec.idPrefix === "ses-ta2" ? "emp-ta2" : spec.teacher_employee_id;
        if (tsEmp) {
          store.timesheet_entries.push({
            id: `ts-${sesId}`,
            employee_id: tsEmp,
            branch_id: spec.branch_id,
            session_id: sesId,
            work_date: slot.date,
            duration_minutes: dur,
            day_type: wd === 6 || wd === 7 ? "weekend" : "workday",
            work_type: spec.idPrefix === "ses-ta2" ? "assistant" : "teaching",
            compliance_deduction_pct: 0,
            status: "approved",
            dispute: null,
          });
        }
      }
    });
  }

  return store;
}

export function buildAuthContext(store: DemoStore, employee: DemoEmployee): AuthUserContext {
  const grants: PermissionGrant[] = [];
  let maxVersion = 1;
  for (const roleId of employee.role_ids) {
    const role = store.roles.find((r) => r.id === roleId);
    if (!role) continue;
    maxVersion = Math.max(maxVersion, role.permission_version);
    for (const p of role.permissions) {
      if (p.granted_scope === "branch") {
        for (const bid of employee.branch_ids) {
          grants.push({
            permission_key: p.permission_key,
            scope: "branch",
            branch_id: bid,
            class_id: null,
            role_id: role.id,
          });
        }
      } else if (p.granted_scope === "assigned_class") {
        const classIds = store.classes
          .filter((cls) =>
            store.sessions.some(
              (s) =>
                s.class_id === cls.id &&
                (s.teacher_employee_id === employee.id ||
                  s.assistant_employee_id === employee.id),
            ),
          )
          .map((c) => c.id);
        for (const cid of classIds) {
          grants.push({
            permission_key: p.permission_key,
            scope: "assigned_class",
            branch_id: null,
            class_id: cid,
            role_id: role.id,
          });
        }
      } else {
        grants.push({
          permission_key: p.permission_key,
          scope: p.granted_scope,
          branch_id: null,
          class_id: null,
          role_id: role.id,
        });
      }
    }
  }
  return {
    user_id: employee.user_id,
    organization_id: store.organization.id,
    employee_id: employee.id,
    is_active: employee.employment_status === "active",
    mfa_verified: employee.mfa_verified,
    permission_version: maxVersion,
    grants,
  };
}

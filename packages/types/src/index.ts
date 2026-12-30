export type ClientPlatform = "web" | "ios" | "android";

export type ScopeLevel = "own" | "assigned_class" | "branch" | "org";

export const SCOPE_RANK: Readonly<Record<ScopeLevel, number>> = {
  own: 1,
  assigned_class: 2,
  branch: 3,
  org: 4,
};

export type SodMode =
  | "strict"
  | "escalate_to_super_admin"
  | "break_glass_with_audit";

export type StudentAttendanceMode =
  | "headcount_only"
  | "roster_checklist"
  | "roster_with_photo";

export type StudentAttendanceStatus =
  | "present"
  | "absent_unexcused"
  | "absent_excused"
  | "late"
  | "left_early";

export type TrainingDeliveryMode = "in_person" | "online" | "hybrid";

export type AvailabilityStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected"
  | "withdrawn"
  | "superseded";

export type AvailabilityReviewScope =
  | "single_entry"
  | "week"
  | "month"
  | "employee_month"
  | "all_pending_in_scope";

export type SwapRequestStatus =
  | "pending_replacement_consent"
  | "replacement_declined"
  | "pending_manager_approval"
  | "approved"
  | "rejected"
  | "cancelled";

export type SwapOverQuotaAction =
  | "block_request"
  | "allow_with_warning"
  | "allow_with_penalty";

export type LeaveRequestStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "rejected"
  | "withdrawn"
  | "cancelled";

export type PayCalculationMethod =
  | "monthly"
  | "hourly"
  | "per_session"
  | "allowance"
  | "bonus"
  | "deduction";

export type DayTypeScope = "any" | "workday" | "weekend" | "holiday";

export type PayrollRunStatus =
  | "draft"
  | "calculated"
  | "pending_employee_confirmation"
  | "in_review"
  | "returned"
  | "approved"
  | "locked"
  | "exported"
  | "cancelled";

export type AppUpdateMode = "none" | "soft" | "force";

export interface AppVersionPolicy {
  platform: Exclude<ClientPlatform, "web">;
  min_supported_version: string;
  latest_version: string;
  update_mode: AppUpdateMode;
  store_url: string | null;
  message: string | null;
}

export interface ApiErrorEnvelope {
  code: string;
  message: string;
  details?: unknown;
  request_id: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  next_cursor: string | null;
  total_count?: number;
}

export interface PermissionGrant {
  permission_key: string;
  scope: ScopeLevel;
  branch_id: string | null;
  class_id: string | null;
  role_id: string;
}

export interface AuthUserContext {
  user_id: string;
  organization_id: string;
  employee_id: string | null;
  is_active: boolean;
  mfa_verified: boolean;
  permission_version: number;
  grants: PermissionGrant[];
}

export interface RealtimeBroadcastEvent {
  entity: string;
  id: string;
  version: number;
  action: "created" | "updated" | "deleted" | "status_changed" | "permission_changed";
  branch_id?: string | null;
}

export const PRIVILEGED_MFA_PERMISSIONS = [
  "permission.manage",
  "role.assign",
  "payroll.approve",
  "payroll.lock",
] as const;

export const SHARED_ROUTE_PATHS = {
  home: "/",
  schedule: "/schedule",
  attendance: "/attendance",
  attendanceExceptionDetail: (id: string) => `/attendance/exceptions/${id}`,
  inbox: "/inbox",
  more: "/more",
  roles: "/roles",
  employees: "/employees",
  branches: "/branches",
  courses: "/courses",
  classes: "/classes",
  timesheets: "/timesheets",
  payrollRunDetail: (id: string) => `/payroll/runs/${id}`,
  sessionDetail: (id: string) => `/sessions/${id}`,
  cms: "/cms",
  leads: "/leads",
  assets: "/assets",
  reports: "/reports",
  audit: "/audit",
  settings: "/settings",
} as const;

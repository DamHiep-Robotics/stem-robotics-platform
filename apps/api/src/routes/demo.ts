import {
  applyPercentageDeductionVnd,
  canMutatePermissionManageHolders,
  computeHourlyPayVnd,
  evaluateGeofence,
  hasPermission,
  sanitizeCsvCell,
} from "@stem/business-rules";
import type { AvailabilityReviewScope, ScopeLevel } from "@stem/types";
import { Hono } from "hono";
import type { AppEnv } from "../app.js";
import {
  buildAuthContext,
  calcDurationMinutes,
  formatScheduleText,
  generateClassSessions,
  parseDecimalLocale,
  parseGoogleMapsCoords,
  type ClassPlanningMode,
  type DemoClass,
  type DemoEmployee,
  type DemoStore,
  type ScheduleCadence,
} from "../store.js";

function nowIso(): string {
  return new Date().toISOString();
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createDemoRouter(store: DemoStore) {
  const api = new Hono<AppEnv>();

  const getActor = (req: Request): DemoEmployee | null => {
    const auth = req.headers.get("authorization");
    const headerUser = req.headers.get("x-demo-user-id");
    let userId: string | null = headerUser;
    if (!userId && auth?.startsWith("Bearer demo:")) {
      userId = auth.slice("Bearer demo:".length).trim();
    }
    if (!userId) return null;
    return store.employees.find((e) => e.user_id === userId) ?? null;
  };

  const logAudit = (params: {
    actor: DemoEmployee;
    action: string;
    entityType: string;
    entityId: string;
    reason: string;
    before: string;
    after: string;
    platform: string;
  }) => {
    store.audit_logs.unshift({
      id: uid("aud"),
      actor_user_id: params.actor.user_id,
      actor_name: params.actor.full_name,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId,
      reason: params.reason,
      before_summary: params.before,
      after_summary: params.after,
      client_platform: params.platform,
      created_at: nowIso(),
    });
  };

  const pushNotification = (userId: string, type: string, title: string, body: string, path: string) => {
    store.notifications.unshift({
      id: uid("noti"),
      user_id: userId,
      type,
      title,
      body,
      deep_link_path: path,
      read_at: null,
      created_at: nowIso(),
    });
  };

  const checkPerm = (
    actor: DemoEmployee,
    permissionKey: string,
    requiredScope: ScopeLevel,
    opts?: { branchId?: string; classId?: string; ownerUserId?: string },
  ) => {
    const ctx = buildAuthContext(store, actor);
    return hasPermission(ctx, {
      permissionKey,
      requiredScope,
      ...(opts?.branchId ? { branchId: opts.branchId } : {}),
      ...(opts?.classId ? { classId: opts.classId } : {}),
      ...(opts?.ownerUserId ? { ownerUserId: opts.ownerUserId } : {}),
    });
  };

  const canAny = (actor: DemoEmployee, perm: string, branchId?: string, classId?: string) =>
    checkPerm(actor, perm, "org") ||
    (branchId
      ? checkPerm(actor, perm, "branch", { branchId })
      : actor.branch_ids.some((bid) => checkPerm(actor, perm, "branch", { branchId: bid }))) ||
    (classId ? checkPerm(actor, perm, "assigned_class", { classId }) : false) ||
    checkPerm(actor, perm, "own", { ownerUserId: actor.user_id });

  // --- Public unauthenticated endpoints ---
  api.get("/public/overview", (c) =>
    c.json({
      organization: store.organization,
      branches: store.branches.filter((b) => b.status === "active"),
      courses: store.cms_courses,
      projects: store.cms_projects.filter((p) => p.consent_verified),
      team: store.cms_team_profiles,
    }),
  );

  api.post("/public/leads", async (c) => {
    const body = (await c.req.json()) as {
      name?: string;
      phone?: string;
      email?: string;
      branch_id?: string;
      inquiry_type?: string;
      message?: string;
      consent_granted?: boolean;
    };
    if (!body.name?.trim() || !body.phone?.trim()) {
      return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng nhập họ tên và số điện thoại.", request_id: c.get("requestId") }, 400);
    }
    if (!body.consent_granted) {
      return c.json({ code: "CONSENT_REQUIRED", message: "Vui lòng đồng ý chính sách bảo mật dữ liệu.", request_id: c.get("requestId") }, 400);
    }
    const lead = {
      id: uid("lead"),
      name: body.name.trim(),
      phone: body.phone.trim(),
      email: body.email?.trim() ?? "",
      branch_id: body.branch_id ?? store.branches[0]?.id ?? "br-q1",
      inquiry_type: body.inquiry_type ?? "Tư vấn khóa học",
      message: body.message?.trim() ?? "",
      consent_granted: true,
      status: "new" as const,
      activities: [{ note: "Đăng ký từ Website công khai", by: "Khách vãng lai", at: nowIso() }],
      created_at: nowIso(),
    };
    store.leads.unshift(lead);
    for (const emp of store.employees.filter((e) => e.role_ids.includes("role-super-admin") || (e.role_ids.includes("role-center-manager") && e.branch_ids.includes(lead.branch_id)))) {
      pushNotification(emp.user_id, "new_lead", "Khách hàng đăng ký mới", `${lead.name} — ${lead.inquiry_type}`, "/leads");
    }
    return c.json(lead, 201);
  });

  // --- Demo user list & MFA toggle (for interactive review!) ---
  api.get("/auth/demo-users", (c) =>
    c.json({
      users: store.employees.map((e) => ({
        user_id: e.user_id,
        employee_id: e.id,
        full_name: e.full_name,
        title_vi: e.title_vi,
        branch_ids: e.branch_ids,
        role_ids: e.role_ids,
        role_names: e.role_ids.map((rid) => store.roles.find((r) => r.id === rid)?.name ?? rid),
        mfa_verified: e.mfa_verified,
      })),
    }),
  );

  api.post("/auth/demo-toggle-mfa", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    actor.mfa_verified = !actor.mfa_verified;
    logAudit({
      actor,
      action: "auth.mfa_toggled",
      entityType: "profile",
      entityId: actor.user_id,
      reason: "Kiểm thử xác thực 2 lớp (MFA P0)",
      before: String(!actor.mfa_verified),
      after: String(actor.mfa_verified),
      platform: c.get("clientPlatform"),
    });
    return c.json({ mfa_verified: actor.mfa_verified });
  });

  // --- Auth-protected endpoints ---
  api.get("/session-bootstrap", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const authCtx = buildAuthContext(store, actor);
    const hasOrgEmpRead = checkPerm(actor, "employee.read", "org");
    const hasPrivateRead = checkPerm(actor, "employee.private.read", "org");
    const hasOrgSchedule = checkPerm(actor, "schedule.read", "org");
    const visibleBranches = checkPerm(actor, "branch.read", "org")
      ? store.branches
      : store.branches.filter((b) => actor.branch_ids.includes(b.id));

    const visibleEmployees = store.employees
      .filter((e) => hasOrgEmpRead || e.user_id === actor.user_id || e.branch_ids.some((bid) => actor.branch_ids.includes(bid)))
      .map((e) => {
        const canRevealPii = hasPrivateRead || e.user_id === actor.user_id;
        return {
          ...e,
          // ALWAYS masked by default — explicit audited reveal required!
          private_profile: null,
          can_reveal_private_profile: canRevealPii,
          private_profile_masked: canRevealPii
            ? {
                national_id_masked: `••••••••${e.private_profile.national_id_number.slice(-4)}`,
                bank_name: e.private_profile.bank_name,
                bank_account_masked: `••••••${e.private_profile.bank_account_number.slice(-4)}`,
              }
            : null,
        };
      });

    const visibleSessions = store.sessions.filter(
      (s) =>
        hasOrgSchedule ||
        (checkPerm(actor, "schedule.read", "branch", { branchId: s.branch_id }) && actor.branch_ids.includes(s.branch_id)) ||
        (s.status !== "draft" &&
          (s.teacher_employee_id === actor.id ||
            s.assistant_employee_id === actor.id ||
            (s.assistant_employee_ids ?? []).includes(actor.id))),
    );

    const canReviewAtt = canAny(actor, "attendance.review");
    const visibleAttendance = store.attendance_records.filter(
      (a) =>
        checkPerm(actor, "attendance.review", "org") ||
        checkPerm(actor, "attendance.review", "branch", { branchId: a.branch_id }) ||
        a.employee_id === actor.id,
    );

    // Deduplicate availabilities by (employee_id, starts_at, ends_at, status)
    const seenAv = new Set<string>();
    const visibleAvailabilities = store.availabilities.filter((av) => {
      const allowed =
        checkPerm(actor, "availability.review", "org") ||
        checkPerm(actor, "availability.review", "branch", { branchId: av.branch_id }) ||
        av.employee_id === actor.id;
      if (!allowed) return false;
      const key = `${av.employee_id}|${av.starts_at}|${av.ends_at}|${av.status}`;
      if (seenAv.has(key)) return false;
      seenAv.add(key);
      return true;
    });

    const serverNowIso = nowIso();
    const serverToday = serverNowIso.slice(0, 10);

    const visibleTimesheets = store.timesheet_entries
      .filter(
        (ts) =>
          checkPerm(actor, "timesheet.read", "org") ||
          checkPerm(actor, "timesheet.read", "branch", { branchId: ts.branch_id }) ||
          ts.employee_id === actor.id,
      )
      .map((ts) => {
        const ses = store.sessions.find((s) => s.id === ts.session_id);
        const cls = ses ? store.classes.find((c) => c.id === ses.class_id) : undefined;
        const completedBy =
          ses?.room_handover?.completed_by_employee_id ??
          ses?.teaching_report?.submitted_by_employee_id ??
          null;
        return {
          ...ts,
          class_id: ses?.class_id ?? null,
          class_name: cls?.name ?? null,
          class_format: cls?.class_format ?? "chinh_khoa",
          is_future_session: ts.work_date > serverToday,
          completed_by_employee_id: completedBy,
          waived_by: ses?.compliance.waived_by ?? null,
          waived_reason: ses?.compliance.waived_reason ?? null,
          compliance_status: ses?.compliance.status ?? "pending",
        };
      });

    const canSeePayrollAdmin =
      checkPerm(actor, "payroll.prepare", "org") ||
      checkPerm(actor, "payroll.lock", "org") ||
      checkPerm(actor, "payroll.release_payslip", "org");

    const myPayslips = store.payroll_runs
      .filter((pr) => pr.released_at !== null || pr.status === "pending_employee_confirmation")
      .map((pr) => ({
        payroll_run_id: pr.id,
        period_label: pr.period_label,
        status: pr.status,
        released_at: pr.released_at,
        awaiting_my_confirmation:
          pr.status === "pending_employee_confirmation" &&
          !pr.confirmed_employee_ids.includes(actor.id),
        confirmed_by_me: pr.confirmed_employee_ids.includes(actor.id),
        lines: pr.lines.filter((l) => l.employee_id === actor.id),
      }))
      .filter((p) => p.lines.length > 0);

    const quotaSummary = store.employees.map((e) => {
      const swapUsed = store.staff_adjustment_logs.filter(
        (l) => l.employee_id === e.id && !l.exempt_from_quota,
      ).length;
      const leaveUsed = store.leave_requests.filter(
        (lv) => lv.employee_id === e.id && (lv.status === "approved" || lv.status === "submitted"),
      ).length;
      const total = swapUsed + leaveUsed;
      return {
        employee_id: e.id,
        swap_used: swapUsed,
        leave_used: leaveUsed,
        total_used: total,
        max_quota: store.policies.swap_quota_max_per_month,
        exceeded: total > store.policies.swap_quota_max_per_month,
      };
    });

    const swapCountThisMonth = store.staff_adjustment_logs.filter(
      (l) => l.employee_id === actor.id && !l.exempt_from_quota,
    ).length;

    const sortedAuditLogs = [...store.audit_logs].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );

    // Ensure synced -1h compliance reminder alerts appear consistently
    const complianceAlerts = store.sessions
      .filter(
        (s) =>
          !s.teaching_report &&
          s.compliance.status !== "waived" &&
          s.compliance.reminder_stage !== "none" &&
          (s.teacher_employee_id === actor.id ||
            s.assistant_employee_id === actor.id ||
            canAny(actor, "teaching_report.waive_penalty", s.branch_id)),
      )
      .map((s) => ({
        id: `alert-comp-${s.id}`,
        session_id: s.id,
        user_id: actor.user_id,
        type: "report_reminder",
        title:
          s.compliance.overdue_hours >= 23
            ? "Cảnh báo trước mốc 24h (nguy cơ trừ 100%)"
            : s.compliance.overdue_hours >= 12
              ? "Quá hạn 12h (đã áp mức trừ 50%)"
              : "Nhắc nộp báo cáo trước mốc 12h (-1h)",
        body: `${store.classes.find((cl) => cl.id === s.class_id)?.name ?? s.class_id} — ${s.planned_lesson_title}`,
        deep_link_path: `/sessions/${s.id}`,
        read_at: null,
        created_at: s.ends_at,
      }));

    const userNotifications = store.notifications.filter((n) => n.user_id === actor.user_id);
    const mergedNotifications = [
      ...complianceAlerts.filter((ca) => !userNotifications.some((n) => n.deep_link_path === ca.deep_link_path && n.type === "report_reminder")),
      ...userNotifications,
    ].sort((a, b) => b.created_at.localeCompare(a.created_at));

    const canSeePayProfiles =
      canSeePayrollAdmin || checkPerm(actor, "employee.read", "org") || checkPerm(actor, "employee.read", "branch", { branchId: actor.branch_ids[0] ?? "br-q1" });
    const canSeeAllSwaps = canAny(actor, "schedule.swap_review");
    const visibleSwapRequests = canSeeAllSwaps
      ? store.swap_requests
      : store.swap_requests.filter(
          (sw) => sw.requester_employee_id === actor.id || sw.proposed_employee_id === actor.id,
        );

    return c.json({
      server_now: serverNowIso,
      server_today: serverToday,
      me: {
        ...authCtx,
        full_name: actor.full_name,
        title_vi: actor.title_vi,
        branch_ids: actor.branch_ids,
        role_ids: actor.role_ids,
        swap_count_this_month: swapCountThisMonth,
      },
      organization: store.organization,
      policies: store.policies,
      branches: visibleBranches,
      locations: store.locations,
      class_formats: store.class_formats,
      permission_catalog: store.permission_catalog,
      roles: store.roles,
      employees: visibleEmployees,
      students: store.students,
      classes: store.classes,
      sessions: visibleSessions,
      availabilities: visibleAvailabilities,
      availability_batches: store.availability_batches,
      swap_requests: visibleSwapRequests,
      staff_adjustment_logs: store.staff_adjustment_logs,
      quota_summary: quotaSummary,
      leave_requests: store.leave_requests.filter(
        (lv) =>
          checkPerm(actor, "leave.review", "org") ||
          checkPerm(actor, "leave.review", "branch", { branchId: lv.branch_id }) ||
          lv.employee_id === actor.id,
      ),
      trainings: store.trainings,
      attendance_records: visibleAttendance,
      timesheet_entries: visibleTimesheets,
      pay_profiles: canSeePayProfiles
        ? store.pay_profiles
        : store.pay_profiles.filter((pp) => pp.employee_id === actor.id),
      payroll_runs: canSeePayrollAdmin ? store.payroll_runs : [],
      my_payslips: myPayslips,
      leads: canAny(actor, "lead.manage") ? store.leads : [],
      assets: store.assets,
      notifications: mergedNotifications,
      audit_logs: checkPerm(actor, "audit.read", "org") ? sortedAuditLogs : [],
      data_export_logs: canSeePayrollAdmin ? store.data_export_logs : [],
      can_review_attendance: canReviewAtt,
    });
  });

  // --- Update Own Personal Profile (Hồ sơ cá nhân — kỹ năng & khả năng đứng lớp do quản lý đánh giá!) ---
  api.patch("/me/profile", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const body = (await c.req.json()) as {
      full_name?: string;
      phone?: string;
      work_email?: string;
      home_area?: string;
      private_profile?: Partial<typeof actor.private_profile>;
    };
    if (body.full_name?.trim()) actor.full_name = body.full_name.trim();
    if (body.phone !== undefined) actor.phone = body.phone.trim();
    if (body.work_email !== undefined) actor.work_email = body.work_email.trim();
    if (body.home_area !== undefined) actor.home_area = body.home_area.trim();
    // skills & teaching_capabilities are intentionally NOT editable by self (manager-evaluated only)
    if (body.private_profile) {
      const pp = body.private_profile;
      if (pp.national_id_number !== undefined) actor.private_profile.national_id_number = pp.national_id_number.trim();
      if (pp.tax_code !== undefined) actor.private_profile.tax_code = pp.tax_code.trim();
      if (pp.bank_name !== undefined) actor.private_profile.bank_name = pp.bank_name.trim();
      if (pp.bank_account_number !== undefined) actor.private_profile.bank_account_number = pp.bank_account_number.trim();
      if (pp.emergency_contact_phone !== undefined) actor.private_profile.emergency_contact_phone = pp.emergency_contact_phone.trim();
      if (pp.home_address !== undefined) actor.private_profile.home_address = pp.home_address.trim();
    }
    logAudit({
      actor,
      action: "employee.profile_updated",
      entityType: "employee",
      entityId: actor.id,
      reason: "Nhân sự tự cập nhật hồ sơ cá nhân",
      before: "previous_profile",
      after: "updated_profile",
      platform: c.get("clientPlatform"),
    });
    return c.json({ ok: true, employee: actor });
  });

  // --- Audited PII Reveal Endpoint ---
  api.post("/employees/:id/private-profile/reveal", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const target = store.employees.find((e) => e.id === c.req.param("id"));
    if (!target) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy nhân sự.", request_id: c.get("requestId") }, 404);
    const allowed = target.user_id === actor.user_id || checkPerm(actor, "employee.private.read", "org");
    if (!allowed) {
      return c.json({ code: "FORBIDDEN", message: "Bạn không có quyền xem thông tin định danh cá nhân.", request_id: c.get("requestId") }, 403);
    }
    logAudit({
      actor,
      action: "employee.private_profile_viewed",
      entityType: "employee_private_profile",
      entityId: target.id,
      reason: `Mở xem CCCD và số tài khoản ngân hàng của ${target.full_name}`,
      before: "masked",
      after: "revealed_in_session",
      platform: c.get("clientPlatform"),
    });
    return c.json({
      employee_id: target.id,
      private_profile: target.private_profile,
    });
  });

  // --- Dynamic RBAC Mutation (5 Guardrails) ---
  api.put("/roles/:roleId/permissions", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const ctx = buildAuthContext(store, actor);
    const hasGrant = ctx.grants.some((g) => g.permission_key === "permission.manage" && g.scope === "org");
    if (!hasGrant) {
      return c.json({ code: "FORBIDDEN", message: "Bạn không có quyền permission.manage.", request_id: c.get("requestId") }, 403);
    }
    if (!actor.mfa_verified) {
      return c.json({ code: "MFA_REQUIRED", message: "Bắt buộc bật MFA (P0) để chỉnh ma trận phân quyền.", request_id: c.get("requestId") }, 403);
    }
    const role = store.roles.find((r) => r.id === c.req.param("roleId"));
    if (!role) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy vai trò.", request_id: c.get("requestId") }, 404);

    const body = (await c.req.json()) as {
      permission_key: string;
      enabled: boolean;
      granted_scope?: ScopeLevel;
      reason?: string;
    };
    if (body.permission_key === "availability.edit_others") {
      return c.json({ code: "FORBIDDEN_PERMISSION", message: "Không tồn tại quyền quản lý sửa lịch rảnh nhân viên.", request_id: c.get("requestId") }, 400);
    }
    const before = role.permissions.find((p) => p.permission_key === body.permission_key);
    if (role.is_protected && body.permission_key === "permission.manage" && !body.enabled) {
      if (!canMutatePermissionManageHolders(0)) {
        return c.json({ code: "ANTI_LOCKOUT", message: "Anti-lockout: Không thể gỡ permission.manage khỏi Super Admin cuối cùng!", request_id: c.get("requestId") }, 409);
      }
    }
    if (body.enabled) {
      const scope = body.granted_scope ?? "branch";
      const existing = role.permissions.find((p) => p.permission_key === body.permission_key);
      if (existing) existing.granted_scope = scope;
      else role.permissions.push({ permission_key: body.permission_key, granted_scope: scope });
    } else {
      role.permissions = role.permissions.filter((p) => p.permission_key !== body.permission_key);
    }
    role.permission_version += 1;
    logAudit({
      actor,
      action: "role.permission_updated",
      entityType: "role",
      entityId: role.id,
      reason: body.reason?.trim() || "Điều chỉnh quyền động trong vận hành",
      before: before ? `${before.permission_key}:${before.granted_scope}` : "none",
      after: body.enabled ? `${body.permission_key}:${body.granted_scope ?? "branch"}` : "removed",
      platform: c.get("clientPlatform"),
    });
    return c.json({ role, permission_version: role.permission_version });
  });

  // --- Create Custom Role & Assign Roles to Employee ---
  api.post("/roles", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "permission.manage", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền tạo vai trò mới.", request_id: c.get("requestId") }, 403);
    }
    if (!actor.mfa_verified) {
      return c.json({ code: "MFA_REQUIRED", message: "Cần bật xác thực 2 lớp để tạo vai trò.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as { name: string; description?: string };
    if (!body.name?.trim()) return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng nhập tên vai trò.", request_id: c.get("requestId") }, 400);
    const code = body.name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_");
    const role = {
      id: uid("role"),
      code,
      name: body.name.trim(),
      description: body.description?.trim() || "Vai trò tùy chỉnh",
      is_protected: false,
      permission_version: 1,
      permissions: [{ permission_key: "branch.read", granted_scope: "branch" as ScopeLevel }],
    };
    store.roles.push(role);
    logAudit({
      actor,
      action: "role.created",
      entityType: "role",
      entityId: role.id,
      reason: `Tạo vai trò mới: ${role.name}`,
      before: "none",
      after: role.name,
      platform: c.get("clientPlatform"),
    });
    return c.json(role, 201);
  });

  api.post("/employees/:id/roles", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "role.assign", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền gán vai trò cho nhân sự.", request_id: c.get("requestId") }, 403);
    }
    if (!actor.mfa_verified) {
      return c.json({ code: "MFA_REQUIRED", message: "Cần bật xác thực 2 lớp để gán vai trò.", request_id: c.get("requestId") }, 403);
    }
    const emp = store.employees.find((e) => e.id === c.req.param("id"));
    if (!emp) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy nhân sự.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { role_ids: string[] };
    const before = emp.role_ids.join(",");
    // Anti-lockout: prevent removing super_admin from the last active admin
    const isRemovingSuper = emp.role_ids.includes("role-super-admin") && !body.role_ids.includes("role-super-admin");
    if (isRemovingSuper) {
      const remaining = store.employees.filter((e) => e.id !== emp.id && e.role_ids.includes("role-super-admin") && e.employment_status === "active").length;
      if (remaining < 1) {
        return c.json({ code: "ANTI_LOCKOUT", message: "Không thể gỡ vai trò quản trị viên khỏi tài khoản duy nhất còn hoạt động.", request_id: c.get("requestId") }, 409);
      }
    }
    emp.role_ids = [...new Set(body.role_ids)];
    logAudit({
      actor,
      action: "employee.roles_updated",
      entityType: "employee",
      entityId: emp.id,
      reason: `Cập nhật vai trò cho ${emp.full_name}`,
      before,
      after: emp.role_ids.join(","),
      platform: c.get("clientPlatform"),
    });
    return c.json(emp);
  });

  // --- Manager Evaluation of Skills & Teaching Capabilities ---
  api.patch("/employees/:id/evaluation", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "employee.read") && !canAny(actor, "role.assign"))) {
      return c.json({ code: "FORBIDDEN", message: "Chỉ quản lý mới được đánh giá kỹ năng & khả năng đứng lớp.", request_id: c.get("requestId") }, 403);
    }
    const emp = store.employees.find((e) => e.id === c.req.param("id"));
    if (!emp) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy nhân sự.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { skills?: string[]; teaching_capabilities?: string[] };
    const before = `Kỹ năng=${emp.skills.join(",")} | KN=${emp.teaching_capabilities.join(",")}`;
    if (Array.isArray(body.skills)) emp.skills = body.skills.map((s) => s.trim()).filter(Boolean);
    if (Array.isArray(body.teaching_capabilities)) emp.teaching_capabilities = body.teaching_capabilities.map((s) => s.trim()).filter(Boolean);
    logAudit({
      actor,
      action: "employee.evaluated",
      entityType: "employee",
      entityId: emp.id,
      reason: `Quản lý cập nhật đánh giá năng lực của ${emp.full_name}`,
      before,
      after: `Kỹ năng=${emp.skills.join(",")} | KN=${emp.teaching_capabilities.join(",")}`,
      platform: c.get("clientPlatform"),
    });
    return c.json(emp);
  });

  // --- Manager Update Employee Salary Profile (Tab 4 Nhân sự) ---
  api.put("/employees/:id/pay-profile", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!checkPerm(actor, "payroll.prepare", "org") && !checkPerm(actor, "permission.manage", "org"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền cấu hình mức lương nhân sự.", request_id: c.get("requestId") }, 403);
    }
    const emp = store.employees.find((e) => e.id === c.req.param("id"));
    if (!emp) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy nhân sự.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as {
      standard_workdays?: string;
      monthly_hour_quota?: number;
      monthly_salary_vnd?: number;
      hourly_rate_vnd?: number;
      per_session_rate_vnd?: number;
      weekend_allowance_vnd?: number;
      project_bonus_vnd?: number;
    };
    const rules: Array<{ employee_id: string; method: "monthly" | "hourly" | "per_session" | "allowance" | "bonus"; rate_vnd: number; day_type_scope: "workday" | "weekend" | "any"; label: string }> = [];
    if (Number(body.monthly_salary_vnd) > 0) rules.push({ employee_id: emp.id, method: "monthly", rate_vnd: Math.round(Number(body.monthly_salary_vnd)), day_type_scope: "workday", label: "Lương cố định" });
    if (Number(body.hourly_rate_vnd) > 0) rules.push({ employee_id: emp.id, method: "hourly", rate_vnd: Math.round(Number(body.hourly_rate_vnd)), day_type_scope: "any", label: "Giờ dạy thực tế" });
    if (Number(body.per_session_rate_vnd) > 0) rules.push({ employee_id: emp.id, method: "per_session", rate_vnd: Math.round(Number(body.per_session_rate_vnd)), day_type_scope: "any", label: "Thù lao theo buổi" });
    if (Number(body.weekend_allowance_vnd) > 0) rules.push({ employee_id: emp.id, method: "allowance", rate_vnd: Math.round(Number(body.weekend_allowance_vnd)), day_type_scope: "weekend", label: "Phụ cấp cuối tuần / sự kiện" });
    if (Number(body.project_bonus_vnd) > 0) rules.push({ employee_id: emp.id, method: "bonus", rate_vnd: Math.round(Number(body.project_bonus_vnd)), day_type_scope: "any", label: "Thưởng / phụ cấp dự án" });
    const profile = {
      employee_id: emp.id,
      standard_workdays: body.standard_workdays?.trim() || "Thứ 2 – Thứ 6",
      monthly_hour_quota: Math.max(0, Number(body.monthly_hour_quota) || 0),
      rules,
    };
    const idx = store.pay_profiles.findIndex((p) => p.employee_id === emp.id);
    if (idx >= 0) store.pay_profiles[idx] = profile;
    else store.pay_profiles.push(profile);
    logAudit({
      actor,
      action: "payroll.profile_updated",
      entityType: "pay_profile",
      entityId: emp.id,
      reason: `Cập nhật mức lương cho ${emp.full_name}`,
      before: idx >= 0 ? "updated" : "none",
      after: rules.map((r) => `${r.label}=${r.rate_vnd}`).join("; "),
      platform: c.get("clientPlatform"),
    });
    return c.json(profile);
  });

  // --- Edit / Delete Role (Tab 5 Phân quyền) ---
  api.patch("/roles/:roleId", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "permission.manage", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền sửa vai trò.", request_id: c.get("requestId") }, 403);
    }
    if (!actor.mfa_verified) {
      return c.json({ code: "MFA_REQUIRED", message: "Cần bật xác thực 2 lớp để sửa vai trò.", request_id: c.get("requestId") }, 403);
    }
    const role = store.roles.find((r) => r.id === c.req.param("roleId"));
    if (!role) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy vai trò.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { name?: string; description?: string };
    const before = role.name;
    if (body.name?.trim()) role.name = body.name.trim();
    if (body.description !== undefined) role.description = body.description.trim();
    logAudit({
      actor,
      action: "role.updated",
      entityType: "role",
      entityId: role.id,
      reason: `Cập nhật thông tin vai trò ${role.name}`,
      before,
      after: role.name,
      platform: c.get("clientPlatform"),
    });
    return c.json(role);
  });

  api.delete("/roles/:roleId", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "permission.manage", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền xóa vai trò.", request_id: c.get("requestId") }, 403);
    }
    if (!actor.mfa_verified) {
      return c.json({ code: "MFA_REQUIRED", message: "Cần bật xác thực 2 lớp để xóa vai trò.", request_id: c.get("requestId") }, 403);
    }
    const role = store.roles.find((r) => r.id === c.req.param("roleId"));
    if (!role) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy vai trò.", request_id: c.get("requestId") }, 404);
    if (role.is_protected) {
      return c.json({ code: "PROTECTED_ROLE", message: "Không thể xóa vai trò hệ thống được bảo vệ.", request_id: c.get("requestId") }, 409);
    }
    const assigned = store.employees.filter((e) => e.role_ids.includes(role.id));
    if (assigned.length > 0) {
      return c.json({ code: "ROLE_IN_USE", message: `Vai trò đang được gán cho ${assigned.length} nhân sự. Vui lòng gỡ khỏi nhân sự trước khi xóa.`, request_id: c.get("requestId") }, 409);
    }
    store.roles = store.roles.filter((r) => r.id !== role.id);
    logAudit({
      actor,
      action: "role.deleted",
      entityType: "role",
      entityId: role.id,
      reason: `Xóa vai trò ${role.name}`,
      before: role.name,
      after: "deleted",
      platform: c.get("clientPlatform"),
    });
    return c.json({ ok: true });
  });

  // --- Branches & Locations Full CRUD (with geofence permission gate) ---
  api.post("/branches", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !canAny(actor, "branch.manage")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền thêm cơ sở.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as { code: string; name: string; address: string };
    if (!body.name?.trim()) return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng nhập tên cơ sở.", request_id: c.get("requestId") }, 400);
    const branch = {
      id: uid("br"),
      code: (body.code?.trim() || body.name.trim().slice(0, 3)).toUpperCase(),
      name: body.name.trim(),
      address: body.address?.trim() || "",
      timezone: "Asia/Ho_Chi_Minh",
      status: "active" as const,
    };
    store.branches.push(branch);
    logAudit({
      actor,
      action: "branch.created",
      entityType: "branch",
      entityId: branch.id,
      reason: `Thêm cơ sở mới: ${branch.name}`,
      before: "none",
      after: branch.name,
      platform: c.get("clientPlatform"),
    });
    return c.json(branch, 201);
  });

  api.patch("/branches/:id", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !canAny(actor, "branch.manage")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền đổi tên/cập nhật cơ sở.", request_id: c.get("requestId") }, 403);
    }
    const br = store.branches.find((b) => b.id === c.req.param("id"));
    if (!br) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy cơ sở.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { name?: string; address?: string; code?: string };
    const before = br.name;
    if (body.name?.trim()) br.name = body.name.trim();
    if (body.address !== undefined) br.address = body.address.trim();
    if (body.code?.trim()) br.code = body.code.trim().toUpperCase();
    logAudit({
      actor,
      action: "branch.updated",
      entityType: "branch",
      entityId: br.id,
      reason: `Cập nhật cơ sở: ${br.name}`,
      before,
      after: br.name,
      platform: c.get("clientPlatform"),
    });
    return c.json(br);
  });

  api.delete("/branches/:id", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !canAny(actor, "branch.delete")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền xóa/ngừng hoạt động cơ sở.", request_id: c.get("requestId") }, 403);
    }
    const br = store.branches.find((b) => b.id === c.req.param("id"));
    if (!br) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy cơ sở.", request_id: c.get("requestId") }, 404);
    store.branches = store.branches.filter((b) => b.id !== br.id);
    logAudit({
      actor,
      action: "branch.deleted",
      entityType: "branch",
      entityId: br.id,
      reason: `Xóa cơ sở ${br.name}`,
      before: br.name,
      after: "deleted",
      platform: c.get("clientPlatform"),
    });
    return c.json({ ok: true });
  });

  // --- Shared Branch Locations (with Google Maps link auto-parse!) ---
  api.post("/locations", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "location.manage") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền thêm địa điểm.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as {
      name: string;
      address: string;
      google_maps_url?: string;
      latitude?: number;
      longitude?: number;
      geofence_radius_m?: number;
      max_accepted_accuracy_m?: number;
      location_type?: "branch_campus" | "partner_school" | "external";
      branch_ids?: string[];
    };
    const parsed = body.google_maps_url ? parseGoogleMapsCoords(body.google_maps_url) : null;
    const lat = parsed?.lat ?? (Number.isFinite(Number(body.latitude)) ? Number(body.latitude) : 10.7745);
    const lng = parsed?.lng ?? (Number.isFinite(Number(body.longitude)) ? Number(body.longitude) : 106.7035);
    const mapsUrl = body.google_maps_url?.trim() || `https://www.google.com/maps?q=${lat},${lng}`;
    const loc = {
      id: uid("loc"),
      name: body.name.trim(),
      short_name: body.name.trim().replace(/^CS\s+/i, ""),
      address: body.address.trim(),
      google_maps_url: mapsUrl,
      latitude: lat,
      longitude: lng,
      geofence_radius_m: Math.max(10, Number(body.geofence_radius_m) || 100),
      max_accepted_accuracy_m: Math.max(10, Number(body.max_accepted_accuracy_m) || 50),
      qr_enabled: true,
      location_type: body.location_type ?? "partner_school",
      branch_ids: body.branch_ids?.length ? body.branch_ids : ["br-q1"],
    };
    store.locations.push(loc);
    logAudit({
      actor,
      action: "location.created",
      entityType: "location",
      entityId: loc.id,
      reason: `Thêm địa điểm ${loc.name}`,
      before: "none",
      after: `${loc.name} (${loc.latitude},${loc.longitude}, r=${loc.geofence_radius_m}m)`,
      platform: c.get("clientPlatform"),
    });
    return c.json(loc, 201);
  });

  api.patch("/locations/:id", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const loc = store.locations.find((l) => l.id === c.req.param("id"));
    if (!loc) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy địa điểm.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as {
      name?: string;
      address?: string;
      google_maps_url?: string;
      location_type?: "branch_campus" | "partner_school" | "external";
      latitude?: number;
      longitude?: number;
      geofence_radius_m?: number;
      max_accepted_accuracy_m?: number;
      branch_ids?: string[];
    };
    const touchingGeo =
      body.google_maps_url !== undefined ||
      body.latitude !== undefined ||
      body.longitude !== undefined ||
      body.geofence_radius_m !== undefined ||
      body.max_accepted_accuracy_m !== undefined;
    if (touchingGeo && !canAny(actor, "location.geofence.manage") && !canAny(actor, "location.manage")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền gắn định vị / chỉnh bán kính chấm công.", request_id: c.get("requestId") }, 403);
    }
    if (!touchingGeo && !canAny(actor, "location.manage") && !canAny(actor, "branch.manage")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền cập nhật địa điểm.", request_id: c.get("requestId") }, 403);
    }
    const before = `${loc.name} | ${loc.address} (${loc.latitude},${loc.longitude}, r=${loc.geofence_radius_m}m)`;
    if (body.name?.trim()) {
      loc.name = body.name.trim();
      loc.short_name = body.name.trim().replace(/^CS\s+/i, "");
    }
    if (body.address !== undefined) loc.address = body.address.trim();
    if (body.location_type) loc.location_type = body.location_type;
    if (body.google_maps_url !== undefined) {
      const rawUrl = body.google_maps_url.trim();
      const parsed = parseGoogleMapsCoords(rawUrl);
      if (parsed) {
        loc.latitude = parsed.lat;
        loc.longitude = parsed.lng;
      }
      if (rawUrl) loc.google_maps_url = rawUrl.startsWith("http") ? rawUrl : `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`;
    }
    if (body.latitude !== undefined && Number.isFinite(Number(body.latitude))) loc.latitude = Number(body.latitude);
    if (body.longitude !== undefined && Number.isFinite(Number(body.longitude))) loc.longitude = Number(body.longitude);
    if (body.geofence_radius_m !== undefined && Number(body.geofence_radius_m) > 0) loc.geofence_radius_m = Math.round(Number(body.geofence_radius_m));
    if (body.max_accepted_accuracy_m !== undefined && Number(body.max_accepted_accuracy_m) > 0) loc.max_accepted_accuracy_m = Math.round(Number(body.max_accepted_accuracy_m));
    if (body.branch_ids?.length) loc.branch_ids = body.branch_ids;
    logAudit({
      actor,
      action: "location.updated",
      entityType: "location",
      entityId: loc.id,
      reason: `Cập nhật địa điểm / định vị ${loc.name}`,
      before,
      after: `${loc.name} | ${loc.address} (${loc.latitude},${loc.longitude}, r=${loc.geofence_radius_m}m)`,
      platform: c.get("clientPlatform"),
    });
    return c.json(loc);
  });

  api.delete("/locations/:id", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "location.manage") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền xóa địa điểm.", request_id: c.get("requestId") }, 403);
    }
    const loc = store.locations.find((l) => l.id === c.req.param("id"));
    if (!loc) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy địa điểm.", request_id: c.get("requestId") }, 404);
    store.locations = store.locations.filter((l) => l.id !== loc.id);
    logAudit({
      actor,
      action: "location.deleted",
      entityType: "location",
      entityId: loc.id,
      reason: `Xóa địa điểm ${loc.name}`,
      before: loc.name,
      after: "deleted",
      platform: c.get("clientPlatform"),
    });
    return c.json({ ok: true });
  });

  // --- Class Formats CRUD (Hình thức lớp học: thêm / sửa / xóa) ---
  api.post("/class-formats", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền thêm hình thức lớp học.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as { label: string; description?: string };
    if (!body.label?.trim()) {
      return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng nhập tên hình thức lớp học.", request_id: c.get("requestId") }, 400);
    }
    const code = body.label.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    if (store.class_formats.some((f) => f.code === code)) {
      return c.json({ code: "DUPLICATE", message: "Hình thức lớp học này đã tồn tại.", request_id: c.get("requestId") }, 409);
    }
    const item = { code, label: body.label.trim(), description: body.description?.trim() || "" };
    store.class_formats.push(item);
    return c.json(item, 201);
  });

  api.patch("/class-formats/:code", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền sửa hình thức lớp học.", request_id: c.get("requestId") }, 403);
    }
    const item = store.class_formats.find((f) => f.code === c.req.param("code"));
    if (!item) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy hình thức lớp học.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { label?: string; description?: string };
    if (body.label?.trim()) item.label = body.label.trim();
    if (body.description !== undefined) item.description = body.description.trim();
    return c.json(item);
  });

  api.delete("/class-formats/:code", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền xóa hình thức lớp học.", request_id: c.get("requestId") }, 403);
    }
    const code = c.req.param("code");
    const inUse = store.classes.some((cl) => cl.class_format === code);
    if (inUse) {
      return c.json({ code: "IN_USE", message: "Đang có lớp học sử dụng hình thức này, vui lòng chuyển sang hình thức khác trước khi xóa.", request_id: c.get("requestId") }, 409);
    }
    store.class_formats = store.class_formats.filter((f) => f.code !== code);
    return c.json({ ok: true });
  });

  // --- Smart Staff Picker (grouped: available / scheduled_other_time / busy, sorted by competency desc) ---
  api.get("/staff-picker", (c) => {
    const daysParam = c.req.query("days") || "";
    const startTime = c.req.query("start_time") || "17:30";
    const endTime = c.req.query("end_time") || "19:00";
    const targetDays = daysParam.split(",").map(Number).filter((d) => d >= 1 && d <= 7);

    const eligible = store.employees.filter((e) =>
      e.employment_status === "active" &&
      e.role_ids.some((r) => ["role-teacher", "role-ta", "role-academic-manager", "role-center-manager"].includes(r)),
    );

    const scoreOf = (e: DemoEmployee) => e.skills.length + e.teaching_capabilities.length;
    const isWeekdayIn = (isoDate: string) => {
      const jsDay = new Date(`${isoDate}T12:00:00+07:00`).getDay();
      const isoDay = jsDay === 0 ? 7 : jsDay;
      return targetDays.includes(isoDay);
    };

    const available: Array<Record<string, unknown>> = [];
    const scheduledOther: Array<Record<string, unknown>> = [];
    const busy: Array<Record<string, unknown>> = [];

    for (const emp of eligible) {
      const matchingSessions = store.sessions.filter((s) => {
        const isAssigned = s.teacher_employee_id === emp.id || (s.assistant_employee_ids ?? []).includes(emp.id);
        if (!isAssigned) return false;
        return targetDays.length === 0 || isWeekdayIn(s.starts_at.slice(0, 10));
      });
      const hasOverlap = matchingSessions.some((s) => {
        const sStart = s.starts_at.slice(11, 16);
        const sEnd = s.ends_at.slice(11, 16);
        return startTime < sEnd && endTime > sStart;
      });
      const hasLeave = store.leave_requests.some((lv) => lv.employee_id === emp.id && lv.status === "approved");
      const hasApprovedAv = store.availabilities.some((a) => {
        if (a.employee_id !== emp.id || a.status !== "approved") return false;
        return targetDays.length === 0 || isWeekdayIn(a.starts_at.slice(0, 10));
      });

      const info = {
        employee_id: emp.id,
        full_name: emp.full_name,
        title_vi: emp.title_vi.replace(" / Super Admin", ""),
        competency_score: scoreOf(emp),
        skills: emp.skills,
        teaching_capabilities: emp.teaching_capabilities,
      };

      if (hasOverlap || hasLeave) {
        busy.push({ ...info, reason: hasLeave ? "Đang nghỉ phép" : "Trùng khung giờ dạy" });
      } else if (matchingSessions.length > 0) {
        scheduledOther.push({ ...info, reason: `Đã xếp ${matchingSessions.length} buổi (khác giờ)` });
      } else {
        available.push({ ...info, reason: hasApprovedAv ? "Có lịch rảnh đã duyệt" : "Chưa trùng lịch" });
      }
    }

    const byScoreDesc = (a: Record<string, unknown>, b: Record<string, unknown>) =>
      Number(b.competency_score) - Number(a.competency_score) || String(a.full_name).localeCompare(String(b.full_name));

    return c.json({
      available: available.sort(byScoreDesc),
      scheduled_other_time: scheduledOther.sort(byScoreDesc),
      busy: busy.sort(byScoreDesc),
    });
  });

  // --- Classes Management CRUD (Quản lý lớp — điều phối, tự động đồng bộ lịch dạy) ---
  api.post("/classes", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền tạo lớp học.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as {
      code: string;
      name: string;
      course_name?: string;
      class_format?: string;
      lesson_coefficient?: number | string;
      branch_id?: string;
      location_id: string;
      room_name?: string;
      schedule_days?: number[];
      start_time?: string;
      end_time?: string;
      schedule_cadence?: ScheduleCadence;
      planning_mode?: ClassPlanningMode;
      total_sessions?: number | string | null;
      schedule_text?: string;
      default_kit_name?: string;
      default_kit_quantity?: number;
      default_teacher_employee_id?: string | null;
      default_assistant_employee_id?: string | null;
      default_assistant_employee_ids?: string[];
      student_attendance_mode?: "headcount_only" | "roster_checklist" | "roster_with_photo";
      student_attendance_modes?: Array<"headcount_only" | "roster_checklist" | "roster_with_photo">;
      requires_student_learning_log?: boolean;
      generate_weeks?: number;
    };
    if (!body.code?.trim() || !body.name?.trim()) {
      return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng nhập mã lớp và tên lớp.", request_id: c.get("requestId") }, 400);
    }
    const coeff = parseDecimalLocale(body.lesson_coefficient ?? 1.0);
    if (!Number.isFinite(coeff) || coeff <= 0) {
      return c.json({ code: "VALIDATION_ERROR", message: "Hệ số lương tiết dạy không hợp lệ (chấp nhận dạng 1.3 hoặc 1,3, lớn hơn 0).", request_id: c.get("requestId") }, 400);
    }
    const days = [...new Set((body.schedule_days ?? []).map(Number).filter((d) => d >= 1 && d <= 7))].sort((a, b) => a - b);
    const startTime = (body.start_time || "17:30").trim();
    const endTime = (body.end_time || "19:00").trim();
    if (days.length === 0) {
      return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng chọn ít nhất 1 thứ học trong tuần.", request_id: c.get("requestId") }, 400);
    }
    if (calcDurationMinutes(startTime, endTime) <= 0) {
      return c.json({ code: "VALIDATION_ERROR", message: "Giờ kết thúc phải lớn hơn giờ bắt đầu.", request_id: c.get("requestId") }, 400);
    }
    const cadence: ScheduleCadence = body.schedule_cadence ?? "weekly";
    const planningMode: ClassPlanningMode = body.planning_mode ?? "monthly";
    const totalSessions = planningMode === "fixed_count" ? Math.max(1, Math.round(Number(body.total_sessions) || 12)) : null;

    const loc = store.locations.find((l) => l.id === body.location_id);
    const derivedBranchId = body.branch_id || loc?.branch_ids[0] || "br-q1";
    const assistants = [
      ...new Set(
        (body.default_assistant_employee_ids ?? (body.default_assistant_employee_id ? [body.default_assistant_employee_id] : [])).filter(Boolean),
      ),
    ];
    const rawModes: Array<"headcount_only" | "roster_checklist" | "roster_with_photo"> =
      body.student_attendance_modes && body.student_attendance_modes.length > 0
        ? body.student_attendance_modes
        : body.student_attendance_mode
          ? [body.student_attendance_mode]
          : ["roster_checklist"];
    const attModes: Array<"headcount_only" | "roster_checklist" | "roster_with_photo"> = [
      ...new Set(rawModes),
    ];
    const teacherId = body.default_teacher_employee_id?.trim() ? body.default_teacher_employee_id.trim() : null;
    const cls: DemoClass = {
      id: uid("cls"),
      code: body.code.trim().toUpperCase(),
      name: body.name.trim(),
      course_name: body.course_name?.trim() || body.name.trim(),
      class_format: body.class_format ?? "chinh_khoa",
      lesson_coefficient: coeff,
      branch_id: derivedBranchId,
      location_id: body.location_id || "loc-q1",
      room_name: body.room_name?.trim() || "W-306",
      schedule_days: days,
      start_time: startTime,
      end_time: endTime,
      schedule_cadence: cadence,
      planning_mode: planningMode,
      total_sessions: totalSessions,
      generated_until_date: null,
      schedule_text: formatScheduleText(days, startTime, endTime),
      default_kit_name: body.default_kit_name?.trim() || "",
      default_kit_quantity: Math.max(0, Number(body.default_kit_quantity) || 0),
      default_teacher_employee_id: teacherId,
      default_assistant_employee_id: assistants[0] ?? null,
      default_assistant_employee_ids: assistants,
      student_attendance_mode: attModes[0] ?? "roster_checklist",
      student_attendance_modes: attModes.length ? attModes : ["roster_checklist"],
      requires_student_learning_log: Boolean(body.requires_student_learning_log),
      publish_status: "draft" as const,
      student_ids: [],
    };
    store.classes.push(cls);

    // Generate full course if fixed_count, or first month (through 2027-01-31) if monthly
    const generated = planningMode === "fixed_count"
      ? generateClassSessions(cls, "2026-12-28", 12, "draft", { maxSessions: totalSessions })
      : generateClassSessions(cls, "2026-12-28", 5, "draft", { endDateIso: "2027-01-31" });
    cls.generated_until_date = generated.length ? generated[generated.length - 1]!.starts_at.slice(0, 10) : "2027-01-31";
    store.sessions.push(...generated);

    logAudit({
      actor,
      action: "class.created",
      entityType: "class",
      entityId: cls.id,
      reason: `Tạo lớp mới: ${cls.code} — ${cls.name} (sinh ${generated.length} buổi chờ gửi GV)`,
      before: "none",
      after: `${cls.code} (${cls.schedule_text}, hệ số ${coeff})`,
      platform: c.get("clientPlatform"),
    });
    return c.json({ ...cls, generated_sessions_count: generated.length }, 201);
  });

  // --- Generate Next Month Schedule for Open-Ended / Monthly Classes ---
  api.post("/classes/:id/generate-month", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền tạo lịch tháng tiếp theo.", request_id: c.get("requestId") }, 403);
    }
    const cls = store.classes.find((x) => x.id === c.req.param("id"));
    if (!cls) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy lớp học.", request_id: c.get("requestId") }, 404);
    const existingSessions = store.sessions.filter((s) => s.class_id === cls.id).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    const lastDate = cls.generated_until_date || (existingSessions.length ? existingSessions[existingSessions.length - 1]!.starts_at.slice(0, 10) : "2027-01-31");
    const lastD = new Date(`${lastDate}T12:00:00+07:00`);
    const nextStart = new Date(lastD.getFullYear(), lastD.getMonth() + 1, 1);
    const nextEnd = new Date(lastD.getFullYear(), lastD.getMonth() + 2, 0);
    const startIso = `${nextStart.getFullYear()}-${String(nextStart.getMonth() + 1).padStart(2, "0")}-01`;
    const endIso = `${nextEnd.getFullYear()}-${String(nextEnd.getMonth() + 1).padStart(2, "0")}-${String(nextEnd.getDate()).padStart(2, "0")}`;
    const generated = generateClassSessions(cls, startIso, 5, "draft", {
      startLessonIndex: existingSessions.length + 1,
      maxSessions: null,
      endDateIso: endIso,
    });
    store.sessions.push(...generated);
    cls.generated_until_date = endIso;
    cls.publish_status = "draft";
    logAudit({
      actor,
      action: "class.month_generated",
      entityType: "class",
      entityId: cls.id,
      reason: `Tạo thêm ${generated.length} buổi học cho tháng ${nextStart.getMonth() + 1}/${nextStart.getFullYear()}`,
      before: lastDate,
      after: endIso,
      platform: c.get("clientPlatform"),
    });
    return c.json({ class_id: cls.id, generated_count: generated.length, generated_until_date: endIso });
  });

  api.patch("/classes/:id", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền cập nhật lớp học.", request_id: c.get("requestId") }, 403);
    }
    const cls = store.classes.find((x) => x.id === c.req.param("id"));
    if (!cls) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy lớp học.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as Partial<Omit<typeof cls, "lesson_coefficient">> & {
      lesson_coefficient?: number | string;
      default_assistant_employee_ids?: string[];
      student_attendance_modes?: Array<"headcount_only" | "roster_checklist" | "roster_with_photo">;
    };
    const prevScheduleKey = `${cls.schedule_days.join(",")}|${cls.start_time}|${cls.end_time}|${cls.schedule_cadence}|${cls.planning_mode}|${cls.total_sessions}`;

    if (body.code?.trim()) cls.code = body.code.trim().toUpperCase();
    if (body.name?.trim()) cls.name = body.name.trim();
    if (body.class_format) cls.class_format = body.class_format;
    if (body.lesson_coefficient !== undefined) {
      const coeff = parseDecimalLocale(body.lesson_coefficient);
      if (!Number.isFinite(coeff) || coeff <= 0) {
        return c.json({ code: "VALIDATION_ERROR", message: "Hệ số lương tiết dạy không hợp lệ (chấp nhận dạng 1.3 hoặc 1,3).", request_id: c.get("requestId") }, 400);
      }
      cls.lesson_coefficient = coeff;
    }
    if (body.schedule_cadence) cls.schedule_cadence = body.schedule_cadence;
    if (body.planning_mode) {
      cls.planning_mode = body.planning_mode;
      cls.total_sessions = body.planning_mode === "fixed_count" ? Math.max(1, Math.round(Number(body.total_sessions) || cls.total_sessions || 12)) : null;
    }
    if (body.location_id) {
      cls.location_id = body.location_id;
      const loc = store.locations.find((l) => l.id === body.location_id);
      if (loc?.branch_ids[0]) cls.branch_id = loc.branch_ids[0];
    }
    if (body.room_name !== undefined) cls.room_name = body.room_name.trim();
    if (Array.isArray(body.schedule_days)) {
      const days = [...new Set(body.schedule_days.map(Number).filter((d) => d >= 1 && d <= 7))].sort((a, b) => a - b);
      if (days.length === 0) return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng chọn ít nhất 1 thứ học trong tuần.", request_id: c.get("requestId") }, 400);
      cls.schedule_days = days;
    }
    if (body.start_time !== undefined) cls.start_time = body.start_time.trim();
    if (body.end_time !== undefined) cls.end_time = body.end_time.trim();
    if (calcDurationMinutes(cls.start_time, cls.end_time) <= 0) {
      return c.json({ code: "VALIDATION_ERROR", message: "Giờ kết thúc phải lớn hơn giờ bắt đầu.", request_id: c.get("requestId") }, 400);
    }
    cls.schedule_text = formatScheduleText(cls.schedule_days, cls.start_time, cls.end_time);

    if (body.default_kit_name !== undefined) cls.default_kit_name = body.default_kit_name.trim();
    if (body.default_kit_quantity !== undefined) cls.default_kit_quantity = Math.max(0, Number(body.default_kit_quantity));
    if (body.default_teacher_employee_id !== undefined) {
      cls.default_teacher_employee_id = body.default_teacher_employee_id?.trim() ? body.default_teacher_employee_id.trim() : null;
    }
    if (Array.isArray(body.default_assistant_employee_ids)) {
      cls.default_assistant_employee_ids = [...new Set(body.default_assistant_employee_ids.filter(Boolean))];
      cls.default_assistant_employee_id = cls.default_assistant_employee_ids[0] ?? null;
    } else if (body.default_assistant_employee_id !== undefined) {
      cls.default_assistant_employee_id = body.default_assistant_employee_id || null;
      cls.default_assistant_employee_ids = cls.default_assistant_employee_id ? [cls.default_assistant_employee_id] : [];
    }
    if (Array.isArray(body.student_attendance_modes) && body.student_attendance_modes.length > 0) {
      cls.student_attendance_modes = [...new Set(body.student_attendance_modes)];
      cls.student_attendance_mode = cls.student_attendance_modes[0]!;
    } else if (body.student_attendance_mode) {
      cls.student_attendance_mode = body.student_attendance_mode;
      cls.student_attendance_modes = [body.student_attendance_mode];
    }
    if (body.requires_student_learning_log !== undefined) cls.requires_student_learning_log = Boolean(body.requires_student_learning_log);
    cls.publish_status = "draft";

    const nextScheduleKey = `${cls.schedule_days.join(",")}|${cls.start_time}|${cls.end_time}`;
    const todayIso = "2026-12-28";
    let syncedCount = 0;

    if (prevScheduleKey !== nextScheduleKey) {
      // Regenerate untouched upcoming sessions for this class
      store.sessions = store.sessions.filter(
        (s) => !(s.class_id === cls.id && s.starts_at.slice(0, 10) >= todayIso && s.status !== "completed" && !s.teaching_report),
      );
      const regen = generateClassSessions(cls, todayIso, 3, "draft");
      store.sessions.push(...regen);
      syncedCount = regen.length;
    } else {
      for (const s of store.sessions) {
        if (s.class_id === cls.id && s.starts_at.slice(0, 10) >= todayIso && s.status !== "completed" && !s.teaching_report) {
          s.branch_id = cls.branch_id;
          s.location_id = cls.location_id;
          s.room_name = cls.room_name;
          s.kit_name = cls.default_kit_name;
          s.kit_quantity = cls.default_kit_quantity;
          s.teacher_employee_id = cls.default_teacher_employee_id;
          s.assistant_employee_ids = [...cls.default_assistant_employee_ids];
          s.assistant_employee_id = s.assistant_employee_ids[0] ?? null;
          s.status = "draft";
          s.revision += 1;
          s.version += 1;
          syncedCount += 1;
        }
      }
    }

    logAudit({
      actor,
      action: "class.updated",
      entityType: "class",
      entityId: cls.id,
      reason: `Cập nhật lớp ${cls.code} (đồng bộ ${syncedCount} buổi sắp tới, chờ gửi GV)`,
      before: prevScheduleKey,
      after: nextScheduleKey,
      platform: c.get("clientPlatform"),
    });
    return c.json({ ...cls, synced_sessions_count: syncedCount });
  });

  api.delete("/classes/:id", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền xóa lớp học.", request_id: c.get("requestId") }, 403);
    }
    const cls = store.classes.find((x) => x.id === c.req.param("id"));
    if (!cls) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy lớp học.", request_id: c.get("requestId") }, 404);
    store.classes = store.classes.filter((x) => x.id !== cls.id);
    // Remove future untouched sessions; preserve historical completed/reported sessions
    store.sessions = store.sessions.filter(
      (s) => !(s.class_id === cls.id && s.starts_at.slice(0, 10) >= "2026-12-28" && s.status !== "completed" && !s.teaching_report),
    );
    return c.json({ ok: true });
  });

  // --- Batch Confirm & Publish Schedule to Teachers/Assistants ---
  api.post("/sessions/publish-batch", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền xác nhận và gửi lịch dạy.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as {
      scope: "all" | "employee" | "class" | "location" | "weekday";
      value?: string | number;
    };
    const matching = store.sessions.filter((s) => {
      if (s.status !== "draft") return false;
      if (body.scope === "all") return true;
      if (body.scope === "employee") {
        const eid = String(body.value || "");
        return s.teacher_employee_id === eid || s.assistant_employee_id === eid || (s.assistant_employee_ids ?? []).includes(eid);
      }
      if (body.scope === "class") return s.class_id === String(body.value || "");
      if (body.scope === "location") return s.location_id === String(body.value || "");
      if (body.scope === "weekday") {
        const target = Number(body.value);
        const jsDay = new Date(`${s.starts_at.slice(0, 10)}T12:00:00+07:00`).getDay();
        const isoDay = jsDay === 0 ? 7 : jsDay;
        return isoDay === target;
      }
      return false;
    });

    const notifiedUsers = new Set<string>();
    const touchedClassIds = new Set<string>();
    for (const s of matching) {
      s.status = "published";
      s.version += 1;
      touchedClassIds.add(s.class_id);
      const staffIds = new Set<string>([
        ...(s.teacher_employee_id ? [s.teacher_employee_id] : []),
        ...(s.assistant_employee_ids ?? []),
      ]);
      for (const sid of staffIds) {
        const emp = store.employees.find((e) => e.id === sid);
        if (emp) notifiedUsers.add(emp.user_id);
      }
    }
    for (const cid of touchedClassIds) {
      const hasMoreDraft = store.sessions.some((s) => s.class_id === cid && s.status === "draft");
      if (!hasMoreDraft) {
        const cls = store.classes.find((x) => x.id === cid);
        if (cls) cls.publish_status = "published";
      }
    }
    for (const userId of notifiedUsers) {
      pushNotification(
        userId,
        "schedule_published",
        "Lịch dạy mới đã được cập nhật",
        `${actor.full_name} đã xác nhận và gửi lịch dạy (${matching.length} buổi). Vui lòng kiểm tra mục Lịch dạy.`,
        "/schedule",
      );
    }
    logAudit({
      actor,
      action: "schedule.batch_published",
      entityType: "session_batch",
      entityId: `${body.scope}:${body.value ?? "all"}`,
      reason: `Xác nhận & gửi lịch dạy cho GV (${matching.length} buổi, ${notifiedUsers.size} nhân sự nhận thông báo)`,
      before: `${matching.length} draft`,
      after: `${matching.length} published`,
      platform: c.get("clientPlatform"),
    });
    return c.json({ published_count: matching.length, notified_count: notifiedUsers.size });
  });

  // --- Create New Teaching Session (+ Thêm ca dạy mới) ---
  api.post("/sessions", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || (!canAny(actor, "schedule.swap_review") && !canAny(actor, "branch.manage"))) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền tạo ca dạy mới.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as {
      class_id: string;
      branch_id?: string;
      location_id?: string;
      planned_lesson_title: string;
      date: string;
      start_time: string;
      end_time: string;
      teacher_employee_id?: string | null;
      assistant_employee_id?: string | null;
      assistant_employee_ids?: string[];
      kit_name?: string;
      kit_quantity?: number;
      status?: "draft" | "published";
      override_conflict?: boolean;
      override_reason?: string;
    };
    if (!body.class_id || !body.date || !body.start_time || !body.end_time) {
      return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng nhập đủ lớp học, ngày và khung giờ.", request_id: c.get("requestId") }, 400);
    }
    const durationMinutes = calcDurationMinutes(body.start_time, body.end_time);
    if (durationMinutes <= 0) {
      return c.json({ code: "VALIDATION_ERROR", message: "Giờ kết thúc phải lớn hơn giờ bắt đầu.", request_id: c.get("requestId") }, 400);
    }
    const teacherId = body.teacher_employee_id?.trim() ? body.teacher_employee_id.trim() : null;
    const assistants = [
      ...new Set(
        (body.assistant_employee_ids ?? (body.assistant_employee_id ? [body.assistant_employee_id] : [])).filter(Boolean),
      ),
    ];
    const startsAt = `${body.date}T${body.start_time}:00+07:00`;
    const endsAt = `${body.date}T${body.end_time}:00+07:00`;
    const hasConflict = Boolean(
      teacherId &&
      store.sessions.some((o) => {
        if (o.teacher_employee_id !== teacherId || o.starts_at.slice(0, 10) !== body.date) return false;
        return startsAt < o.ends_at && endsAt > o.starts_at;
      }),
    );
    if (hasConflict && (!body.override_conflict || !body.override_reason?.trim())) {
      return c.json({
        code: "SCHEDULE_CONFLICT_LOCKED",
        message: "Giáo viên đang trùng lịch trong khung giờ này. Vui lòng đổi giáo viên hoặc nhập lý do cố xếp.",
        request_id: c.get("requestId"),
      }, 409);
    }
    const dow = new Date(`${body.date}T12:00:00+07:00`).getDay();
    const cls = store.classes.find((cl) => cl.id === body.class_id);
    const ses = {
      id: uid("ses"),
      class_id: body.class_id,
      branch_id: body.branch_id || cls?.branch_id || "br-q1",
      location_id: body.location_id || cls?.location_id || "loc-q1",
      room_name: cls?.room_name || "P.101",
      planned_lesson_title: body.planned_lesson_title?.trim() || "Bài học mới",
      starts_at: startsAt,
      ends_at: endsAt,
      day_type: (dow === 0 || dow === 6 ? "weekend" : "workday") as "workday" | "weekend",
      duration_minutes: durationMinutes,
      status: body.status ?? "draft",
      teacher_employee_id: teacherId,
      assistant_employee_id: assistants[0] ?? null,
      assistant_employee_ids: assistants,
      acknowledged_by_employee_ids: [],
      conflict_override_reason: hasConflict ? body.override_reason!.trim() : null,
      conflict_override_by: hasConflict ? actor.full_name : null,
      kit_name: body.kit_name?.trim() || cls?.default_kit_name || "",
      kit_quantity: Math.max(0, Number(body.kit_quantity ?? cls?.default_kit_quantity ?? 0)),
      revision: 1,
      version: 1,
      headcount_report: null,
      student_attendance: (cls?.student_ids ?? []).map((sid) => ({
        student_id: sid,
        status: "present" as const,
        photo_name: null,
        note: "",
      })),
      teaching_report: null,
      room_handover: null,
      learning_logs: [],
      compliance: { status: "pending" as const, deduction_percent: 0, overdue_hours: 0, reminder_stage: "none" as const, waived_by: null, waived_reason: null },
    };
    store.sessions.push(ses);
    logAudit({
      actor,
      action: hasConflict ? "schedule.conflict_override_assigned" : "schedule.assigned",
      entityType: "session",
      entityId: ses.id,
      reason: hasConflict ? body.override_reason!.trim() : `Thêm ca dạy mới: ${ses.planned_lesson_title}`,
      before: "none",
      after: `${body.date} ${body.start_time}-${body.end_time}`,
      platform: c.get("clientPlatform"),
    });
    return c.json(ses, 201);
  });

  // --- Update Session Lesson & Kit Usage ---
  api.patch("/sessions/:id/details", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as {
      planned_lesson_title?: string;
      kit_name?: string;
      kit_quantity?: number;
    };
    if (body.planned_lesson_title?.trim()) ses.planned_lesson_title = body.planned_lesson_title.trim();
    if (body.kit_name !== undefined) ses.kit_name = body.kit_name.trim();
    if (body.kit_quantity !== undefined && Number(body.kit_quantity) >= 0) ses.kit_quantity = Math.round(Number(body.kit_quantity));
    ses.version += 1;
    return c.json(ses);
  });

  // --- Availability Edit & Delete (employee-owned ONLY) ---
  api.patch("/availability/:id", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const av = store.availabilities.find((a) => a.id === c.req.param("id"));
    if (!av) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy khung giờ rảnh.", request_id: c.get("requestId") }, 404);
    if (av.employee_id !== actor.id) {
      return c.json({ code: "FORBIDDEN_MANAGER_EDIT", message: "Quản lý không được sửa lịch rảnh của nhân sự. Chỉ nhân viên tự điều chỉnh.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as { starts_at?: string; ends_at?: string; note?: string };
    if (av.status === "approved") {
      // Preserve approved slot and submit revision pending re-approval
      const revision = {
        id: uid("av"),
        employee_id: actor.id,
        branch_id: av.branch_id,
        starts_at: body.starts_at ?? av.starts_at,
        ends_at: body.ends_at ?? av.ends_at,
        note: body.note ?? av.note,
        status: "submitted" as const,
        supersedes_id: av.id,
        reviewer_id: null,
        reviewer_note: null,
        reviewed_at: null,
      };
      store.availabilities.unshift(revision);
      return c.json(revision, 201);
    }
    if (body.starts_at) av.starts_at = body.starts_at;
    if (body.ends_at) av.ends_at = body.ends_at;
    if (body.note !== undefined) av.note = body.note;
    av.status = "submitted";
    return c.json(av);
  });

  // --- Bulk Availability Draft Update (Step 1: put on board as draft to review before submitting!) ---
  api.post("/availability/bulk", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const body = (await c.req.json()) as {
      branch_id?: string;
      note?: string;
      submit_immediately?: boolean;
      slots: Array<{ date: string; start_time: string; end_time: string }>;
    };
    if (!Array.isArray(body.slots) || body.slots.length === 0) {
      return c.json({ code: "VALIDATION_ERROR", message: "Vui lòng thêm ít nhất 1 khung giờ rảnh.", request_id: c.get("requestId") }, 400);
    }
    const created = [];
    for (const slot of body.slots) {
      if (!slot.date || !slot.start_time || !slot.end_time) continue;
      if (calcDurationMinutes(slot.start_time, slot.end_time) <= 0) continue;
      const entry = {
        id: uid("av"),
        employee_id: actor.id,
        branch_id: body.branch_id || actor.branch_ids[0] || "br-q1",
        starts_at: `${slot.date}T${slot.start_time}:00+07:00`,
        ends_at: `${slot.date}T${slot.end_time}:00+07:00`,
        note: body.note?.trim() || "Đăng ký khung giờ rảnh",
        status: (body.submit_immediately ? "submitted" : "draft") as "draft" | "submitted",
        supersedes_id: null,
        pending_action: null,
        reviewer_id: null,
        reviewer_note: null,
        reviewed_at: null,
      };
      store.availabilities.unshift(entry);
      created.push(entry);
    }
    return c.json({ count: created.length, status: body.submit_immediately ? "submitted" : "draft", items: created }, 201);
  });

  // --- Step 2: Submit ALL draft availability slots for Manager Approval ---
  api.post("/availability/submit-drafts", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const drafts = store.availabilities.filter((a) => a.employee_id === actor.id && a.status === "draft");
    for (const d of drafts) {
      d.status = "submitted";
    }
    if (drafts.length > 0) {
      for (const mgr of store.employees.filter((e) => e.role_ids.includes("role-super-admin") || e.role_ids.includes("role-center-manager") || e.role_ids.includes("role-academic-manager"))) {
        pushNotification(mgr.user_id, "availability_submitted", "Lịch rảnh mới chờ duyệt", `${actor.full_name} vừa gửi ${drafts.length} khung giờ rảnh chờ duyệt.`, "/availability");
      }
      logAudit({
        actor,
        action: "availability.drafts_submitted",
        entityType: "availability",
        entityId: actor.id,
        reason: `Gửi ${drafts.length} khung giờ rảnh từ bảng nháp lên quản lý duyệt`,
        before: "draft",
        after: "submitted",
        platform: c.get("clientPlatform"),
      });
    }
    return c.json({ submitted_count: drafts.length });
  });

  api.delete("/availability/:id", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const av = store.availabilities.find((a) => a.id === c.req.param("id"));
    if (!av) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy khung giờ rảnh.", request_id: c.get("requestId") }, 404);
    if (av.employee_id !== actor.id) {
      return c.json({ code: "FORBIDDEN_MANAGER_EDIT", message: "Chỉ nhân sự mới được xóa/rút lịch rảnh của chính mình.", request_id: c.get("requestId") }, 403);
    }
    if (av.status === "approved") {
      // Approved slot: create a delete-request pending manager approval (keep original intact!)
      const reqDel = {
        id: uid("av"),
        employee_id: actor.id,
        branch_id: av.branch_id,
        starts_at: av.starts_at,
        ends_at: av.ends_at,
        note: `Yêu cầu xóa khung giờ đã duyệt (${av.note})`,
        status: "submitted" as const,
        supersedes_id: av.id,
        pending_action: "delete" as const,
        reviewer_id: null,
        reviewer_note: null,
        reviewed_at: null,
      };
      store.availabilities.unshift(reqDel);
      return c.json({ pending_approval: true, item: reqDel }, 202);
    }
    store.availabilities = store.availabilities.filter((a) => a.id !== av.id);
    return c.json({ ok: true, pending_approval: false });
  });

  // --- Availability (Employee-only edit; 5-scope manager batch approval) ---
  api.post("/availability", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const body = (await c.req.json()) as {
      employee_id?: string;
      branch_id: string;
      starts_at: string;
      ends_at: string;
      note: string;
      supersedes_id?: string | null;
    };
    if (body.employee_id && body.employee_id !== actor.id) {
      return c.json({ code: "FORBIDDEN_MANAGER_EDIT", message: "Quản lý KHÔNG có quyền sửa lịch rảnh của nhân viên. Chỉ nhân sự tự gửi/sửa.", request_id: c.get("requestId") }, 403);
    }
    const entry = {
      id: uid("av"),
      employee_id: actor.id,
      branch_id: body.branch_id || actor.branch_ids[0] || "br-q1",
      starts_at: body.starts_at,
      ends_at: body.ends_at,
      note: body.note || "Khung giờ đăng ký mới",
      status: "submitted" as const,
      supersedes_id: body.supersedes_id ?? null,
      reviewer_id: null,
      reviewer_note: null,
      reviewed_at: null,
    };
    store.availabilities.unshift(entry);
    return c.json(entry, 201);
  });

  api.post("/availability/review-batch", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const body = (await c.req.json()) as {
      review_scope: AvailabilityReviewScope;
      decision: "approve" | "reject";
      reason?: string;
      entry_id?: string;
      employee_id?: string;
    };
    if (!canAny(actor, "availability.review")) {
      return c.json({ code: "FORBIDDEN", message: "Bạn không có quyền duyệt lịch rảnh.", request_id: c.get("requestId") }, 403);
    }
    if (body.decision === "reject" && !body.reason?.trim()) {
      return c.json({ code: "REASON_REQUIRED", message: "Bắt buộc nhập lý do khi từ chối lịch rảnh.", request_id: c.get("requestId") }, 400);
    }
    const targets = store.availabilities.filter((av) => {
      if (av.status !== "submitted") return false;
      if (av.employee_id === actor.id) return false; // SoD: cannot self-approve
      const branchAllowed = checkPerm(actor, "availability.review", "org") || checkPerm(actor, "availability.review", "branch", { branchId: av.branch_id });
      if (!branchAllowed) return false;
      if (body.review_scope === "single_entry") return av.id === body.entry_id;
      if (body.review_scope === "employee_month") return av.employee_id === body.employee_id;
      return true;
    });
    for (const av of targets) {
      av.status = body.decision === "approve" ? "approved" : "rejected";
      av.reviewer_id = actor.id;
      av.reviewer_note = body.reason?.trim() ?? (body.decision === "approve" ? "Đã duyệt" : "Từ chối");
      av.reviewed_at = nowIso();
      if (body.decision === "approve" && av.supersedes_id) {
        if (av.pending_action === "delete") {
          store.availabilities = store.availabilities.filter((o) => o.id !== av.supersedes_id && o.id !== av.id);
        } else {
          const old = store.availabilities.find((o) => o.id === av.supersedes_id);
          if (old) old.status = "superseded";
        }
      }
    }
    const batch = {
      id: uid("avb"),
      scope: body.review_scope,
      decision: body.decision,
      count: targets.length,
      reviewed_by: actor.full_name,
      reason: body.reason?.trim() ?? "Duyệt theo lô",
      created_at: nowIso(),
    };
    store.availability_batches.unshift(batch);
    logAudit({
      actor,
      action: `availability.batch_${body.decision}`,
      entityType: "availability_review_batch",
      entityId: batch.id,
      reason: batch.reason,
      before: `${targets.length} đơn submitted`,
      after: `${body.decision} (${body.review_scope})`,
      platform: c.get("clientPlatform"),
    });
    return c.json(batch);
  });

  // --- Replacement candidates (Available & Privacy-safe Unavailable) ---
  api.get("/sessions/:id/replacement-candidates", (c) => {
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const available: Array<{ employee_id: string; full_name: string; skills: string[]; reason: string }> = [];
    const unavailable: Array<{ employee_id: string; full_name: string; reason: string }> = [];

    for (const emp of store.employees.filter((e) => e.id !== ses.teacher_employee_id && (e.role_ids.includes("role-teacher") || e.role_ids.includes("role-ta")))) {
      const hasApprovedAv = store.availabilities.some((a) => a.employee_id === emp.id && a.status === "approved");
      const hasLeave = store.leave_requests.some((lv) => lv.employee_id === emp.id && lv.status === "approved" && lv.impacted_session_ids.includes(ses.id));
      const hasConflict = store.sessions.some(
        (other) =>
          other.id !== ses.id &&
          (other.teacher_employee_id === emp.id || (other.assistant_employee_ids ?? []).includes(emp.id)) &&
          other.starts_at.slice(0, 10) === ses.starts_at.slice(0, 10) &&
          ses.starts_at < other.ends_at &&
          ses.ends_at > other.starts_at,
      );
      if (hasLeave) {
        unavailable.push({ employee_id: emp.id, full_name: emp.full_name, reason: "Đang nghỉ phép đã duyệt" });
      } else if (hasConflict) {
        unavailable.push({ employee_id: emp.id, full_name: emp.full_name, reason: "Trùng khung giờ buổi khác (ẩn chi tiết riêng tư)" });
      } else if (!hasApprovedAv) {
        unavailable.push({ employee_id: emp.id, full_name: emp.full_name, reason: "Chưa có lịch rảnh được duyệt" });
      } else {
        available.push({ employee_id: emp.id, full_name: emp.full_name, skills: emp.skills, reason: "Rảnh khung giờ & không trùng lịch" });
      }
    }
    return c.json({ available, unavailable });
  });

  // --- 2-Step Shift Swap (Remind / Cancel / Conflict Override) ---
  api.post("/change-requests/:id/remind", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const sw = store.swap_requests.find((r) => r.id === c.req.param("id"));
    if (!sw) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy yêu cầu đổi ca.", request_id: c.get("requestId") }, 404);
    sw.reminder_count += 1;
    sw.last_reminded_at = nowIso();
    const targetEmp = store.employees.find((e) => e.id === sw.proposed_employee_id);
    if (targetEmp) {
      pushNotification(
        targetEmp.user_id,
        "swap_reminder",
        "Nhắc xác nhận dạy thay",
        `${actor.full_name} nhắc bạn phản hồi yêu cầu dạy thay.`,
        "/schedule",
      );
    }
    logAudit({
      actor,
      action: "schedule.swap_reminded",
      entityType: "swap_request",
      entityId: sw.id,
      reason: `Gửi nhắc lần ${sw.reminder_count} cho giáo viên dạy thay`,
      before: "pending_replacement_consent",
      after: `reminded_${sw.reminder_count}`,
      platform: c.get("clientPlatform"),
    });
    return c.json(sw);
  });

  api.post("/change-requests/:id/cancel", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const sw = store.swap_requests.find((r) => r.id === c.req.param("id"));
    if (!sw) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy yêu cầu đổi ca.", request_id: c.get("requestId") }, 404);
    if (sw.requester_employee_id !== actor.id && !canAny(actor, "schedule.swap_review")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền hủy yêu cầu này.", request_id: c.get("requestId") }, 403);
    }
    sw.status = "cancelled";
    logAudit({
      actor,
      action: "schedule.swap_cancelled",
      entityType: "swap_request",
      entityId: sw.id,
      reason: "Hủy yêu cầu đổi ca khi đang chờ phản hồi",
      before: "pending_replacement_consent",
      after: "cancelled",
      platform: c.get("clientPlatform"),
    });
    return c.json(sw);
  });

  api.post("/sessions/:id/assign-staff", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !canAny(actor, "schedule.swap_review")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền phân công nhân sự.", request_id: c.get("requestId") }, 403);
    }
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as {
      teacher_employee_id: string;
      override_conflict?: boolean;
      override_reason?: string;
    };
    const hasConflict = store.sessions.some(
      (o) => o.id !== ses.id && o.teacher_employee_id === body.teacher_employee_id && o.starts_at.slice(0, 10) === ses.starts_at.slice(0, 10),
    );
    if (hasConflict && (!body.override_conflict || !body.override_reason?.trim())) {
      return c.json({
        code: "SCHEDULE_CONFLICT_LOCKED",
        message: "Nhân sự đang trùng lịch — bị khóa cứng. Nếu quản lý cố xếp, bắt buộc nhập lý do.",
        request_id: c.get("requestId"),
      }, 409);
    }
    const before = ses.teacher_employee_id;
    ses.teacher_employee_id = body.teacher_employee_id;
    ses.conflict_override_reason = hasConflict ? body.override_reason!.trim() : null;
    ses.conflict_override_by = hasConflict ? actor.full_name : null;
    ses.revision += 1;
    ses.version += 1;
    logAudit({
      actor,
      action: hasConflict ? "schedule.conflict_override_assigned" : "schedule.assigned",
      entityType: "session",
      entityId: ses.id,
      reason: hasConflict ? body.override_reason!.trim() : "Phân công nhân sự",
      before: `GV=${before}`,
      after: `GV=${body.teacher_employee_id}`,
      platform: c.get("clientPlatform"),
    });
    return c.json(ses);
  });

  api.post("/sessions/:id/change-requests", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { proposed_employee_id: string; reason: string };
    const usedCount = store.staff_adjustment_logs.filter((l) => l.employee_id === actor.id && !l.exempt_from_quota).length;
    if (usedCount >= store.policies.swap_quota_max_per_month && store.policies.swap_over_quota_action === "block_request") {
      return c.json({ code: "SWAP_QUOTA_EXCEEDED", message: "Đã vượt giới hạn đổi ca tháng này.", request_id: c.get("requestId") }, 409);
    }
    const reqItem = {
      id: uid("sw"),
      session_id: ses.id,
      requester_employee_id: actor.id,
      proposed_employee_id: body.proposed_employee_id,
      reason: body.reason || "Đề xuất đổi ca",
      status: "pending_replacement_consent" as const,
      exempt_from_quota: false,
      reminder_count: 0,
      last_reminded_at: null,
      reviewer_note: null,
      created_at: nowIso(),
    };
    store.swap_requests.unshift(reqItem);
    const targetEmp = store.employees.find((e) => e.id === body.proposed_employee_id);
    if (targetEmp) {
      pushNotification(targetEmp.user_id, "swap_consent", "Yêu cầu xác nhận dạy thay", `${actor.full_name} nhờ bạn dạy thay buổi ${ses.planned_lesson_title}.`, "/schedule");
    }
    return c.json({
      request: reqItem,
      quota_warning: usedCount >= store.policies.swap_quota_max_per_month ? `Cảnh báo: đã dùng ${usedCount}/${store.policies.swap_quota_max_per_month} lượt điều chỉnh tháng.` : null,
    }, 201);
  });

  api.post("/change-requests/:id/replacement-respond", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const sw = store.swap_requests.find((r) => r.id === c.req.param("id"));
    if (!sw) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy yêu cầu.", request_id: c.get("requestId") }, 404);
    if (sw.proposed_employee_id !== actor.id) {
      return c.json({ code: "FORBIDDEN", message: "Chỉ giáo viên được đề xuất dạy thay mới được xác nhận bước này.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as { accept: boolean };
    sw.status = body.accept ? "pending_manager_approval" : "replacement_declined";
    if (body.accept) {
      for (const mgr of store.employees.filter((e) => e.role_ids.includes("role-super-admin") || e.role_ids.includes("role-center-manager") || e.role_ids.includes("role-academic-manager"))) {
        pushNotification(mgr.user_id, "swap_approval", "Đổi ca chờ quản lý duyệt", `GV dạy thay (${actor.full_name}) đã đồng ý nhận ca.`, "/inbox");
      }
    }
    return c.json(sw);
  });

  api.post("/change-requests/:id/review", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !canAny(actor, "schedule.swap_review")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền duyệt đổi ca.", request_id: c.get("requestId") }, 403);
    }
    const sw = store.swap_requests.find((r) => r.id === c.req.param("id"));
    if (!sw) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy yêu cầu.", request_id: c.get("requestId") }, 404);
    if (sw.status !== "pending_manager_approval") {
      return c.json({ code: "INVALID_STATE", message: "Cần GV dạy thay đồng ý trước khi quản lý duyệt.", request_id: c.get("requestId") }, 409);
    }
    const body = (await c.req.json()) as { approve: boolean; note?: string; exempt_from_quota?: boolean };
    sw.status = body.approve ? "approved" : "rejected";
    sw.reviewer_note = body.note ?? null;
    sw.exempt_from_quota = Boolean(body.exempt_from_quota);
    if (body.approve) {
      const ses = store.sessions.find((s) => s.id === sw.session_id);
      if (ses) {
        const before = `GV=${ses.teacher_employee_id ?? "none"}|TG=${(ses.assistant_employee_ids ?? []).join(",")}`;
        // Properly swap requester A -> proposed B whether A is teacher OR assistant!
        if (ses.teacher_employee_id === sw.requester_employee_id) {
          ses.teacher_employee_id = sw.proposed_employee_id;
        } else if ((ses.assistant_employee_ids ?? []).includes(sw.requester_employee_id)) {
          ses.assistant_employee_ids = ses.assistant_employee_ids.map((id) =>
            id === sw.requester_employee_id ? sw.proposed_employee_id : id,
          );
          ses.assistant_employee_id = ses.assistant_employee_ids[0] ?? null;
        } else {
          ses.teacher_employee_id = sw.proposed_employee_id;
        }
        // Guarantee session is published and visible immediately in B's schedule
        ses.status = "published";
        ses.acknowledged_by_employee_ids = [
          ...new Set(
            ses.acknowledged_by_employee_ids.filter((id) => id !== sw.requester_employee_id).concat(sw.proposed_employee_id),
          ),
        ];
        ses.revision += 1;
        ses.version += 1;

        const reqEmp = store.employees.find((e) => e.id === sw.requester_employee_id);
        const propEmp = store.employees.find((e) => e.id === sw.proposed_employee_id);
        if (propEmp) {
          pushNotification(
            propEmp.user_id,
            "swap_approved",
            "Đã duyệt lịch dạy thay",
            `Quản lý đã duyệt buổi "${ses.planned_lesson_title}" (${ses.starts_at.slice(0, 10)}). Lịch đã được thêm vào mục Lịch dạy của bạn.`,
            "/schedule",
          );
        }
        if (reqEmp) {
          pushNotification(
            reqEmp.user_id,
            "swap_approved",
            "Yêu cầu đổi ca đã được duyệt",
            `${propEmp?.full_name ?? "Nhân sự thay thế"} sẽ đảm nhận buổi "${ses.planned_lesson_title}".`,
            "/schedule",
          );
        }

        store.staff_adjustment_logs.unshift({
          id: uid("adj"),
          employee_id: sw.requester_employee_id,
          session_id: ses.id,
          reason: sw.reason,
          exempt_from_quota: sw.exempt_from_quota,
          at: nowIso(),
        });
        logAudit({
          actor,
          action: "schedule.swap_approved",
          entityType: "session",
          entityId: ses.id,
          reason: sw.reason,
          before,
          after: `GV=${ses.teacher_employee_id ?? "none"}|TG=${(ses.assistant_employee_ids ?? []).join(",")}`,
          platform: c.get("clientPlatform"),
        });
      }
    }
    return c.json(sw);
  });

  // --- Leave Requests (supports manager submitting on behalf of employee) ---
  api.post("/leave-requests", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const body = (await c.req.json()) as {
      employee_id?: string;
      leave_type: string;
      starts_at: string;
      ends_at: string;
      reason: string;
    };
    let targetEmpId = actor.id;
    if (body.employee_id && body.employee_id !== actor.id) {
      if (!canAny(actor, "leave.review")) {
        return c.json({ code: "FORBIDDEN", message: "Chỉ quản lý mới được nộp đơn nghỉ hộ nhân sự khác.", request_id: c.get("requestId") }, 403);
      }
      targetEmpId = body.employee_id;
    }
    const targetEmp = store.employees.find((e) => e.id === targetEmpId);
    const impacted = store.sessions
      .filter((s) => s.teacher_employee_id === targetEmpId || s.assistant_employee_id === targetEmpId)
      .filter((s) => s.starts_at.slice(0, 10) >= body.starts_at.slice(0, 10) && s.starts_at.slice(0, 10) <= body.ends_at.slice(0, 10))
      .map((s) => s.id);
    const lv = {
      id: uid("lv"),
      employee_id: targetEmpId,
      submitted_by_employee_id: actor.id,
      branch_id: targetEmp?.branch_ids[0] ?? "br-q1",
      leave_type: body.leave_type || "Nghỉ phép",
      starts_at: body.starts_at,
      ends_at: body.ends_at,
      reason: body.reason || "Xin nghỉ phép",
      status: "submitted" as const,
      impacted_session_ids: impacted,
      reviewer_note: null,
      created_at: nowIso(),
    };
    store.leave_requests.unshift(lv);
    if (targetEmpId !== actor.id) {
      logAudit({
        actor,
        action: "leave.submitted_on_behalf",
        entityType: "leave_request",
        entityId: lv.id,
        reason: `Quản lý nộp hộ cho ${targetEmp?.full_name ?? targetEmpId}: ${lv.reason}`,
        before: "none",
        after: "submitted",
        platform: c.get("clientPlatform"),
      });
    }
    return c.json(lv, 201);
  });

  api.post("/leave-requests/:id/review", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const lv = store.leave_requests.find((r) => r.id === c.req.param("id"));
    if (!lv) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy đơn nghỉ.", request_id: c.get("requestId") }, 404);
    if (!canAny(actor, "leave.review", lv.branch_id)) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền duyệt nghỉ phép tại cơ sở này.", request_id: c.get("requestId") }, 403);
    }
    if (lv.employee_id === actor.id) {
      return c.json({ code: "SOD_VIOLATION", message: "SoD: Bạn không được tự duyệt đơn nghỉ phép của chính mình.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as { approve: boolean; note?: string };
    lv.status = body.approve ? "approved" : "rejected";
    lv.reviewer_note = body.note ?? null;
    logAudit({
      actor,
      action: body.approve ? "leave.approved" : "leave.rejected",
      entityType: "leave_request",
      entityId: lv.id,
      reason: body.note ?? "Duyệt đơn nghỉ phép",
      before: "submitted",
      after: `${lv.status} (${lv.impacted_session_ids.length} buổi ảnh hưởng)`,
      platform: c.get("clientPlatform"),
    });
    return c.json(lv);
  });

  // --- Staff GPS Attendance (Mobile Native & Web Option 3A) ---
  api.post("/attendance/check-in", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const body = (await c.req.json()) as {
      session_id: string;
      latitude?: number | null;
      longitude?: number | null;
      accuracy_m?: number | null;
      note?: string;
    };
    const ses = store.sessions.find((s) => s.id === body.session_id);
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const loc = store.locations.find((l) => l.id === ses.location_id);
    if (!loc) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy địa điểm.", request_id: c.get("requestId") }, 404);

    const geo = evaluateGeofence({
      targetLat: loc.latitude,
      targetLng: loc.longitude,
      radiusMeters: loc.geofence_radius_m,
      maxAcceptedAccuracyMeters: loc.max_accepted_accuracy_m,
      submittedLat: typeof body.latitude === "number" ? body.latitude : null,
      submittedLng: typeof body.longitude === "number" ? body.longitude : null,
      accuracyMeters: typeof body.accuracy_m === "number" ? body.accuracy_m : null,
    });

    const rec = {
      id: uid("att"),
      employee_id: actor.id,
      branch_id: ses.branch_id,
      session_id: ses.id,
      training_id: null,
      location_id: loc.id,
      client_platform: c.get("clientPlatform"),
      check_in_at: nowIso(),
      check_out_at: null,
      latitude_snapshot: typeof body.latitude === "number" ? body.latitude : null,
      longitude_snapshot: typeof body.longitude === "number" ? body.longitude : null,
      location_lat_snapshot: loc.latitude,
      location_lng_snapshot: loc.longitude,
      computed_distance_m: geo.distanceMeters,
      geofence_radius_snapshot_m: loc.geofence_radius_m,
      max_accuracy_snapshot_m: loc.max_accepted_accuracy_m,
      accuracy_m: geo.roundedAccuracyMeters,
      geofence_result: geo.result,
      evaluated_reason_vi: geo.reasonVi,
      review_status: geo.reviewStatus,
      missing_checkout_flag: false,
      note: body.note ?? "",
      reviewed_by: null,
      reviewer_note: null,
    };
    store.attendance_records.unshift(rec);
    return c.json(rec, 201);
  });

  api.post("/attendance/:id/check-out", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const rec = store.attendance_records.find((r) => r.id === c.req.param("id"));
    if (!rec) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy bản ghi chấm công.", request_id: c.get("requestId") }, 404);
    if (rec.employee_id !== actor.id) return c.json({ code: "FORBIDDEN", message: "Chỉ chấm công ra cho chính mình.", request_id: c.get("requestId") }, 403);
    rec.check_out_at = nowIso();
    rec.missing_checkout_flag = false;
    return c.json(rec);
  });

  api.post("/attendance/:id/exception-review", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const rec = store.attendance_records.find((r) => r.id === c.req.param("id"));
    if (!rec) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy bản ghi.", request_id: c.get("requestId") }, 404);
    if (!canAny(actor, "attendance.review", rec.branch_id)) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền duyệt ngoại lệ chấm công tại cơ sở này.", request_id: c.get("requestId") }, 403);
    }
    if (rec.employee_id === actor.id) {
      return c.json({ code: "SOD_VIOLATION", message: "SoD: Không được tự duyệt ngoại lệ chấm công của chính mình.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as { approve: boolean; note: string };
    rec.review_status = body.approve ? "approved" : "rejected";
    rec.reviewed_by = actor.full_name;
    rec.reviewer_note = body.note || "Đã rà soát";
    logAudit({
      actor,
      action: body.approve ? "attendance.exception_approved" : "attendance.exception_rejected",
      entityType: "attendance_record",
      entityId: rec.id,
      reason: rec.reviewer_note,
      before: "pending_review",
      after: rec.review_status,
      platform: c.get("clientPlatform"),
    });
    return c.json(rec);
  });

  // --- Student Attendance (3 Modes) ---
  api.put("/sessions/:id/student-attendance", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as {
      mode: "headcount_only" | "roster_checklist" | "roster_with_photo";
      headcount?: { expected_count: number; present_count: number; absent_count: number; note: string };
      entries?: Array<{ student_id: string; status: "present" | "absent_unexcused" | "absent_excused" | "late" | "left_early"; photo_name?: string | null; note?: string }>;
    };
    if (body.mode === "headcount_only" && body.headcount) {
      ses.headcount_report = { ...body.headcount, recorded_by: actor.id };
    } else if (body.entries) {
      ses.student_attendance = body.entries.map((e) => ({
        student_id: e.student_id,
        status: e.status,
        photo_name: e.photo_name ?? null,
        note: e.note ?? "",
      }));
    }
    return c.json(ses);
  });

  // --- Shared Teaching Report (no topics_covered!) & Learning Logs & Waive ---
  api.put("/sessions/:id/teaching-report", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as {
      completion_status: "completed" | "partial" | "interrupted";
      notes: string;
      issues: string;
      media_names?: string[];
    };
    ses.teaching_report = {
      completion_status: body.completion_status,
      notes: body.notes ?? "",
      issues: body.issues ?? "",
      media_names: body.media_names ?? [],
      submitted_by_employee_id: actor.id,
      submitted_at: nowIso(),
    };
    if (ses.compliance.status !== "waived") {
      ses.compliance.status = "completed_on_time";
      ses.compliance.deduction_percent = 0;
    }
    return c.json(ses);
  });

  // --- Room Handover (HD 720p private internal only — parents cannot view) ---
  api.put("/sessions/:id/room-handover", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as {
      checklist_note: string;
      media_name?: string;
      media_kind?: "image" | "video";
    };
    const existingMedia = ses.room_handover?.media ?? [];
    if (body.media_name?.trim()) {
      existingMedia.push({
        name: body.media_name.trim(),
        kind: body.media_kind === "video" ? "video" : "image",
        resolution: "720p HD",
        visibility: "private_internal_only",
        parent_visible: false,
        uploaded_at: nowIso(),
      });
    }
    ses.room_handover = {
      status: "completed",
      checklist_note: body.checklist_note?.trim() || "Đã dọn dẹp và bàn giao phòng học.",
      media: existingMedia,
      completed_by_employee_id: actor.id,
      completed_at: nowIso(),
    };
    logAudit({
      actor,
      action: "session.room_handover_completed",
      entityType: "session",
      entityId: ses.id,
      reason: "Hoàn tất bàn giao phòng nội bộ (nén HD 720p, riêng tư)",
      before: "pending",
      after: `completed_by=${actor.employee_code} (${existingMedia.length} tệp)`,
      platform: c.get("clientPlatform"),
    });
    return c.json(ses);
  });

  api.put("/sessions/:id/learning-logs", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { student_id: string; note: string };
    const existing = ses.learning_logs.find((l) => l.student_id === body.student_id);
    if (existing) {
      existing.note = body.note;
      existing.submitted_by_employee_id = actor.id;
      existing.submitted_at = nowIso();
    } else {
      ses.learning_logs.push({
        student_id: body.student_id,
        note: body.note,
        submitted_by_employee_id: actor.id,
        submitted_at: nowIso(),
      });
    }
    return c.json(ses);
  });

  api.post("/sessions/:id/compliance/waive", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const ses = store.sessions.find((s) => s.id === c.req.param("id"));
    if (!ses) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy buổi dạy.", request_id: c.get("requestId") }, 404);
    if (!canAny(actor, "teaching_report.waive_penalty", ses.branch_id)) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền miễn trừ khấu trừ báo cáo tại cơ sở này.", request_id: c.get("requestId") }, 403);
    }
    const body = (await c.req.json()) as { reason: string };
    if (!body.reason?.trim()) return c.json({ code: "REASON_REQUIRED", message: "Bắt buộc nhập lý do miễn trừ.", request_id: c.get("requestId") }, 400);
    const prev = ses.compliance.deduction_percent;
    ses.compliance.status = "waived";
    ses.compliance.deduction_percent = 0;
    ses.compliance.waived_by = actor.full_name;
    ses.compliance.waived_reason = body.reason.trim();
    const ts = store.timesheet_entries.find((t) => t.session_id === ses.id);
    if (ts) ts.compliance_deduction_pct = 0;
    logAudit({
      actor,
      action: "compliance.waived",
      entityType: "session",
      entityId: ses.id,
      reason: body.reason.trim(),
      before: `deduction=${prev}%`,
      after: "waived (0%)",
      platform: c.get("clientPlatform"),
    });
    return c.json(ses);
  });

  // --- Timesheet Dispute ---
  api.post("/timesheet-disputes", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const body = (await c.req.json()) as { timesheet_entry_id: string; reason: string };
    const ts = store.timesheet_entries.find((t) => t.id === body.timesheet_entry_id);
    if (!ts) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy dòng công.", request_id: c.get("requestId") }, 404);
    ts.dispute = { reason: body.reason || "Đề nghị kiểm tra lại buổi dạy", status: "submitted", reviewer_note: null };
    return c.json(ts);
  });

  // --- Hybrid Payroll Run (5 Earning Components + Compliance Deduction + Confirm Gate + Lock + Release + Next-Period Adjustment) ---
  api.post("/payroll-runs/:id/calculate", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "payroll.prepare", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền tính bảng lương.", request_id: c.get("requestId") }, 403);
    }
    const run = store.payroll_runs.find((p) => p.id === c.req.param("id"));
    if (!run) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy kỳ lương.", request_id: c.get("requestId") }, 404);
    if (run.locked_at) return c.json({ code: "PAYROLL_LOCKED", message: "Bảng lương đã khóa bất biến. Chỉ được tạo điều chỉnh bù kỳ sau.", request_id: c.get("requestId") }, 409);

    const serverToday = nowIso().slice(0, 10);
    const manualLines = run.lines.filter((l) => l.is_manual);
    const newLines = [...manualLines];

    for (const profile of store.pay_profiles) {
      const emp = store.employees.find((e) => e.id === profile.employee_id);
      if (!emp) continue;
      // Only include ACTUAL past/today sessions (never future sessions!)
      const empTs = store.timesheet_entries.filter(
        (t) => t.employee_id === profile.employee_id && t.status === "approved" && t.work_date <= serverToday,
      );
      const homeBranch = emp.branch_ids[0] ?? "br-q1";

      // 1. Lương cố định
      const monthlyRule = profile.rules.find((r) => r.method === "monthly");
      if (monthlyRule) {
        newLines.push({
          branch_id: homeBranch,
          employee_id: emp.id,
          component_code: "BASE_MONTHLY",
          description: "Lương cố định (T2–T6)",
          amount_vnd: monthlyRule.rate_vnd,
          source_ref: `pay_profile:${emp.id}`,
          is_manual: false,
        });
      }

      // 2. Giờ dạy / buổi có nhân hệ số tiết (`lesson_coefficient`)
      const getCoeff = (sessionId: string) => {
        const ses = store.sessions.find((s) => s.id === sessionId);
        const cls = ses ? store.classes.find((cl) => cl.id === ses.class_id) : undefined;
        return cls?.lesson_coefficient ?? 1.0;
      };
      const totalMinutes = empTs.reduce((acc, t) => acc + t.duration_minutes, 0);
      const quotaMinutes = profile.monthly_hour_quota * 60;
      const hourlyRule = profile.rules.find((r) => r.method === "hourly");
      if (hourlyRule && totalMinutes > 0) {
        for (const t of empTs) {
          const coeff = getCoeff(t.session_id);
          const adjustedRate = BigInt(Math.round(hourlyRule.rate_vnd * coeff));
          newLines.push({
            branch_id: t.branch_id,
            employee_id: emp.id,
            component_code: "TEACHING_HOURS",
            description: `Giờ dạy ${t.work_date} (${t.duration_minutes}p × hệ số ${coeff})`,
            amount_vnd: Number(computeHourlyPayVnd(t.duration_minutes, adjustedRate)),
            source_ref: `timesheet:${t.id}`,
            is_manual: false,
          });
        }
        // 3. Quá tiết / vượt định mức
        if (quotaMinutes > 0 && totalMinutes > quotaMinutes) {
          const extraMinutes = totalMinutes - quotaMinutes;
          newLines.push({
            branch_id: empTs[empTs.length - 1]?.branch_id ?? homeBranch,
            employee_id: emp.id,
            component_code: "OVER_QUOTA_HOURLY",
            description: `Quá tiết / vượt định mức (${extraMinutes} phút)`,
            amount_vnd: Number(computeHourlyPayVnd(extraMinutes, BigInt(hourlyRule.rate_vnd))),
            source_ref: `quota:${profile.monthly_hour_quota}h`,
            is_manual: false,
          });
        }
      }

      const bonusRule = profile.rules.find((r) => r.method === "bonus");
      if (bonusRule) {
        newLines.push({
          branch_id: homeBranch,
          employee_id: emp.id,
          component_code: "PROJECT_ALLOWANCE",
          description: bonusRule.label,
          amount_vnd: bonusRule.rate_vnd,
          source_ref: `pay_profile:${emp.id}`,
          is_manual: false,
        });
      }

      const perSession = profile.rules.find((r) => r.method === "per_session");
      const weekendAllowance = profile.rules.find((r) => r.method === "allowance" && r.day_type_scope === "weekend");
      for (const t of empTs) {
        if (perSession) {
          const coeff = getCoeff(t.session_id);
          const sessionPay = Math.round(perSession.rate_vnd * coeff);
          newLines.push({
            branch_id: t.branch_id,
            employee_id: emp.id,
            component_code: "TEACHING_HOURS",
            description: `Giờ dạy / buổi ${t.work_date} (hệ số ${coeff})`,
            amount_vnd: sessionPay,
            source_ref: `timesheet:${t.id}`,
            is_manual: false,
          });
        }
        // 5. Sự kiện / điều động cuối tuần
        if (weekendAllowance && t.day_type === "weekend") {
          newLines.push({
            branch_id: t.branch_id,
            employee_id: emp.id,
            component_code: "EVENT_ALLOWANCE",
            description: `Sự kiện / điều động cuối tuần (${t.work_date})`,
            amount_vnd: weekendAllowance.rate_vnd,
            source_ref: `timesheet:${t.id}`,
            is_manual: false,
          });
          // Khoản trừ trễ báo cáo 12h / 24h
          if (t.compliance_deduction_pct > 0) {
            const ded = Number(applyPercentageDeductionVnd(BigInt(weekendAllowance.rate_vnd), t.compliance_deduction_pct));
            newLines.push({
              branch_id: t.branch_id,
              employee_id: emp.id,
              component_code: "REPORT_COMPLIANCE_DED",
              description: `Khấu trừ nộp báo cáo trễ ${t.compliance_deduction_pct}% (${t.work_date})`,
              amount_vnd: -ded,
              source_ref: `session:${t.session_id}`,
              is_manual: false,
            });
          }
        }
      }

      // 4. Dự án (hiển thị rõ khoản mục 0 nếu chưa phát sinh thưởng dự án tháng này)
      if (emp.id === "emp-gv1") {
        newLines.push({
          branch_id: homeBranch,
          employee_id: emp.id,
          component_code: "PROJECT_ALLOWANCE",
          description: "Phụ cấp dự án STEM Robotics",
          amount_vnd: 0,
          source_ref: "project_allowance",
          is_manual: false,
        });
      }
    }

    run.lines = newLines;
    run.status = "calculated";
    run.confirmation_requested_at = null;
    run.confirmed_employee_ids = [];
    run.version += 1;
    logAudit({
      actor,
      action: "payroll.calculated",
      entityType: "payroll_run",
      entityId: run.id,
      reason: "Tính bảng lương 5 khoản + khấu trừ trễ 12h/24h",
      before: "draft",
      after: `${newLines.length} dòng tính lương`,
      platform: c.get("clientPlatform"),
    });
    return c.json(run);
  });

  api.post("/payroll-runs/:id/request-confirmation", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "payroll.prepare", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền gửi xác nhận lương.", request_id: c.get("requestId") }, 403);
    }
    const run = store.payroll_runs.find((p) => p.id === c.req.param("id"));
    if (!run) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy kỳ lương.", request_id: c.get("requestId") }, 404);
    if (run.lines.length === 0) {
      return c.json({ code: "EMPTY_PAYROLL_RUN", message: "Chưa có dòng lương nào. Vui lòng tính bảng lương trước.", request_id: c.get("requestId") }, 400);
    }
    if (run.locked_at) return c.json({ code: "PAYROLL_LOCKED", message: "Bảng lương đã khóa.", request_id: c.get("requestId") }, 409);
    run.status = "pending_employee_confirmation";
    run.confirmation_requested_at = nowIso();
    for (const empId of new Set(run.lines.map((l) => l.employee_id))) {
      const emp = store.employees.find((e) => e.id === empId);
      if (emp) pushNotification(emp.user_id, "payroll_confirm", "Chờ xác nhận bảng lương nháp", `Vui lòng kiểm tra và xác nhận bảng lương ${run.period_label}.`, "/payroll");
    }
    logAudit({
      actor,
      action: "payroll.confirmation_requested",
      entityType: "payroll_run",
      entityId: run.id,
      reason: "Gửi bảng lương chờ nhân sự xác nhận trước khi khóa",
      before: "calculated",
      after: "pending_employee_confirmation",
      platform: c.get("clientPlatform"),
    });
    return c.json(run);
  });

  api.post("/payroll-runs/:id/confirm-employee", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const run = store.payroll_runs.find((p) => p.id === c.req.param("id"));
    if (!run) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy kỳ lương.", request_id: c.get("requestId") }, 404);
    if (!run.confirmed_employee_ids.includes(actor.id)) run.confirmed_employee_ids.push(actor.id);
    logAudit({
      actor,
      action: "payroll.employee_confirmed",
      entityType: "payroll_run",
      entityId: run.id,
      reason: `${actor.full_name} xác nhận đúng số liệu lương nháp`,
      before: "awaiting",
      after: "confirmed",
      platform: c.get("clientPlatform"),
    });
    return c.json(run);
  });

  api.post("/payroll-runs/:id/manual-lines", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "payroll.prepare", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền nhập điều chỉnh kế toán.", request_id: c.get("requestId") }, 403);
    }
    const run = store.payroll_runs.find((p) => p.id === c.req.param("id"));
    if (!run) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy kỳ lương.", request_id: c.get("requestId") }, 404);
    if (run.locked_at) return c.json({ code: "PAYROLL_LOCKED", message: "Bảng lương đã khóa bất biến. Cần tạo điều chỉnh bù kỳ sau.", request_id: c.get("requestId") }, 409);
    const body = (await c.req.json()) as {
      employee_id: string;
      component_code: string;
      description: string;
      amount_vnd: number;
    };
    const emp = store.employees.find((e) => e.id === body.employee_id);
    run.lines.push({
      branch_id: emp?.branch_ids[0] ?? "br-q1",
      employee_id: body.employee_id,
      component_code: body.component_code || "TAX_INS_MANUAL",
      description: body.description || "Điều chỉnh kế toán",
      amount_vnd: Math.round(Number(body.amount_vnd)),
      source_ref: `manual:${actor.employee_code}`,
      is_manual: true,
    });
    run.version += 1;
    return c.json(run);
  });

  api.post("/payroll-runs/:id/lock", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "payroll.lock", "org")) {
      return c.json({
        code: "FORBIDDEN_OR_MFA_REQUIRED",
        message: "Cần quyền khóa bảng lương và xác thực 2 lớp.",
        request_id: c.get("requestId"),
      }, 403);
    }
    const run = store.payroll_runs.find((p) => p.id === c.req.param("id"));
    if (!run) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy kỳ lương.", request_id: c.get("requestId") }, 404);
    if (run.lines.length === 0) {
      return c.json({ code: "EMPTY_PAYROLL_RUN", message: "Không thể khóa bảng lương chưa có dòng tính lương.", request_id: c.get("requestId") }, 400);
    }
    run.status = "locked";
    run.locked_at = nowIso();
    run.version += 1;
    logAudit({
      actor,
      action: "payroll.locked",
      entityType: "payroll_run",
      entityId: run.id,
      reason: "Khóa bảng lương bất biến",
      before: "pending_employee_confirmation",
      after: "locked (immutable)",
      platform: c.get("clientPlatform"),
    });
    return c.json(run);
  });

  api.post("/payroll-runs/:id/next-period-adjustments", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "payroll.prepare", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền tạo điều chỉnh bù kỳ sau.", request_id: c.get("requestId") }, 403);
    }
    const run = store.payroll_runs.find((p) => p.id === c.req.param("id"));
    if (!run || !run.locked_at) {
      return c.json({ code: "INVALID_STATE", message: "Chỉ tạo bút toán điều chỉnh bù sau khi kỳ lương đã khóa.", request_id: c.get("requestId") }, 409);
    }
    const body = (await c.req.json()) as { employee_id: string; amount_vnd: number; reason: string };
    if (!body.reason?.trim()) return c.json({ code: "REASON_REQUIRED", message: "Bắt buộc nhập lý do điều chỉnh bù.", request_id: c.get("requestId") }, 400);
    const adj = {
      id: uid("padj"),
      original_payroll_run_id: run.id,
      employee_id: body.employee_id,
      amount_vnd: Math.round(Number(body.amount_vnd)),
      reason: body.reason.trim(),
      created_by_name: actor.full_name,
      created_at: nowIso(),
    };
    run.next_period_adjustments.unshift(adj);
    logAudit({
      actor,
      action: "payroll.next_period_adjustment_created",
      entityType: "payroll_adjustment",
      entityId: adj.id,
      reason: adj.reason,
      before: `locked:${run.id}`,
      after: `bù kỳ sau ${adj.amount_vnd} ₫`,
      platform: c.get("clientPlatform"),
    });
    return c.json(run, 201);
  });

  api.post("/payroll-runs/:id/release-payslips", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "payroll.release_payslip", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền phát hành phiếu lương.", request_id: c.get("requestId") }, 403);
    }
    const run = store.payroll_runs.find((p) => p.id === c.req.param("id"));
    if (!run || !run.locked_at || run.lines.length === 0) {
      return c.json({ code: "INVALID_STATE", message: "Phải có dữ liệu và khóa bảng lương trước khi phát hành.", request_id: c.get("requestId") }, 409);
    }
    run.released_at = nowIso();
    for (const empId of new Set(run.lines.map((l) => l.employee_id))) {
      const emp = store.employees.find((e) => e.id === empId);
      if (emp) pushNotification(emp.user_id, "payslip_released", "Đã phát hành phiếu lương", `Phiếu lương ${run.period_label} đã sẵn sàng để xem.`, "/more");
    }
    logAudit({
      actor,
      action: "payroll.payslips_released",
      entityType: "payroll_run",
      entityId: run.id,
      reason: "Phát hành phiếu lương tách riêng sau bước khóa",
      before: "locked",
      after: "released_to_employees",
      platform: c.get("clientPlatform"),
    });
    return c.json(run);
  });

  api.get("/payroll-runs/:id/export-csv", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !checkPerm(actor, "payroll.export", "org")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền xuất bảng lương.", request_id: c.get("requestId") }, 403);
    }
    const run = store.payroll_runs.find((p) => p.id === c.req.param("id"));
    if (!run) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy kỳ lương.", request_id: c.get("requestId") }, 404);
    const rows = [
      ["employee_code", "full_name", "branch_id", "component_code", "description", "amount_vnd", "source_ref"],
      ...run.lines.map((l) => {
        const emp = store.employees.find((e) => e.id === l.employee_id);
        return [emp?.employee_code ?? "", emp?.full_name ?? "", l.branch_id, l.component_code, l.description, l.amount_vnd, l.source_ref];
      }),
    ];
    const csv = rows.map((r) => r.map(sanitizeCsvCell).join(",")).join("\n");
    store.data_export_logs.unshift({
      id: uid("exp"),
      actor_name: actor.full_name,
      export_type: `payroll_csv:${run.id}`,
      row_count: run.lines.length,
      client_platform: c.get("clientPlatform"),
      created_at: nowIso(),
    });
    return new Response("\uFEFF" + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="payroll-${run.id}.csv"`,
      },
    });
  });

  // --- Leads / CRM Activity ---
  api.post("/leads/:id/activities", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor || !canAny(actor, "lead.manage")) {
      return c.json({ code: "FORBIDDEN", message: "Không có quyền chăm sóc Leads.", request_id: c.get("requestId") }, 403);
    }
    const lead = store.leads.find((l) => l.id === c.req.param("id"));
    if (!lead) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy lead.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { note: string; status?: "new" | "contacted" | "trial_booked" | "enrolled" };
    lead.activities.unshift({ note: body.note || "Đã liên hệ phụ huynh", by: actor.full_name, at: nowIso() });
    if (body.status) lead.status = body.status;
    return c.json(lead);
  });

  // --- Assets (P1) ---
  api.post("/assets/:id/issues", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const asset = store.assets.find((a) => a.id === c.req.param("id"));
    if (!asset) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy thiết bị.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { issue: string };
    asset.issues.unshift(`${body.issue} (${actor.full_name})`);
    asset.status = "in_maintenance";
    return c.json(asset);
  });

  // --- Notifications Read ---
  api.post("/notifications/:id/read", (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const n = store.notifications.find((x) => x.id === c.req.param("id") && x.user_id === actor.user_id);
    if (n) n.read_at = nowIso();
    return c.json({ ok: true });
  });

  // --- Online Training Confirm (Decision 4c) ---
  api.post("/trainings/:id/confirm", async (c) => {
    const actor = getActor(c.req.raw);
    if (!actor) return c.json({ code: "UNAUTHORIZED", message: "Chưa đăng nhập.", request_id: c.get("requestId") }, 401);
    const tr = store.trainings.find((t) => t.id === c.req.param("id"));
    if (!tr) return c.json({ code: "NOT_FOUND", message: "Không tìm thấy khóa đào tạo.", request_id: c.get("requestId") }, 404);
    const body = (await c.req.json()) as { employee_id: string };
    if (!tr.confirmed_ids.includes(body.employee_id)) tr.confirmed_ids.push(body.employee_id);
    return c.json(tr);
  });

  return api;
}

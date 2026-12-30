import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createApiApp } from "../../dist/app.js";
import { assertSafeRealtimePayload } from "../../dist/adapters/realtime.js";

describe("@stem/api baseline routes & guardrails", () => {
  it("returns 200 on /v1/health/live with X-Request-Id", async () => {
    const app = createApiApp();
    const res = await app.request("/v1/health/live");
    assert.equal(res.status, 200);
    assert.ok(res.headers.get("x-request-id"));
    const body = (await res.json()) as { status: string };
    assert.equal(body.status, "ok");
  });

  it("returns 426 Upgrade Required for outdated mobile builds", async () => {
    const app = createApiApp({
      mobilePolicies: {
        ios: {
          platform: "ios",
          min_supported_version: "1.0.0",
          latest_version: "1.1.0",
          update_mode: "force",
          store_url: "https://apps.apple.com/example",
          message: "Update required",
        },
        android: {
          platform: "android",
          min_supported_version: "1.0.0",
          latest_version: "1.1.0",
          update_mode: "force",
          store_url: "https://play.google.com/example",
          message: "Update required",
        },
      },
    });
    const res = await app.request("/v1/me", {
      headers: {
        "x-client-platform": "ios",
        "x-app-version": "0.9.0",
      },
    });
    assert.equal(res.status, 426);
    const body = (await res.json()) as { code: string };
    assert.equal(body.code, "APP_UPGRADE_REQUIRED");
  });

  it("rejects unauthenticated access to /v1/me with standard error envelope", async () => {
    const app = createApiApp();
    const res = await app.request("/v1/me");
    assert.equal(res.status, 401);
    const body = (await res.json()) as { code: string; request_id: string };
    assert.equal(body.code, "UNAUTHORIZED");
    assert.ok(body.request_id);
  });

  it("blocks forbidden PII/salary fields in Realtime broadcast payloads", () => {
    assert.doesNotThrow(() =>
      assertSafeRealtimePayload({
        entity: "session",
        id: "123",
        version: 2,
        action: "updated",
      }),
    );
    assert.throws(() =>
      assertSafeRealtimePayload({
        entity: "payroll",
        id: "123",
        version: 1,
        action: "updated",
        salary_vnd: 5000000,
      } as never),
    );
  });

  it("serves live Public, Admin, and Mobile preview HTML surfaces", async () => {
    const app = createApiApp();
    for (const path of ["/public", "/admin", "/mobile"]) {
      const res = await app.request(path);
      assert.equal(res.status, 200, `Expected 200 for ${path}`);
      const html = await res.text();
      assert.ok(html.includes("STEM Robotics"), `Expected STEM Robotics in ${path}`);
    }
  });

  it("enforces dynamic RBAC anti-lockout, availability edit-own, and payroll lock immutability", async () => {
    const app = createApiApp();

    // Manager CANNOT edit another employee's availability
    const avRes = await app.request("/v1/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-cm" },
      body: JSON.stringify({
        employee_id: "emp-gv1",
        branch_id: "br-q1",
        starts_at: "2026-12-30T17:30:00+07:00",
        ends_at: "2026-12-30T20:00:00+07:00",
        note: "Manager tries to edit",
      }),
    });
    assert.equal(avRes.status, 403);

    // Anti-lockout prevents removing permission.manage from Super Admin
    const lockOutRes = await app.request("/v1/roles/role-super-admin/permissions", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ permission_key: "permission.manage", enabled: false }),
    });
    assert.equal(lockOutRes.status, 409);

    // HR can calculate payroll, CANNOT lock payroll by default (SoD)
    const calcRes = await app.request("/v1/payroll-runs/pr-2026-12/calculate", {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-hr" },
    });
    assert.equal(calcRes.status, 200);

    const hrLockRes = await app.request("/v1/payroll-runs/pr-2026-12/lock", {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-hr" },
    });
    assert.equal(hrLockRes.status, 403);

    // Admin with MFA CAN lock, then post-lock recalc is blocked (409)
    const adminLockRes = await app.request("/v1/payroll-runs/pr-2026-12/lock", {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-admin" },
    });
    assert.equal(adminLockRes.status, 200);

    const recalcLocked = await app.request("/v1/payroll-runs/pr-2026-12/calculate", {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-hr" },
    });
    assert.equal(recalcLocked.status, 409);

    // Post-lock adjustment for next period IS allowed
    const adjRes = await app.request("/v1/payroll-runs/pr-2026-12/next-period-adjustments", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-hr" },
      body: JSON.stringify({ employee_id: "emp-gv1", amount_vnd: 200000, reason: "Truy lĩnh phụ cấp" }),
    });
    assert.equal(adjRes.status, 201);
  });

  it("masks PII by default, audits reveals, blocks empty payroll lock, and enforces self-approval ban", async () => {
    const app = createApiApp();

    // PII masked by default even for Super Admin
    const bootRes = await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-admin" },
    });
    const boot = (await bootRes.json()) as {
      employees: Array<{ id: string; private_profile: unknown; private_profile_masked: unknown }>;
      audit_logs: Array<{ action: string }>;
    };
    const emp = boot.employees.find((e) => e.id === "emp-gv1");
    assert.equal(emp?.private_profile, null);
    assert.ok(emp?.private_profile_masked);

    // Explicit audited reveal works for authorized admin
    const revRes = await app.request("/v1/employees/emp-gv1/private-profile/reveal", {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-admin" },
    });
    assert.equal(revRes.status, 200);
    const bootAfter = (await (await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-admin" },
    })).json()) as { audit_logs: Array<{ action: string }> };
    assert.ok(bootAfter.audit_logs.some((a) => a.action === "employee.private_profile_viewed"));

    // Empty payroll cannot be locked
    const emptyLock = await app.request("/v1/payroll-runs/pr-2026-12/lock", {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-admin" },
    });
    assert.equal(emptyLock.status, 400);

    // Manager CANNOT self-approve own attendance exception
    const checkInRes = await app.request("/v1/attendance/check-in", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-cm" },
      body: JSON.stringify({ session_id: "ses-1", note: "No GPS" }),
    });
    const att = (await checkInRes.json()) as { id: string };
    const selfApprove = await app.request(`/v1/attendance/${att.id}/exception-review`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-cm" },
      body: JSON.stringify({ approve: true, note: "Self approve attempt" }),
    });
    assert.equal(selfApprove.status, 403);
  });

  it("supports personal profile updates, bulk availability, approved delete workflow, and lesson coefficients in payroll", async () => {
    const app = createApiApp();

    // Teacher can update own profile (general + private) and audit is logged
    const profileRes = await app.request("/v1/me/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-gv1" },
      body: JSON.stringify({
        phone: "0909123456",
        home_area: "Quận 1, TP.HCM",
        private_profile: { bank_name: "Vietcombank" },
      }),
    });
    assert.equal(profileRes.status, 200);
    const profileBody = (await profileRes.json()) as { ok: boolean; employee: { phone: string; home_area: string } };
    assert.equal(profileBody.ok, true);
    assert.equal(profileBody.employee.phone, "0909123456");

    // Bulk availability registration creates multiple slots at once
    const bulkRes = await app.request("/v1/availability/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-gv1" },
      body: JSON.stringify({
        branch_id: "br-q1",
        note: "Đăng ký nhiều khung giờ",
        slots: [
          { date: "2027-01-04", start_time: "08:00", end_time: "11:00" },
          { date: "2027-01-05", start_time: "14:00", end_time: "17:00" },
        ],
      }),
    });
    assert.equal(bulkRes.status, 201);
    const bulkBody = (await bulkRes.json()) as { count: number };
    assert.equal(bulkBody.count, 2);

    // Deleting an approved availability slot requires manager approval (202) and keeps original intact
    const delRes = await app.request("/v1/availability/av-5", {
      method: "DELETE",
      headers: { "X-Demo-User-Id": "usr-gv1" },
    });
    assert.equal(delRes.status, 202);
    const delBody = (await delRes.json()) as { pending_approval: boolean; item: { id: string; pending_action: string } };
    assert.equal(delBody.pending_approval, true);
    assert.equal(delBody.item.pending_action, "delete");

    // Teacher is blocked from manager class CRUD and batch availability review
    const gvClassRes = await app.request("/v1/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-gv1" },
      body: JSON.stringify({ code: "TEST", name: "Unauthorized Class", branch_id: "br-q1", location_id: "loc-q1", default_teacher_employee_id: "emp-gv1" }),
    });
    assert.equal(gvClassRes.status, 403);

    const gvBatchRes = await app.request("/v1/availability/review-batch", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-gv1" },
      body: JSON.stringify({ review_scope: "single_entry", decision: "approve", entry_id: delBody.item.id }),
    });
    assert.equal(gvBatchRes.status, 403);

    // Manager approves the delete request -> both original av-5 and request are removed
    const approveDel = await app.request("/v1/availability/review-batch", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-cm" },
      body: JSON.stringify({ review_scope: "single_entry", decision: "approve", entry_id: delBody.item.id }),
    });
    assert.equal(approveDel.status, 200);

    const bootAfterDel = (await (await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-admin" },
    })).json()) as {
      availabilities: Array<{ id: string }>;
      pay_profiles: unknown[];
      timesheet_entries: unknown[];
      classes: Array<{ id: string; lesson_coefficient: number }>;
    };
    assert.ok(!bootAfterDel.availabilities.some((a) => a.id === "av-5" || a.id === delBody.item.id));
    assert.equal(bootAfterDel.pay_profiles.length, 10);
    assert.equal(bootAfterDel.timesheet_entries.length, 16);
    assert.ok(bootAfterDel.classes.every((c) => typeof c.lesson_coefficient === "number" && c.lesson_coefficient > 0));

    // Payroll calculation includes lesson_coefficient in generated line descriptions
    const calcRes = await app.request("/v1/payroll-runs/pr-2026-12/calculate", {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-hr" },
    });
    assert.equal(calcRes.status, 200);
    const run = (await calcRes.json()) as { lines: Array<{ description: string; amount_vnd: number }> };
    assert.ok(run.lines.some((l) => l.description.includes("hệ số")));
  });

  it("seeds 3 new staff with >=10 sessions each, fixes swap A->B visibility, syncs new classes, and supports selective publish", async () => {
    const app = createApiApp();
    const bootAdmin = (await (await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-admin" },
    })).json()) as {
      employees: Array<{ id: string }>;
      locations: Array<{ id: string; short_name: string }>;
      sessions: Array<{
        id: string;
        class_id: string;
        status: string;
        room_name: string;
        teacher_employee_id: string | null;
        assistant_employee_ids: string[];
      }>;
    };

    // 10 employees, no "CS " prefix in location short_names
    assert.equal(bootAdmin.employees.length, 10);
    assert.ok(bootAdmin.locations.every((l) => !/^CS\s/i.test(l.short_name)));

    // Each of the 3 new staff has at least 10 teaching sessions
    for (const empId of ["emp-gv3", "emp-gv4", "emp-ta2"]) {
      const count = bootAdmin.sessions.filter(
        (s) => s.teacher_employee_id === empId || (s.assistant_employee_ids ?? []).includes(empId),
      ).length;
      assert.ok(count >= 10, `Expected >=10 sessions for ${empId}, got ${count}`);
    }

    // Teacher swap A (gv1) -> B (gv3) -> Manager approves => B immediately sees ses-1
    const swReqRes = await app.request("/v1/sessions/ses-1/change-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-gv1" },
      body: JSON.stringify({ proposed_employee_id: "emp-gv3", reason: "Bận họp" }),
    });
    assert.equal(swReqRes.status, 201);
    const swReq = (await swReqRes.json()) as { request: { id: string } };

    const acceptRes = await app.request(`/v1/change-requests/${swReq.request.id}/replacement-respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-gv3" },
      body: JSON.stringify({ accept: true }),
    });
    assert.equal(acceptRes.status, 200);

    const mgrApprove = await app.request(`/v1/change-requests/${swReq.request.id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ approve: true, note: "Đồng ý đổi ca" }),
    });
    assert.equal(mgrApprove.status, 200);

    const bootB = (await (await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-gv3" },
    })).json()) as {
      sessions: Array<{ id: string; teacher_employee_id: string | null; status: string }>;
      notifications: Array<{ type: string }>;
    };
    const swappedSes = bootB.sessions.find((s) => s.id === "ses-1");
    assert.ok(swappedSes, "Swapped session must appear in B's schedule");
    assert.equal(swappedSes.teacher_employee_id, "emp-gv3");
    assert.equal(swappedSes.status, "published");
    assert.ok(bootB.notifications.some((n) => n.type === "swap_approved"));

    // Assistant swap ta1 -> ta2 keeps teacher emp-gv3 intact and swaps only assistant slot
    const taSwRes = await app.request("/v1/sessions/ses-1/change-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-ta1" },
      body: JSON.stringify({ proposed_employee_id: "emp-ta2", reason: "Đổi trợ giảng" }),
    });
    const taSw = (await taSwRes.json()) as { request: { id: string } };
    await app.request(`/v1/change-requests/${taSw.request.id}/replacement-respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-ta2" },
      body: JSON.stringify({ accept: true }),
    });
    await app.request(`/v1/change-requests/${taSw.request.id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ approve: true }),
    });
    const bootTa2 = (await (await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-ta2" },
    })).json()) as {
      sessions: Array<{ id: string; teacher_employee_id: string | null; assistant_employee_ids: string[] }>;
    };
    const sesAfterTa = bootTa2.sessions.find((s) => s.id === "ses-1");
    assert.ok(sesAfterTa);
    assert.equal(sesAfterTa.teacher_employee_id, "emp-gv3");
    assert.ok(sesAfterTa.assistant_employee_ids.includes("emp-ta2"));
    assert.ok(!sesAfterTa.assistant_employee_ids.includes("emp-ta1"));

    // Invalid time range rejected on class create
    const badCls = await app.request("/v1/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({
        code: "BAD-01",
        name: "Invalid Time",
        location_id: "loc-q1",
        schedule_days: [2],
        start_time: "19:00",
        end_time: "17:30",
      }),
    });
    assert.equal(badCls.status, 400);

    // Valid class with empty teacher, multi-TA, multi-attendance mode auto-generates draft sessions
    const clsRes = await app.request("/v1/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({
        code: "NEW-01",
        name: "Lớp Robotics Mới",
        class_format: "clb",
        location_id: "loc-abc",
        room_name: "Lab X",
        schedule_days: [2, 4],
        start_time: "18:00",
        end_time: "19:30",
        default_teacher_employee_id: null,
        default_assistant_employee_ids: ["emp-ta1", "emp-ta2"],
        student_attendance_modes: ["headcount_only", "roster_with_photo"],
        lesson_coefficient: 1.4,
      }),
    });
    assert.equal(clsRes.status, 201);
    const createdCls = (await clsRes.json()) as { id: string; generated_sessions_count: number; default_teacher_employee_id: string | null };
    assert.equal(createdCls.default_teacher_employee_id, null);
    assert.ok(createdCls.generated_sessions_count >= 6);

    // Draft sessions are NOT visible to TA before manager publishes
    const bootTaBefore = (await (await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-ta1" },
    })).json()) as { sessions: Array<{ class_id: string }> };
    assert.ok(!bootTaBefore.sessions.some((s) => s.class_id === createdCls.id));

    // Publish only Tuesday (weekday=2)
    const pubRes = await app.request("/v1/sessions/publish-batch", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ scope: "weekday", value: 2 }),
    });
    assert.equal(pubRes.status, 200);
    const pubBody = (await pubRes.json()) as { published_count: number; notified_count: number };
    assert.ok(pubBody.published_count >= 3);
    assert.ok(pubBody.notified_count >= 2);

    // TA now sees published Tuesday sessions + receives notification
    const bootTaAfter = (await (await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-ta1" },
    })).json()) as {
      sessions: Array<{ class_id: string; status: string }>;
      notifications: Array<{ type: string }>;
    };
    assert.ok(bootTaAfter.sessions.some((s) => s.class_id === createdCls.id && s.status === "published"));
    assert.ok(bootTaAfter.notifications.some((n) => n.type === "schedule_published"));

    // Updating class syncs future sessions immediately (teacher + room)
    const patchRes = await app.request(`/v1/classes/${createdCls.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ default_teacher_employee_id: "emp-gv4", room_name: "Lab C" }),
    });
    assert.equal(patchRes.status, 200);
    const bootAdminAfterPatch = (await (await app.request("/v1/session-bootstrap", {
      headers: { "X-Demo-User-Id": "usr-admin" },
    })).json()) as { sessions: Array<{ class_id: string; teacher_employee_id: string | null; room_name: string }> };
    const newClsSessions = bootAdminAfterPatch.sessions.filter((s) => s.class_id === createdCls.id);
    assert.ok(newClsSessions.every((s) => s.teacher_employee_id === "emp-gv4" && s.room_name === "Lab C"));
  });

  it("supports all v3 upgrades: manager-only evaluation, Google Maps parse, pay profile, role CRUD, class formats, 1,3 coeff, cadence, smart picker, swap privacy, and draft availability flow", async () => {
    const app = createApiApp();

    // 1. Self profile CANNOT overwrite skills/teaching_capabilities
    await app.request("/v1/me/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-gv1" },
      body: JSON.stringify({ skills: ["HACKED_SKILL"], teaching_capabilities: ["HACKED_CAP"] }),
    });
    const bootGv1 = (await (await app.request("/v1/session-bootstrap", { headers: { "X-Demo-User-Id": "usr-gv1" } })).json()) as {
      employees: Array<{ id: string; skills: string[] }>;
      swap_requests: Array<{ requester_employee_id: string; proposed_employee_id: string }>;
    };
    assert.ok(!bootGv1.employees.find((e) => e.id === "emp-gv1")?.skills.includes("HACKED_SKILL"));
    // Swap history privacy: non-manager only sees own swaps
    assert.ok(bootGv1.swap_requests.every((sw) => sw.requester_employee_id === "emp-gv1" || sw.proposed_employee_id === "emp-gv1"));

    // Manager CAN evaluate skills
    const evalRes = await app.request("/v1/employees/emp-gv1/evaluation", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ skills: ["SPIKE Prime", "Python", "AI Vision"], teaching_capabilities: ["Giáo viên chính", "Đội tuyển"] }),
    });
    assert.equal(evalRes.status, 200);

    // 2. Google Maps link auto-parse & full address edit on location
    const locRes = await app.request("/v1/locations", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({
        name: "Trường TH Nguyễn Du",
        address: "120 Pasteur, Q.1",
        google_maps_url: "https://www.google.com/maps/@10.77978,106.69901,17z",
        location_type: "partner_school",
        geofence_radius_m: 120,
      }),
    });
    assert.equal(locRes.status, 201);
    const loc = (await locRes.json()) as { id: string; latitude: number; longitude: number; address: string };
    assert.ok(Math.abs(loc.latitude - 10.77978) < 0.001);
    assert.ok(Math.abs(loc.longitude - 106.69901) < 0.001);
    const patchLoc = await app.request(`/v1/locations/${loc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ address: "120 Pasteur, P. Bến Nghé, Q.1, TP.HCM" }),
    });
    assert.equal(patchLoc.status, 200);

    // 3. Employee pay-profile editing
    const payRes = await app.request("/v1/employees/emp-gv3/pay-profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ monthly_salary_vnd: 15000000, hourly_rate_vnd: 210000 }),
    });
    assert.equal(payRes.status, 200);

    // 4. Role create -> edit -> delete
    const rCreate = await app.request("/v1/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ name: "Cộng tác viên", description: "Hỗ trợ sự kiện" }),
    });
    assert.equal(rCreate.status, 201);
    const newRole = (await rCreate.json()) as { id: string };
    assert.equal((await app.request(`/v1/roles/${newRole.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ name: "CTV Sự kiện" }),
    })).status, 200);
    assert.equal((await app.request(`/v1/roles/${newRole.id}`, {
      method: "DELETE",
      headers: { "X-Demo-User-Id": "usr-admin" },
    })).status, 200);

    // 5. Class formats CRUD & decimal "1,3" coefficient & fixed_count + monthly generate-month + smart staff picker
    const fmtRes = await app.request("/v1/class-formats", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({ label: "Trại hè STEM" }),
    });
    assert.equal(fmtRes.status, 201);
    const fmtItem = (await fmtRes.json()) as { code: string };

    const pickerRes = await app.request("/v1/staff-picker?days=2,4&start_time=18:00&end_time=19:30", {
      headers: { "X-Demo-User-Id": "usr-admin" },
    });
    assert.equal(pickerRes.status, 200);
    const picker = (await pickerRes.json()) as { available: Array<{ competency_score: number }>; scheduled_other_time: unknown[]; busy: unknown[] };
    for (let i = 1; i < picker.available.length; i++) {
      assert.ok(picker.available[i - 1]!.competency_score >= picker.available[i]!.competency_score);
    }

    const clsComma = await app.request("/v1/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-admin" },
      body: JSON.stringify({
        code: "NSHM-FS-T12-01",
        name: "12A13",
        class_format: fmtItem.code,
        location_id: loc.id,
        room_name: "W-306",
        lesson_coefficient: "1,3",
        schedule_days: [2],
        start_time: "08:00",
        end_time: "09:30",
        schedule_cadence: "two_on_two_off",
        planning_mode: "fixed_count",
        total_sessions: 5,
      }),
    });
    assert.equal(clsComma.status, 201);
    const clsObj = (await clsComma.json()) as { id: string; lesson_coefficient: number; generated_sessions_count: number };
    assert.equal(clsObj.lesson_coefficient, 1.3);
    assert.equal(clsObj.generated_sessions_count, 5);

    const genMonth = await app.request(`/v1/classes/${clsObj.id}/generate-month`, {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-admin" },
    });
    assert.equal(genMonth.status, 200);

    // 6. Availability 2-step workflow: bulk creates draft -> submit-drafts sends for approval
    const avBulk = await app.request("/v1/availability/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Demo-User-Id": "usr-gv2" },
      body: JSON.stringify({ slots: [{ date: "2027-01-08", start_time: "08:30", end_time: "11:00" }] }),
    });
    assert.equal(avBulk.status, 201);
    assert.equal(((await avBulk.json()) as { status: string }).status, "draft");

    const subDraft = await app.request("/v1/availability/submit-drafts", {
      method: "POST",
      headers: { "X-Demo-User-Id": "usr-gv2" },
    });
    assert.equal(subDraft.status, 200);
    assert.equal(((await subDraft.json()) as { submitted_count: number }).submitted_count, 1);
  });
});

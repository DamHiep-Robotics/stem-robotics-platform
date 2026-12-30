import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AuthUserContext } from "@stem/types";
import {
  applyPercentageDeductionVnd,
  canMutatePermissionManageHolders,
  computeHourlyPayVnd,
  evaluateGeofence,
  evaluateReportCompliance,
  formatVnd,
  hasPermission,
  resolveAppUpdateMode,
  sanitizeCsvCell,
} from "../../dist/index.js";

describe("money (bigint VND)", () => {
  it("formats VND cleanly", () => {
    assert.equal(formatVnd(4_250_000n), "4.250.000 ₫");
    assert.equal(formatVnd(-500_000n), "-500.000 ₫");
  });

  it("computes hourly pay from integer duration_minutes", () => {
    assert.equal(computeHourlyPayVnd(90, 200_000n), 300_000n);
    assert.equal(computeHourlyPayVnd(45, 250_000n, 1000n), 188_000n);
  });

  it("applies 50% and 100% deductions safely", () => {
    assert.equal(applyPercentageDeductionVnd(300_000n, 50), 150_000n);
    assert.equal(applyPercentageDeductionVnd(300_000n, 100), 300_000n);
  });
});

describe("permissions (union-within-scope + MFA + anti-lockout)", () => {
  const baseUser: AuthUserContext = {
    user_id: "u1",
    organization_id: "org1",
    employee_id: "e1",
    is_active: true,
    mfa_verified: false,
    permission_version: 1,
    grants: [
      { permission_key: "attendance.review", scope: "branch", branch_id: "b1", class_id: null, role_id: "r1" },
      { permission_key: "employee.read", scope: "org", branch_id: null, class_id: null, role_id: "r2" },
      { permission_key: "payroll.lock", scope: "org", branch_id: null, class_id: null, role_id: "r3" },
    ],
  };

  it("blocks cross-scope privilege leak across multiple roles", () => {
    assert.equal(
      hasPermission(baseUser, { permissionKey: "attendance.review", requiredScope: "branch", branchId: "b1" }),
      true,
    );
    assert.equal(
      hasPermission(baseUser, { permissionKey: "attendance.review", requiredScope: "branch", branchId: "b2" }),
      false,
    );
  });

  it("enforces P0 MFA for privileged permissions", () => {
    assert.equal(
      hasPermission(baseUser, { permissionKey: "payroll.lock", requiredScope: "org" }),
      false,
    );
    assert.equal(
      hasPermission({ ...baseUser, mfa_verified: true }, { permissionKey: "payroll.lock", requiredScope: "org" }),
      true,
    );
  });

  it("denies deactivated users immediately", () => {
    assert.equal(
      hasPermission({ ...baseUser, is_active: false }, { permissionKey: "employee.read", requiredScope: "org" }),
      false,
    );
  });

  it("prevents locking out the last active permission.manage holder", () => {
    assert.equal(canMutatePermissionManageHolders(0), false);
    assert.equal(canMutatePermissionManageHolders(1), true);
  });
});

describe("report compliance tiers (12h/50%, 24h/100%, 1h reminder)", () => {
  const tiers = [
    { id: "t1", tierOrder: 1, overdueMinutes: 720, reminderLeadMinutes: 60, deductionPercent: 50, appliesToRoles: ["teacher"], active: true },
    { id: "t2", tierOrder: 2, overdueMinutes: 1440, reminderLeadMinutes: 60, deductionPercent: 100, appliesToRoles: ["teacher"], active: true },
  ];
  const end = new Date("2026-12-23T10:00:00Z");

  it("sends reminder at 11h when incomplete", () => {
    const res = evaluateReportCompliance({
      sessionEndsAt: end,
      evaluatedAt: new Date("2026-12-23T21:05:00Z"),
      completedAt: null,
      tiers,
    });
    assert.equal(res.deductionPercent, 0);
    assert.equal(res.dueReminders[0]?.id, "t1");
  });

  it("applies 50% at 13h and 100% at 25h", () => {
    const t1 = evaluateReportCompliance({
      sessionEndsAt: end,
      evaluatedAt: new Date("2026-12-23T23:00:00Z"),
      completedAt: null,
      tiers,
    });
    assert.equal(t1.deductionPercent, 50);

    const t2 = evaluateReportCompliance({
      sessionEndsAt: end,
      evaluatedAt: new Date("2026-12-24T11:00:00Z"),
      completedAt: null,
      tiers,
    });
    assert.equal(t2.deductionPercent, 100);
  });
});

describe("app version & CSV formula sanitizer", () => {
  it("resolves force / soft / none updates correctly", () => {
    assert.equal(resolveAppUpdateMode("0.9.0", "1.0.0", "1.2.0"), "force");
    assert.equal(resolveAppUpdateMode("1.1.0", "1.0.0", "1.2.0"), "soft");
    assert.equal(resolveAppUpdateMode("1.2.0", "1.0.0", "1.2.0"), "none");
  });

  it("neutralizes spreadsheet formula injection", () => {
    assert.equal(sanitizeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
    assert.equal(sanitizeCsvCell("+SUM(A1:A2)"), "'+SUM(A1:A2)");
    assert.equal(sanitizeCsvCell("@mention"), "'@mention");
    assert.equal(sanitizeCsvCell("Normal text"), "Normal text");
  });
});

describe("geofence evaluation (exact integer meters & clear reasons)", () => {
  it("accepts 0m distance with valid accuracy", () => {
    const res = evaluateGeofence({
      targetLat: 10.7745,
      targetLng: 106.7035,
      radiusMeters: 100,
      maxAcceptedAccuracyMeters: 50,
      submittedLat: 10.7745,
      submittedLng: 106.7035,
      accuracyMeters: 18,
    });
    assert.equal(res.distanceMeters, 0);
    assert.equal(res.result, "within_geofence");
    assert.equal(res.reviewStatus, "not_required");
  });

  it("explains clearly when 0m distance has poor GPS accuracy", () => {
    const res = evaluateGeofence({
      targetLat: 10.7745,
      targetLng: 106.7035,
      radiusMeters: 100,
      maxAcceptedAccuracyMeters: 50,
      submittedLat: 10.7745,
      submittedLng: 106.7035,
      accuracyMeters: 120.4,
    });
    assert.equal(res.distanceMeters, 0);
    assert.equal(res.result, "low_accuracy");
    assert.equal(res.reviewStatus, "pending_review");
    assert.ok(res.reasonVi.includes("0m"));
    assert.ok(res.reasonVi.includes("120m"));
  });

  it("flags 11m accurately against 10m vs 100m radius", () => {
    const ok = evaluateGeofence({
      targetLat: 10.7745,
      targetLng: 106.7035,
      radiusMeters: 100,
      maxAcceptedAccuracyMeters: 50,
      submittedLat: 10.7746,
      submittedLng: 106.7035,
      accuracyMeters: 10,
    });
    assert.equal(ok.distanceMeters, 11);
    assert.equal(ok.result, "within_geofence");

    const out = evaluateGeofence({
      targetLat: 10.7745,
      targetLng: 106.7035,
      radiusMeters: 10,
      maxAcceptedAccuracyMeters: 50,
      submittedLat: 10.7746,
      submittedLng: 106.7035,
      accuracyMeters: 10,
    });
    assert.equal(out.distanceMeters, 11);
    assert.equal(out.result, "outside_geofence");
  });

  it("routes missing GPS to pending_review", () => {
    const res = evaluateGeofence({
      targetLat: 10.7745,
      targetLng: 106.7035,
      radiusMeters: 100,
      maxAcceptedAccuracyMeters: 50,
      submittedLat: null,
      submittedLng: null,
      accuracyMeters: null,
    });
    assert.equal(res.result, "missing_gps");
    assert.equal(res.reviewStatus, "pending_review");
  });
});

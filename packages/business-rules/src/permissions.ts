import {
  PRIVILEGED_MFA_PERMISSIONS,
  SCOPE_RANK,
  type AuthUserContext,
  type PermissionGrant,
  type ScopeLevel,
} from "@stem/types";

export interface PermissionCheckTarget {
  permissionKey: string;
  requiredScope: ScopeLevel;
  branchId?: string | null;
  classId?: string | null;
  ownerUserId?: string | null;
  assignedClassIds?: readonly string[];
}

/**
 * Evaluates a single grant strictly within its OWN scope (Union-within-Scope, ADR-003).
 * Prevents cross-scope privilege leaks across multiple role assignments.
 */
export function grantMatchesTarget(
  grant: PermissionGrant,
  actorUserId: string,
  target: PermissionCheckTarget,
): boolean {
  if (grant.permission_key !== target.permissionKey) return false;
  if (SCOPE_RANK[grant.scope] < SCOPE_RANK[target.requiredScope]) {
    // Allow assigned_class / branch / org grants to satisfy narrower targets only when scoped correctly
    return false;
  }

  switch (grant.scope) {
    case "org":
      return true;
    case "branch":
      if (target.requiredScope === "org") return false;
      if (grant.branch_id === null) return false;
      return target.branchId === grant.branch_id;
    case "assigned_class":
      if (target.requiredScope === "org" || target.requiredScope === "branch") return false;
      if (target.classId && grant.class_id === target.classId) return true;
      if (target.classId && target.assignedClassIds?.includes(target.classId)) return true;
      return false;
    case "own":
      return Boolean(target.ownerUserId && target.ownerUserId === actorUserId);
  }
}

export function hasPermission(
  ctx: AuthUserContext,
  target: PermissionCheckTarget,
): boolean {
  if (!ctx.is_active) return false;
  const requiresMfa = (PRIVILEGED_MFA_PERMISSIONS as readonly string[]).includes(
    target.permissionKey,
  );
  if (requiresMfa && !ctx.mfa_verified) return false;

  return ctx.grants.some((grant) =>
    grantMatchesTarget(grant, ctx.user_id, target),
  );
}

/**
 * Guardrail #1 (Anti-lockout): ensures at least one active org-level
 * `permission.manage` holder remains after any role edit or deactivation.
 */
export function canMutatePermissionManageHolders(
  activeOrgPermissionManageCountAfter: number,
): boolean {
  return activeOrgPermissionManageCountAfter >= 1;
}

# ADR-003: Dynamic Configurable RBAC, Seed Presets & Guardrails

- **Status:** Accepted
- **Date:** 2026-12-23

## Context
Operational roles evolve as a 20–50 employee organization grows. Hardcoding permissions per role name would force code changes whenever department responsibilities shift.

## Decision
1. **Permission-key driven:** Server, RLS, Web, and Mobile check `(permission_key, scope)` pairs — **never** role names.
2. **Editable Seed Presets:** Initial 6 roles (`Super Admin`, `Center Manager`, `Academic Manager`, `HR/Operations`, `Teacher/Coach`, `Teaching Assistant`) are seeded as defaults. `Super Admin` (or `permission.manage` holders) can dynamically toggle permissions, assign scopes (`own`, `assigned_class`, `branch`, `org`), and create custom roles from both Web and Mobile.
3. **Union-within-Scope:** Multi-role grants are evaluated per `(role_scope, permission)` tuple to prevent cross-scope privilege leaks.
4. **Hard Guardrails:**
   - Anti-lockout prevents removing `permission.manage`/`role.assign` from the last active `Super Admin`.
   - Sensitive permissions trigger explicit confirmation warnings.
   - Role/permission mutations require **step-up auth**, mandatory reason, and immutable `audit_logs` (`before_json` → `after_json`).
   - Live invalidation (`permission_version` bump + Realtime broadcast) applies changes immediately without re-login.
   - SoD (`no self-approval`) is ON by default and configurable only via audited policy (`escalate_to_super_admin` or `break_glass_with_audit`).
5. **Mandatory MFA (7.2A):** P0 enforced for `Super Admin` and any account holding `permission.manage`, `role.assign`, `payroll.approve`, or `payroll.lock`.

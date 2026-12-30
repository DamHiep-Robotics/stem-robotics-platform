# ADR-002: 100% Web–Mobile Feature Parity & Platform UX Strategy

- **Status:** Accepted
- **Date:** 2026-12-23

## Context
Mandatory project rule: every internal business feature available on Web must also be available on Mobile for all 6 roles, using the same backend, database, API, business logic, and permissions.

## Decision
1. **Scope boundary:** 100% Parity applies to the entire **Internal Management Platform** (including CMS, Leads/CRM, and draft Public Website preview via short-lived token WebView). Public discovery/SEO remains on `apps/public-web`.
2. **Mobile navigation:** Role-Adaptive **5 Bottom Tabs** (`Home`, `Schedule`, `Attendance`, `Inbox/Approvals`, `More/Management`) exposing every authorized module without dropping admin, HR, approval, payroll, reporting, or audit capabilities.
3. **UX adaptation:** Wide tables → Card lists + filter sheets; multi-staff calendars → Agenda/Day-lane; CMS → shared structured JSON block editor; exports → server-generated signed URLs (download on Web / OS Share Sheet on Mobile).
4. **Web GPS attendance (3A):** Allow Browser Geolocation API on Web; accuracy exceeding threshold or missing GPS automatically routes to `Pending Review` (never silently approved, never hard-blocked).
5. **Sync & Deep Linking:** Shared semantic route paths between Next.js App Router and Expo Router, TanStack Query, private Supabase Realtime broadcast events (lightweight IDs only, no PII/salary), optimistic locking (`version`), and mobile `min_supported_version` policy check.
6. **BYOD & Local Biometric:** Support personal devices with `expo-secure-store` and optional local biometric unlock (does not replace server MFA).

## Consequences
- Every vertical slice delivers Web + Mobile + E2E parity tests together.
- Zero feature gaps for managers, HR, or admins working away from a desktop.

# apps/mobile (React Native + Expo Router — 100% Feature Parity)

## Role-Adaptive 5-Tab Shell (`ADR-002`)
1. `app/(tabs)/index.tsx` — **Home** (role-adaptive: next session / check-in for teachers; KPIs & approval shortcuts for managers/HR/admin)
2. `app/(tabs)/schedule.tsx` — **Schedule** (agenda/calendar, employee-only availability edit, 5-scope manager batch approval, recurring scheduling, 2-step swaps, leave)
3. `app/(tabs)/attendance.tsx` — **Attendance** (foreground GPS/QR check-in/out + history + **Review Queue sub-tab** with mini-map)
4. `app/(tabs)/inbox.tsx` — **Inbox & Approvals** (Realtime notifications + unified approval queue)
5. `app/(tabs)/more.tsx` — **More / Management** (full access to Branches/Locations, Employees/Docs, Roles & Dynamic Permissions, Courses/Classes/Students/3-Mode Attendance/Learning Logs, Training, Timesheets & Disputes, Payroll/Lock/Release/Payslips, CMS & Preview WebView, Leads/CRM, Assets P1, Reports, Settings/Devices, Audit Logs)

## Security & Platform Notes
- Stores JWT securely in `expo-secure-store`; optional local biometric unlock (does not replace server MFA).
- Checks `GET /v1/app/version-policy` on startup and handles `426 Upgrade Required`.
- Offline boundary: read-only cache of current week schedule + local teaching report draft (no offline auto-approved attendance).
- *Install note:* Run `npm install` inside `apps/mobile` after switching to **Node 22 LTS**.

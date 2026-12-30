# apps/admin-web (Next.js App Router)

- Consumes **`apps/api` (`/v1`)** exclusively via `@stem/api-client`.
- **Hard Rule (ADR-001):** Never place business mutations or database writes in Next.js Server Actions or Route Handlers.
- Mirrors semantic routes of `apps/mobile` for unified deep linking: `/`, `/schedule`, `/attendance`, `/attendance/exceptions/[id]`, `/inbox`, `/roles`, `/employees`, `/branches`, `/courses`, `/classes`, `/timesheets`, `/payroll/runs/[id]`, `/cms`, `/leads`, `/assets`, `/reports`, `/audit`, `/settings`.
- Supports Browser Geolocation API check-in/out (Option 3A: low accuracy / missing GPS routes to `Pending Review`).
- *Install note:* Run `npm install` inside `apps/admin-web` after switching to **Node 22 LTS**.

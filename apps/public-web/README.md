# apps/public-web (Next.js App Router — SEO/SSR)

- Public pages: Home, About, Courses, Robotics Projects *(consent-verified media only)*, Competitions & Achievements, News & Events, Teaching Team (`cms_team_profiles` — never `employees`), Contact / Trial Registration.
- Public forms call `POST /v1/public/leads` on `apps/api` with Cloudflare Turnstile, rate limit, and explicit consent checkbox.
- Embed long marketing videos via YouTube to minimize egress/storage costs.
- *Install note:* Run `npm install` inside `apps/public-web` after switching to **Node 22 LTS**.

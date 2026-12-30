# ADR-005: Hosting Region & Cloudflare R2 Media Storage

- **Status:** Accepted
- **Date:** 2026-12-23

## Context
The platform stores structured transactional data plus heavy media (student attendance photos, Robotics project photos/videos, teaching report evidence, HR documents, and generated payroll PDF/XLSX exports).

## Decision
1. **Compute & Database Region:** Host Supabase (Auth, PostgreSQL + PostGIS + RLS, Realtime) and `apps/api` in **Singapore (`ap-southeast-1`)** for low Vietnam latency and managed reliability *(subject to Vietnamese advisor review of cross-border data transfer obligations)*.
2. **Heavy File Storage:** Use **Cloudflare R2** (S3-compatible, **$0 egress fees**, 10 GB free/month) accessed exclusively through a **Storage Adapter** in `apps/api` issuing short-lived **signed URLs** aligned with user permissions.
3. **Optional Backup / Long-term Archive (P1/P2):** Google Drive / OneDrive may be integrated later solely as an encrypted backup/archive destination — **never** as the primary database or hot app media server.
4. **Media Hygiene:** Compress uploaded images (WebP/JPEG), **strip EXIF GPS metadata**, restrict long public marketing videos to YouTube embeds where suitable, and apply retention policies to student attendance photos.

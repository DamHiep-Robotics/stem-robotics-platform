# ADR-001: Single Shared Backend API Layer (`apps/api` + Supabase)

- **Status:** Accepted
- **Date:** 2026-12-23

## Context
The platform requires **100% Feature Parity** between Admin Web (`apps/admin-web`) and Native Mobile (`apps/mobile`) across all 6 roles. Draft v1.0 mixed Supabase PostgREST direct calls, Edge Functions, and REST contract descriptions, risking business-logic divergence and Next.js Server Actions lock-in.

## Decision
Build one dedicated **Modular Monolith Backend API (`apps/api`, TypeScript + Hono/Fastify)** exposing versioned REST endpoints (`/v1/...`) backed by an OpenAPI 3.1 contract generated from Zod schemas. Use **Supabase** for **Auth, PostgreSQL (+ PostGIS & RLS), and Realtime** (and Cloudflare R2 for heavy media/exports — see ADR-006).

- Next.js Server Actions/Route Handlers must **never** own business mutations (thin cookie proxy / public cache revalidation only).
- Web and Mobile clients do **not** write directly to business tables via PostgREST; all business operations flow through `packages/api-client`.
- Dual-layer authorization: `apps/api` validates JWT + RBAC/scope and passes user JWT context into PostgreSQL so RLS enforces defense-in-depth.

## Consequences
- **Positive:** Identical validation, error envelope, transactions (scheduling, attendance, payroll lock), PDF/XLSX generation, and no Deno runtime limits or cold starts.
- **Negative:** One extra containerized service (`apps/api`) to deploy and monitor alongside Supabase.

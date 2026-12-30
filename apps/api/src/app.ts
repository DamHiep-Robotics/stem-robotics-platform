import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { AppVersionPolicy, AuthUserContext, ClientPlatform } from "@stem/types";
import { hasPermission, resolveAppUpdateMode } from "@stem/business-rules";
import { Hono } from "hono";
import type { Context, Next } from "hono";
import { cors } from "hono/cors";
import { createSeedStore, type DemoStore } from "./store.js";
import { createDemoRouter } from "./routes/demo.js";

export interface AppVariables {
  requestId: string;
  clientPlatform: ClientPlatform;
  clientAppVersion: string;
  authUser: AuthUserContext | null;
}

export type AppEnv = {
  Variables: AppVariables;
};

const DEFAULT_MOBILE_POLICY: Record<"ios" | "android", AppVersionPolicy> = {
  ios: {
    platform: "ios",
    min_supported_version: "0.1.0",
    latest_version: "0.1.0",
    update_mode: "none",
    store_url: null,
    message: null,
  },
  android: {
    platform: "android",
    min_supported_version: "0.1.0",
    latest_version: "0.1.0",
    update_mode: "none",
    store_url: null,
    message: null,
  },
};

export function createApiApp(options?: {
  mobilePolicies?: Record<"ios" | "android", AppVersionPolicy>;
  resolveAuthUser?: (req: Request) => Promise<AuthUserContext | null>;
  store?: DemoStore;
}) {
  const app = new Hono<AppEnv>();
  const policies = options?.mobilePolicies ?? DEFAULT_MOBILE_POLICY;
  const store = options?.store ?? createSeedStore();

  app.use(
    "/v1/*",
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: [
        "Content-Type",
        "Authorization",
        "X-Client-Platform",
        "X-App-Version",
        "X-Request-Id",
        "X-Demo-User-Id",
        "Idempotency-Key",
      ],
    }),
  );

  // 1. Request ID + Client Metadata
  app.use("*", async (c, next) => {
    const reqId = c.req.header("x-request-id") ?? crypto.randomUUID();
    const rawPlatform = c.req.header("x-client-platform");
    const platform: ClientPlatform =
      rawPlatform === "ios" || rawPlatform === "android" || rawPlatform === "web"
        ? rawPlatform
        : "web";
    const appVersion = c.req.header("x-app-version") ?? "0.0.0";

    c.set("requestId", reqId);
    c.set("clientPlatform", platform);
    c.set("clientAppVersion", appVersion);
    c.set("authUser", null);
    c.header("X-Request-Id", reqId);
    await next();
  });

  // 2. Centralized Error Envelope
  app.onError((err, c) => {
    const requestId = c.get("requestId") ?? crypto.randomUUID();
    console.error(JSON.stringify({ level: "error", request_id: requestId, error: err.message }));
    return c.json(
      {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
        request_id: requestId,
      },
      500,
    );
  });

  app.notFound((c) =>
    c.json(
      {
        code: "NOT_FOUND",
        message: "Endpoint not found.",
        request_id: c.get("requestId"),
      },
      404,
    ),
  );

  // 3. Mobile Force Update Gate (426 Upgrade Required)
  app.use("/v1/*", async (c, next) => {
    const path = c.req.path;
    if (path.startsWith("/v1/health/") || path === "/v1/app/version-policy") {
      await next();
      return;
    }
    const platform = c.get("clientPlatform");
    if (platform === "ios" || platform === "android") {
      const version = c.get("clientAppVersion");
      const policy = policies[platform];
      const mode = resolveAppUpdateMode(
        version,
        policy.min_supported_version,
        policy.latest_version,
      );
      if (mode === "force") {
        return c.json(
          {
            code: "APP_UPGRADE_REQUIRED",
            message: policy.message ?? "Please update the mobile app to continue.",
            details: policy,
            request_id: c.get("requestId"),
          },
          426,
        );
      }
    }
    await next();
  });

  // 4. Auth resolution helper (binds real Supabase JWT verification in Phase 1 step 4)
  const requireAuth = async (c: Context<AppEnv>, next: Next) => {
    const user = options?.resolveAuthUser
      ? await options.resolveAuthUser(c.req.raw)
      : null;

    if (!user || !user.is_active) {
      return c.json(
        {
          code: "UNAUTHORIZED",
          message: "Authentication required or account deactivated.",
          request_id: c.get("requestId"),
        },
        401,
      );
    }
    c.set("authUser", user);
    await next();
  };

  const requirePermission =
    (permissionKey: string, requiredScope: "own" | "assigned_class" | "branch" | "org") =>
    async (c: Context<AppEnv>, next: Next) => {
      const user = c.get("authUser");
      if (
        !user ||
        !hasPermission(user, {
          permissionKey,
          requiredScope,
          ownerUserId: user.user_id,
        })
      ) {
        return c.json(
          {
            code: "FORBIDDEN",
            message: "You do not have permission to perform this action.",
            request_id: c.get("requestId"),
          },
          403,
        );
      }
      await next();
    };

  // --- Routes ---
  app.get("/v1/health/live", (c) =>
    c.json({ status: "ok", service: "@stem/api" }),
  );

  app.get("/v1/health/ready", (c) =>
    c.json({
      status: "ok",
      service: "@stem/api",
      checks: {
        database: "pending_env_binding",
        storage_r2: "pending_env_binding",
      },
    }),
  );

  app.get("/v1/app/version-policy", (c) => {
    const platformParam = c.req.query("platform");
    const platform = platformParam === "ios" || platformParam === "android" ? platformParam : "android";
    const clientVersion = c.get("clientAppVersion");
    const basePolicy = policies[platform];
    const mode =
      clientVersion === "0.0.0"
        ? basePolicy.update_mode
        : resolveAppUpdateMode(
            clientVersion,
            basePolicy.min_supported_version,
            basePolicy.latest_version,
          );
    return c.json({ ...basePolicy, update_mode: mode });
  });

  app.get("/v1/me", requireAuth, (c) => {
    const user = c.get("authUser");
    return c.json(user);
  });

  app.get("/v1/me/permissions", requireAuth, (c) => {
    const user = c.get("authUser");
    return c.json({
      permission_version: user?.permission_version ?? 0,
      grants: user?.grants ?? [],
    });
  });

  app.get(
    "/v1/audit-logs",
    requireAuth,
    requirePermission("audit.read", "org"),
    (c) =>
      c.json({
        items: [],
        next_cursor: null,
      }),
  );

  app.route("/v1", createDemoRouter(store));

  // --- Serve interactive preview UIs (Public Web / Admin Web / Mobile Parity) ---
  const repoRoot = resolve(process.cwd());
  const serveHtml = async (relativePath: string, c: Context<AppEnv>) => {
    try {
      const html = await readFile(resolve(repoRoot, relativePath), "utf8");
      return c.html(html);
    } catch {
      return c.text(`UI file not found: ${relativePath}`, 404);
    }
  };

  app.get("/", (c) => serveHtml("apps/public-web/preview/index.html", c));
  app.get("/public", (c) => serveHtml("apps/public-web/preview/index.html", c));
  app.get("/admin", (c) => serveHtml("apps/admin-web/preview/index.html", c));
  app.get("/mobile", (c) => serveHtml("apps/mobile/preview/index.html", c));

  app.get("/v1/openapi.json", (c) =>
    c.json({
      openapi: "3.1.0",
      info: {
        title: "STEM Robotics Management Platform API",
        version: "0.1.0",
      },
      servers: [{ url: "/v1" }],
      paths: {
        "/health/live": { get: { summary: "Liveness probe" } },
        "/health/ready": { get: { summary: "Readiness probe" } },
        "/app/version-policy": { get: { summary: "Mobile app version policy" } },
        "/me": { get: { summary: "Current authenticated user context" } },
        "/me/permissions": { get: { summary: "Effective dynamic permissions" } },
        "/audit-logs": { get: { summary: "Immutable audit log list (org scope)" } },
      },
    }),
  );

  return app;
}

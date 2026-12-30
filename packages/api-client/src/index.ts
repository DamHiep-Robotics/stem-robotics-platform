import type {
  ApiErrorEnvelope,
  AppVersionPolicy,
  AuthUserContext,
  ClientPlatform,
} from "@stem/types";

export class ApiClientError extends Error {
  readonly status: number;
  readonly envelope: ApiErrorEnvelope;

  constructor(status: number, envelope: ApiErrorEnvelope) {
    super(envelope.message);
    this.name = "ApiClientError";
    this.status = status;
    this.envelope = envelope;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isUpgradeRequired(): boolean {
    return this.status === 426;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  platform: ClientPlatform;
  appVersion: string;
  getAccessToken?: () => Promise<string | null> | string | null;
  fetchImpl?: typeof fetch;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  idempotencyKey?: string;
  requestId?: string;
  signal?: AbortSignal;
}

/**
 * Shared typed client SDK for both apps/admin-web and apps/mobile (ADR-001).
 */
export class StemApiClient {
  private readonly baseUrl: string;
  private readonly platform: ClientPlatform;
  private readonly appVersion: string;
  private readonly getAccessToken: ApiClientOptions["getAccessToken"];
  private readonly fetchImpl: typeof fetch;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.platform = options.platform;
    this.appVersion = options.appVersion;
    this.getAccessToken = options.getAccessToken;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const requestId =
      options.requestId ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Client-Platform": this.platform,
      "X-App-Version": this.appVersion,
      "X-Request-Id": requestId,
    };

    const token = await this.getAccessToken?.();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (options.idempotencyKey) {
      headers["Idempotency-Key"] = options.idempotencyKey;
    }
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const init: RequestInit = {
      method: options.method ?? "GET",
      headers,
    };
    if (options.body !== undefined) {
      init.body = JSON.stringify(options.body);
    }
    if (options.signal) {
      init.signal = options.signal;
    }

    const response = await this.fetchImpl(`${this.baseUrl}${path}`, init);

    if (!response.ok) {
      let envelope: ApiErrorEnvelope;
      try {
        envelope = (await response.json()) as ApiErrorEnvelope;
      } catch {
        envelope = {
          code: "HTTP_ERROR",
          message: response.statusText || "Request failed",
          request_id: requestId,
        };
      }
      throw new ApiClientError(response.status, envelope);
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  getHealthLive(): Promise<{ status: "ok"; service: string }> {
    return this.request("/health/live");
  }

  getAppVersionPolicy(platform: "ios" | "android"): Promise<AppVersionPolicy> {
    return this.request(`/app/version-policy?platform=${platform}`);
  }

  getMe(): Promise<AuthUserContext> {
    return this.request("/me");
  }
}

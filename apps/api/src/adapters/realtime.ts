import type { RealtimeBroadcastEvent } from "@stem/types";

/**
 * Lightweight Realtime Broadcast publisher (ADR-001, ADR-002).
 * NEVER broadcast salaries, GPS coordinates, or PII over WebSockets.
 * Clients refetch authorized state from apps/api upon receiving an event.
 */
export interface RealtimePublisher {
  publish(channel: string, event: RealtimeBroadcastEvent): Promise<void>;
}

const ALLOWED_KEYS = new Set(["entity", "id", "version", "action", "branch_id"]);

export function assertSafeRealtimePayload(event: RealtimeBroadcastEvent): void {
  for (const key of Object.keys(event)) {
    if (!ALLOWED_KEYS.has(key)) {
      throw new Error(`Forbidden field "${key}" in Realtime broadcast payload.`);
    }
  }
}

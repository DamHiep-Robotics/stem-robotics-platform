/**
 * Server-side geodesic distance & geofence evaluation helpers.
 * Guarantees consistent integer-meter rounding and clear Vietnamese reasons
 * (prevents misleading "0m outside" or unrounded radius boundary mismatches).
 */

export interface GeofenceInput {
  targetLat: number;
  targetLng: number;
  radiusMeters: number;
  maxAcceptedAccuracyMeters: number;
  submittedLat: number | null;
  submittedLng: number | null;
  accuracyMeters: number | null;
}

export interface GeofenceEvaluation {
  distanceMeters: number | null;
  roundedAccuracyMeters: number | null;
  result:
    | "within_geofence"
    | "outside_geofence"
    | "low_accuracy"
    | "missing_gps";
  reviewStatus: "not_required" | "pending_review";
  reasonVi: string;
}

export function computeHaversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function evaluateGeofence(input: GeofenceInput): GeofenceEvaluation {
  const {
    targetLat,
    targetLng,
    radiusMeters,
    maxAcceptedAccuracyMeters,
    submittedLat,
    submittedLng,
    accuracyMeters,
  } = input;

  if (
    typeof submittedLat !== "number" ||
    typeof submittedLng !== "number" ||
    !Number.isFinite(submittedLat) ||
    !Number.isFinite(submittedLng)
  ) {
    return {
      distanceMeters: null,
      roundedAccuracyMeters: null,
      result: "missing_gps",
      reviewStatus: "pending_review",
      reasonVi: "Chưa nhận được tọa độ GPS — chuyển quản lý duyệt.",
    };
  }

  const distanceMeters = computeHaversineMeters(
    targetLat,
    targetLng,
    submittedLat,
    submittedLng,
  );
  const roundedAccuracyMeters =
    typeof accuracyMeters === "number" && Number.isFinite(accuracyMeters) && accuracyMeters >= 0
      ? Math.round(accuracyMeters)
      : null;

  // Check distance vs radius first so reason is unambiguous
  if (distanceMeters > radiusMeters) {
    const accSuffix =
      roundedAccuracyMeters !== null && roundedAccuracyMeters > maxAcceptedAccuracyMeters
        ? ` (sai số GPS ${roundedAccuracyMeters}m > ${maxAcceptedAccuracyMeters}m)`
        : "";
    return {
      distanceMeters,
      roundedAccuracyMeters,
      result: "outside_geofence",
      reviewStatus: "pending_review",
      reasonVi: `Cách tâm ${distanceMeters}m, vượt bán kính ${radiusMeters}m${accSuffix}.`,
    };
  }

  // Distance is within radius — check reported GPS accuracy
  if (roundedAccuracyMeters === null || roundedAccuracyMeters > maxAcceptedAccuracyMeters) {
    return {
      distanceMeters,
      roundedAccuracyMeters,
      result: "low_accuracy",
      reviewStatus: "pending_review",
      reasonVi:
        roundedAccuracyMeters === null
          ? `Cách tâm ${distanceMeters}m (≤ ${radiusMeters}m) nhưng thiếu thông số sai số GPS.`
          : `Cách tâm ${distanceMeters}m (≤ ${radiusMeters}m) nhưng sai số GPS ${roundedAccuracyMeters}m vượt ngưỡng ${maxAcceptedAccuracyMeters}m.`,
    };
  }

  return {
    distanceMeters,
    roundedAccuracyMeters,
    result: "within_geofence",
    reviewStatus: "not_required",
    reasonVi: `Hợp lệ: cách tâm ${distanceMeters}m (≤ ${radiusMeters}m), sai số ${roundedAccuracyMeters}m (≤ ${maxAcceptedAccuracyMeters}m).`,
  };
}

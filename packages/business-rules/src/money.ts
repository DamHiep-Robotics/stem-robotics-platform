/**
 * Exact VND bigint helpers (ADR-004). Never use floating-point for money.
 */

export function formatVnd(amount: bigint): string {
  const isNegative = amount < 0n;
  const absStr = (isNegative ? -amount : amount).toString();
  const formatted = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${isNegative ? "-" : ""}${formatted} ₫`;
}

/**
 * Computes hourly pay strictly in bigint VND from integer duration_minutes.
 * Rounds half-up to the nearest 1 VND (or configured unit such as 1000n).
 */
export function computeHourlyPayVnd(
  durationMinutes: number,
  hourlyRateVnd: bigint,
  roundingUnitVnd: bigint = 1n,
): bigint {
  if (!Number.isInteger(durationMinutes) || durationMinutes < 0) {
    throw new RangeError("durationMinutes must be a non-negative integer.");
  }
  if (roundingUnitVnd <= 0n) {
    throw new RangeError("roundingUnitVnd must be positive.");
  }
  const rawNumerator = BigInt(durationMinutes) * hourlyRateVnd;
  const denominator = 60n * roundingUnitVnd;
  const units = (rawNumerator + denominator / 2n) / denominator;
  return units * roundingUnitVnd;
}

/**
 * Applies a percentage deduction (e.g. 50 for 50%, 100 for 100%) safely in bigint.
 */
export function applyPercentageDeductionVnd(
  baseAmountVnd: bigint,
  deductionPercent: number,
): bigint {
  if (!Number.isFinite(deductionPercent) || deductionPercent < 0 || deductionPercent > 100) {
    throw new RangeError("deductionPercent must be between 0 and 100.");
  }
  const basisPoints = BigInt(Math.round(deductionPercent * 100));
  return (baseAmountVnd * basisPoints + 5000n) / 10000n;
}

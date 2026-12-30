/**
 * Configurable report compliance tier evaluator (ADR-006).
 * Default seeds: Tier 1 = 720m (12h) / 50% (reminder 60m prior = 11h),
 *                Tier 2 = 1440m (24h) / 100% (reminder 60m prior = 23h).
 */

export interface PenaltyTierConfig {
  id: string;
  tierOrder: number;
  overdueMinutes: number;
  reminderLeadMinutes: number;
  deductionPercent: number;
  appliesToRoles: readonly string[];
  active: boolean;
}

export interface ComplianceEvaluation {
  appliedTier: PenaltyTierConfig | null;
  deductionPercent: number;
  dueReminders: PenaltyTierConfig[];
}

export function evaluateReportCompliance(params: {
  sessionEndsAt: Date;
  evaluatedAt: Date;
  completedAt: Date | null;
  tiers: readonly PenaltyTierConfig[];
}): ComplianceEvaluation {
  const activeTiers = params.tiers
    .filter((t) => t.active)
    .sort((a, b) => a.overdueMinutes - b.overdueMinutes);

  const referenceTime = params.completedAt ?? params.evaluatedAt;
  const elapsedMinutes = Math.floor(
    (referenceTime.getTime() - params.sessionEndsAt.getTime()) / 60_000,
  );

  let appliedTier: PenaltyTierConfig | null = null;
  for (const tier of activeTiers) {
    if (elapsedMinutes >= tier.overdueMinutes) {
      appliedTier = tier;
    }
  }

  const dueReminders: PenaltyTierConfig[] = [];
  if (!params.completedAt) {
    const nowElapsed = Math.floor(
      (params.evaluatedAt.getTime() - params.sessionEndsAt.getTime()) / 60_000,
    );
    for (const tier of activeTiers) {
      const reminderAt = tier.overdueMinutes - tier.reminderLeadMinutes;
      if (nowElapsed >= reminderAt && nowElapsed < tier.overdueMinutes) {
        dueReminders.push(tier);
      }
    }
  }

  return {
    appliedTier,
    deductionPercent: appliedTier ? appliedTier.deductionPercent : 0,
    dueReminders,
  };
}

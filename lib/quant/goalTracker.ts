import { calculateReconciledAum, type HoldingRow } from '@/lib/quant/holisticSummary';
import type { Goal } from '@/lib/types';

export type GoalTrackStatus = 'On Track' | 'Needs Attention' | 'Off Track';
export type GoalCategory =
  | 'retirement'
  | 'education'
  | 'home'
  | 'emergency'
  | 'legacy'
  | 'custom';

export interface GoalTimelinePoint {
  year: number;
  baselineValueHkd: number;
  scenarioValueHkd: number;
  conservativeHkd: number;
  optimisticHkd: number;
  targetAmountHkd: number;
}

export interface GoalEvaluation {
  goalId: string;
  title: string;
  category: GoalCategory;
  targetYear: number;
  yearsRemaining: number;
  targetAmountHkd: number;
  currentAllocatedHkd: number;
  monthlyContributionHkd: number;
  isPartial: boolean;
  partialNotice: string | null;
  status: GoalTrackStatus;
  fundedRatioPct: number;
  projectedBaseHkd: number;
  projectedConservativeHkd: number;
  projectedOptimisticHkd: number;
  fundingGapHkd: number;
  additionalMonthlyNeededHkd: number;
  driverSummary: string;
  assumptions: {
    grossNominalReturnPct: number;
    weightedFeePct: number;
    inflationPct: number;
    netRealReturnPct: number;
    sensitivitySpreadPct: number;
    methodologyNote: string;
  };
  timeline: GoalTimelinePoint[];
  hasScenarioOverrides: boolean;
  baselineProjectedHkd: number;
  scenarioDeltaHkd: number;
}

export function inferGoalCategory(title: string): GoalCategory {
  const lower = (title || '').toLowerCase();
  if (/retire|mpf|tvc|pension|income/.test(lower)) return 'retirement';
  if (/university|college|school|tuition|education|son|daughter|child/.test(lower)) return 'education';
  if (/home|property|mortgage|flat|house/.test(lower)) return 'home';
  if (/emergency|reserve|buffer/.test(lower)) return 'emergency';
  if (/legacy|estate|succession/.test(lower)) return 'legacy';
  return 'custom';
}

function projectSeries(params: {
  startAmountHkd: number;
  monthlyContributionHkd: number;
  currentYear: number;
  yearsRemaining: number;
  annualRatePct: number;
}): number[] {
  const { startAmountHkd, monthlyContributionHkd, yearsRemaining, annualRatePct } = params;
  const r = annualRatePct / 100;
  const annualContrib = Math.max(0, monthlyContributionHkd) * 12;
  const values: number[] = [Math.round(startAmountHkd)];
  let balance = Math.max(0, startAmountHkd);

  for (let y = 1; y <= yearsRemaining; y++) {
    balance = balance * (1 + r) + annualContrib * (1 + r * 0.5);
    values.push(Math.round(balance));
  }
  return values;
}

function requiredAdditionalMonthly(
  gapHkd: number,
  yearsRemaining: number,
  annualRatePct: number,
): number {
  if (gapHkd <= 0) return 0;
  const r = annualRatePct / 100;
  if (yearsRemaining <= 0) return Math.round(gapHkd);
  if (r <= 0.0001) return Math.round(gapHkd / (yearsRemaining * 12));
  const fvFactor = ((Math.pow(1 + r, yearsRemaining) - 1) / r) * (1 + r * 0.5);
  const annualNeeded = gapHkd / Math.max(1, fvFactor);
  return Math.max(500, Math.round(annualNeeded / 12 / 500) * 500);
}

export function evaluateGoalTrajectory(params: {
  goal: Goal;
  holdings: HoldingRow[];
  mpfShared: boolean;
  overrides?: {
    monthlyContributionHkd?: number;
    targetYear?: number;
    targetAmountHkd?: number;
  };
  currentYear?: number;
}): GoalEvaluation {
  const { goal, holdings, mpfShared, overrides, currentYear = 2026 } = params;
  const category = inferGoalCategory(goal.title);

  const { totalAumHkd } = calculateReconciledAum(holdings);
  const weightedFeePct =
    totalAumHkd > 0
      ? Number(
          holdings
            .reduce(
              (s, h) =>
                s +
                (Number(h.market_value_hkd || 0) / totalAumHkd) *
                  Number(h.annual_fee_pct || 0),
              0,
            )
            .toFixed(2),
        )
      : 1.25;

  const grossNominalReturnPct = 5.6;
  const inflationPct = 2.2;
  const sensitivitySpreadPct = 1.5;
  const netRealReturnPct = Math.max(
    0.5,
    Number((grossNominalReturnPct - weightedFeePct - inflationPct).toFixed(2)),
  );

  const finiteOr = (val: unknown, fallback: number): number => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };

  const baseTargetAmount = Math.max(10000, finiteOr(goal.target_amount_hkd, 10000));
  const baseTargetYear = Math.max(currentYear + 1, finiteOr(goal.target_year, currentYear + 10));
  const baseMonthly = Math.max(0, finiteOr(goal.monthly_contribution_hkd, 0));

  const targetAmountHkd = Math.max(
    10000,
    finiteOr(overrides?.targetAmountHkd, baseTargetAmount),
  );
  const targetYear = Math.max(
    currentYear + 1,
    finiteOr(overrides?.targetYear, baseTargetYear),
  );
  const monthlyContributionHkd = Math.max(
    0,
    finiteOr(overrides?.monthlyContributionHkd, baseMonthly),
  );

  const hasScenarioOverrides =
    targetAmountHkd !== baseTargetAmount ||
    targetYear !== baseTargetYear ||
    monthlyContributionHkd !== baseMonthly;

  const mpfBalance = holdings
    .filter((h) => h.category === 'MPF' || h.pillar === 'mpf')
    .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);

  const rawAllocated = Math.max(0, Number(goal.current_allocated_hkd || 0));
  const isPartial = category === 'retirement' && !mpfShared;
  const currentAllocatedHkd = isPartial
    ? Math.max(0, rawAllocated - mpfBalance)
    : rawAllocated;
  const partialNotice = isPartial
    ? 'MPF is currently not shared; projection reflects non-MPF allocated assets only.'
    : null;

  const baseYears = Math.max(1, baseTargetYear - currentYear);
  const scenarioYears = Math.max(1, targetYear - currentYear);
  const maxYears = Math.max(baseYears, scenarioYears);

  const baselineSeries = projectSeries({
    startAmountHkd: currentAllocatedHkd,
    monthlyContributionHkd: baseMonthly,
    currentYear,
    yearsRemaining: maxYears,
    annualRatePct: netRealReturnPct,
  });

  const scenarioBaseSeries = projectSeries({
    startAmountHkd: currentAllocatedHkd,
    monthlyContributionHkd,
    currentYear,
    yearsRemaining: maxYears,
    annualRatePct: netRealReturnPct,
  });

  const conservativeRate = Math.max(0.25, netRealReturnPct - sensitivitySpreadPct);
  const optimisticRate = netRealReturnPct + sensitivitySpreadPct;

  const conservativeSeries = projectSeries({
    startAmountHkd: currentAllocatedHkd,
    monthlyContributionHkd,
    currentYear,
    yearsRemaining: maxYears,
    annualRatePct: conservativeRate,
  });

  const optimisticSeries = projectSeries({
    startAmountHkd: currentAllocatedHkd,
    monthlyContributionHkd,
    currentYear,
    yearsRemaining: maxYears,
    annualRatePct: optimisticRate,
  });

  const timeline: GoalTimelinePoint[] = [];
  for (let i = 0; i <= scenarioYears; i++) {
    timeline.push({
      year: currentYear + i,
      baselineValueHkd: baselineSeries[i] ?? baselineSeries[baselineSeries.length - 1],
      scenarioValueHkd: scenarioBaseSeries[i],
      conservativeHkd: conservativeSeries[i],
      optimisticHkd: optimisticSeries[i],
      targetAmountHkd,
    });
  }

  const baselineProjectedHkd = baselineSeries[baseYears] ?? baselineSeries[baselineSeries.length - 1];
  const projectedBaseHkd = scenarioBaseSeries[scenarioYears];
  const projectedConservativeHkd = conservativeSeries[scenarioYears];
  const projectedOptimisticHkd = optimisticSeries[scenarioYears];

  const fundedRatioPct = Math.min(
    200,
    Math.round((projectedBaseHkd / Math.max(1, targetAmountHkd)) * 100),
  );
  const fundingGapHkd = Math.max(0, targetAmountHkd - projectedBaseHkd);
  const additionalMonthlyNeededHkd = requiredAdditionalMonthly(
    fundingGapHkd,
    scenarioYears,
    netRealReturnPct,
  );

  const status: GoalTrackStatus =
    fundedRatioPct >= 95
      ? 'On Track'
      : fundedRatioPct >= 75
      ? 'Needs Attention'
      : 'Off Track';

  const driverSummary =
    status === 'On Track'
      ? `Your ${goal.title} plan is within target range by ${targetYear} under current funding and ${netRealReturnPct.toFixed(1)}% real growth assumptions.`
      : monthlyContributionHkd === 0
      ? `Your ${goal.title} plan is currently below target (${fundedRatioPct}% funded) because HK$0/month in recurring contributions is scheduled.`
      : `Your ${goal.title} plan is currently below target (${fundedRatioPct}% funded by ${targetYear}); adding ~HK$${additionalMonthlyNeededHkd.toLocaleString('en-US')}/mo or extending the horizon closes the projected gap.`;

  return {
    goalId: goal.id,
    title: goal.title,
    category,
    targetYear,
    yearsRemaining: scenarioYears,
    targetAmountHkd,
    currentAllocatedHkd,
    monthlyContributionHkd,
    isPartial,
    partialNotice,
    status,
    fundedRatioPct,
    projectedBaseHkd,
    projectedConservativeHkd,
    projectedOptimisticHkd,
    fundingGapHkd,
    additionalMonthlyNeededHkd,
    driverSummary,
    assumptions: {
      grossNominalReturnPct,
      weightedFeePct,
      inflationPct,
      netRealReturnPct,
      sensitivitySpreadPct,
      methodologyNote:
        'Illustrative cash-flow projection net of weighted fees and 2.2% inflation with ±1.5% sensitivity range. Illustrative only — not a guarantee of future returns.',
    },
    timeline,
    hasScenarioOverrides,
    baselineProjectedHkd,
    scenarioDeltaHkd: projectedBaseHkd - baselineProjectedHkd,
  };
}

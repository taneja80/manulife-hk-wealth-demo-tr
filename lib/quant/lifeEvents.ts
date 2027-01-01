import type { PolicyRow } from './holisticSummary';
import {
  calculateProtection360,
  type Protection360Report,
} from './protection360';

export type LifeEventKey =
  | 'new_baby'
  | 'promotion_20'
  | 'home_purchase'
  | 'planning_retirement';

export interface LifeEventDefinition {
  key: LifeEventKey;
  icon: string;
  incomeMultiplier: number;
  addsDependant: boolean;
  extraLifeLiabilityHkd: number;
  targetGoalDeltaTitleEn: string;
  targetGoalDeltaTitleZhHk: string;
  factFindLabel: string;
  advisorAlertUrgency: 'High' | 'Medium';
}

export const LIFE_EVENT_DEFINITIONS: Record<LifeEventKey, LifeEventDefinition> = {
  new_baby: {
    key: 'new_baby',
    icon: '👶',
    incomeMultiplier: 1.0,
    addsDependant: true,
    extraLifeLiabilityHkd: 2000000,
    targetGoalDeltaTitleEn: 'New Child Education & Family Protection Buffer',
    targetGoalDeltaTitleZhHk: '新生嬰兒教育基金及家庭保障緩衝',
    factFindLabel: 'New Child Added to Household',
    advisorAlertUrgency: 'High',
  },
  promotion_20: {
    key: 'promotion_20',
    icon: '📈',
    incomeMultiplier: 1.2,
    addsDependant: false,
    extraLifeLiabilityHkd: 0,
    targetGoalDeltaTitleEn: 'Post-Promotion Income Shield & HK$60k TVC Tax Check',
    targetGoalDeltaTitleZhHk: '晉升後收入保障及每年HK$60,000 TVC扣稅檢視',
    factFindLabel: 'Career Promotion (+20% Annual Income)',
    advisorAlertUrgency: 'High',
  },
  home_purchase: {
    key: 'home_purchase',
    icon: '🏠',
    incomeMultiplier: 1.0,
    addsDependant: true,
    extraLifeLiabilityHkd: 4000000,
    targetGoalDeltaTitleEn: 'Hong Kong Property Mortgage Life Protection Shield',
    targetGoalDeltaTitleZhHk: '香港置業按揭人壽保障方案',
    factFindLabel: 'New Hong Kong Home Purchase (+HK$4M Mortgage Liability)',
    advisorAlertUrgency: 'High',
  },
  planning_retirement: {
    key: 'planning_retirement',
    icon: '🌅',
    incomeMultiplier: 1.0,
    addsDependant: false,
    extraLifeLiabilityHkd: 0,
    targetGoalDeltaTitleEn: 'Pre-Retirement Glidepath & MPF Full Portability Review',
    targetGoalDeltaTitleZhHk: '退休前穩健過渡及強積金「全自由行」檢視',
    factFindLabel: 'Actively Planning Retirement Runway & Healthcare Continuity',
    advisorAlertUrgency: 'Medium',
  },
};

export interface LifeEventSimulationResult {
  eventKey: LifeEventKey;
  beforeIncomeHkd: number;
  afterIncomeHkd: number;
  beforeHasDependants: boolean;
  afterHasDependants: boolean;
  extraLifeLiabilityHkd: number;
  beforeProtection360: Protection360Report;
  afterProtection360: Protection360Report;
  lifeShortfallDeltaHkd: number;
  ciShortfallDeltaHkd: number;
  scoreDelta: number;
  updatedHouseholdNote: string;
  badge: 'ILLUSTRATION';
}

export function simulateLifeEventImpact(params: {
  eventKey: LifeEventKey;
  currentAnnualIncomeHkd: number;
  currentHouseholdSummary?: string | null;
  policies: PolicyRow[];
  ilpAccountValueHkd?: number;
}): LifeEventSimulationResult {
  const def = LIFE_EVENT_DEFINITIONS[params.eventKey];
  const beforeIncomeHkd = Math.max(0, Number(params.currentAnnualIncomeHkd || 0));
  const afterIncomeHkd = Math.round((beforeIncomeHkd * def.incomeMultiplier) / 1000) * 1000;

  const hhLower = (params.currentHouseholdSummary || '').toLowerCase();
  const beforeHasDependants = /(married|spouse|son|daughter|child|children|toddler|baby|family)/.test(
    hhLower
  );
  const afterHasDependants = beforeHasDependants || def.addsDependant;

  const beforeProtection360 = calculateProtection360({
    annualIncomeHkd: beforeIncomeHkd,
    hasDependants: beforeHasDependants,
    policies: params.policies,
    ilpAccountValueHkd: params.ilpAccountValueHkd || 0,
  });

  const baseAfter = calculateProtection360({
    annualIncomeHkd: afterIncomeHkd,
    hasDependants: afterHasDependants,
    policies: params.policies,
    ilpAccountValueHkd: params.ilpAccountValueHkd || 0,
  });

  // For New Baby or Home Purchase, reflect extra family/mortgage life-cover obligation explicitly
  const adjustedQuadrants = baseAfter.quadrants.map((q) => {
    if (q.key !== 'life_income' || def.extraLifeLiabilityHkd <= 0) return q;
    const newBenchmark = q.illustrativeBenchmarkHkd + def.extraLifeLiabilityHkd;
    const newShortfall = Math.max(0, newBenchmark - q.currentCoverHkd);
    const newStatus: 'Covered' | 'Partial Gap' | 'Unprotected' =
      q.currentCoverHkd === 0
        ? 'Unprotected'
        : q.currentCoverHkd >= newBenchmark * 0.85
        ? 'Covered'
        : 'Partial Gap';
    return {
      ...q,
      illustrativeBenchmarkHkd: newBenchmark,
      shortfallHkd: newShortfall,
      status: newStatus,
      summary:
        newShortfall > 0
          ? `HK$${newShortfall.toLocaleString()} illustrated gap including +HK$${def.extraLifeLiabilityHkd.toLocaleString()} milestone obligation.`
          : 'Life cover meets updated milestone guideline.',
    };
  });

  const ratio = (curr: number, bench: number) =>
    Math.min(100, Math.round((curr / Math.max(1, bench)) * 100));
  const med = adjustedQuadrants.find((q) => q.key === 'medical')!;
  const ci = adjustedQuadrants.find((q) => q.key === 'critical_illness')!;
  const life = adjustedQuadrants.find((q) => q.key === 'life_income')!;
  const dis = adjustedQuadrants.find((q) => q.key === 'disability_accident')!;

  const adjustedScore = Math.round(
    ratio(med.currentCoverHkd, med.illustrativeBenchmarkHkd) * 0.3 +
      ratio(ci.currentCoverHkd, ci.illustrativeBenchmarkHkd) * 0.3 +
      ratio(life.currentCoverHkd, life.illustrativeBenchmarkHkd) * 0.3 +
      ratio(dis.currentCoverHkd, dis.illustrativeBenchmarkHkd) * 0.1
  );

  const afterProtection360: Protection360Report = {
    ...baseAfter,
    overallScore: adjustedScore,
    quadrants: adjustedQuadrants,
    headlineNudge: `After "${def.factFindLabel}", Protection 360° score shifts from ${beforeProtection360.overallScore} to ${adjustedScore}/100 (Illustration).`,
    whyAmISeeingThis: {
      ruleName: `Journey J3 Life-Event Protection Re-Check (${def.factFindLabel})`,
      dataUsed: [
        `Updated Annual Income: HK$${afterIncomeHkd.toLocaleString()}`,
        `Dependants: ${afterHasDependants ? 'Yes' : 'No'}`,
        ...(def.extraLifeLiabilityHkd > 0
          ? [`Milestone Life Obligation Buffer: +HK$${def.extraLifeLiabilityHkd.toLocaleString()}`]
          : []),
        `Linked Life & Health Policies (${params.policies.length})`,
      ],
      excludedNotice:
        'Excluded: Private health claims, diagnoses, and medical history are never used.',
      disclaimer:
        'Illustration only — coverage is never summed with managed wealth AUM and is not underwriting approval.',
    },
  };

  const beforeLifeShortfall =
    beforeProtection360.quadrants.find((q) => q.key === 'life_income')?.shortfallHkd || 0;
  const afterLifeShortfall = life.shortfallHkd;
  const beforeCiShortfall =
    beforeProtection360.quadrants.find((q) => q.key === 'critical_illness')?.shortfallHkd || 0;
  const afterCiShortfall = ci.shortfallHkd;

  const baseHh = (params.currentHouseholdSummary || 'Hong Kong Household').trim();
  const suffix =
    params.eventKey === 'new_baby'
      ? 'New baby milestone reported'
      : params.eventKey === 'home_purchase'
      ? 'New HK home mortgage reported'
      : params.eventKey === 'promotion_20'
      ? '+20% promotion income updated'
      : 'Retirement glidepath planning active';
  const updatedHouseholdNote = baseHh.includes(suffix) ? baseHh : `${baseHh} · ${suffix}`;

  return {
    eventKey: params.eventKey,
    beforeIncomeHkd,
    afterIncomeHkd,
    beforeHasDependants,
    afterHasDependants,
    extraLifeLiabilityHkd: def.extraLifeLiabilityHkd,
    beforeProtection360,
    afterProtection360,
    lifeShortfallDeltaHkd: Math.max(0, afterLifeShortfall - beforeLifeShortfall),
    ciShortfallDeltaHkd: Math.max(0, afterCiShortfall - beforeCiShortfall),
    scoreDelta: adjustedScore - beforeProtection360.overallScore,
    updatedHouseholdNote,
    badge: 'ILLUSTRATION',
  };
}

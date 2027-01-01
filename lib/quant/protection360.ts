import type { PolicyRow } from './holisticSummary';

export interface ExplainableRule {
  ruleName: string;
  dataUsed: string[];
  excludedNotice: string;
  disclaimer: string;
}

export interface ProtectionQuadrant {
  key: 'medical' | 'critical_illness' | 'life_income' | 'disability_accident';
  label: string;
  status: 'Covered' | 'Partial Gap' | 'Unprotected';
  currentCoverHkd: number;
  illustrativeBenchmarkHkd: number;
  shortfallHkd: number;
  summary: string;
}

export interface Protection360Report {
  badge: 'ILLUSTRATION';
  overallScore: number; // 0-100
  headlineNudge: string;
  quadrants: ProtectionQuadrant[];
  whyAmISeeingThis: ExplainableRule;
}

export function calculateProtection360(params: {
  annualIncomeHkd: number;
  hasDependants: boolean;
  policies: PolicyRow[];
  ilpAccountValueHkd?: number;
}): Protection360Report {
  const { annualIncomeHkd, hasDependants, policies, ilpAccountValueHkd = 0 } = params;
  const income = Math.max(300000, Number(annualIncomeHkd || 0));

  // Benchmarks (Illustrative HK advisory guidelines)
  const medicalBenchmark = 850000; // HK private hospital major procedure benchmark
  const ciBenchmark = Math.round(income * 3); // 3x annual income for recovery
  const lifeBenchmark = Math.round(income * (hasDependants ? 5 : 2)); // 5x with dependants
  const disabilityBenchmark = Math.round(income * 2);

  const activePolicies = policies.filter((p) => p.status !== 'Lapsed');

  const medicalCover = activePolicies
    .filter((p) => p.policy_type === 'VHIS')
    .reduce((m, p) => Math.max(m, Number(p.sum_assured_hkd || 0)), 0);

  const ciCover = activePolicies
    .filter((p) => p.policy_type === 'Critical Illness')
    .reduce((s, p) => s + Number(p.sum_assured_hkd || 0), 0);

  const lifeCover =
    activePolicies
      .filter((p) => p.policy_type === 'Whole Life' || p.policy_type === 'Term Life')
      .reduce((s, p) => s + Number(p.sum_assured_hkd || 0), 0) +
    Math.round(Number(ilpAccountValueHkd || 0) * 1.05);

  const disabilityCover = activePolicies
    .filter((p) => {
      const name = (p.plan_name || '').toLowerCase();
      return name.includes('disability') || name.includes('accident');
    })
    .reduce((s, p) => s + Number(p.sum_assured_hkd || 0), 0);

  const ratioScore = (curr: number, bench: number) => Math.min(100, Math.round((curr / Math.max(1, bench)) * 100));
  const toStatus = (curr: number, bench: number): 'Covered' | 'Partial Gap' | 'Unprotected' => {
    if (curr === 0) return 'Unprotected';
    if (curr >= bench * 0.85) return 'Covered';
    return 'Partial Gap';
  };

  const quadrants: ProtectionQuadrant[] = [
    {
      key: 'medical',
      label: 'Medical / VHIS Shield',
      status: toStatus(medicalCover, medicalBenchmark),
      currentCoverHkd: medicalCover,
      illustrativeBenchmarkHkd: medicalBenchmark,
      shortfallHkd: Math.max(0, medicalBenchmark - medicalCover),
      summary:
        medicalCover >= medicalBenchmark
          ? `VHIS limit (HK$${medicalCover.toLocaleString()}) covers HK private-hospital benchmark.`
          : medicalCover > 0
          ? `Existing HK$${medicalCover.toLocaleString()} limit may leave private-hospital sub-limit exposure.`
          : 'No standalone VHIS / medical policy linked.',
    },
    {
      key: 'critical_illness',
      label: 'Critical Illness (3x Income)',
      status: toStatus(ciCover, ciBenchmark),
      currentCoverHkd: ciCover,
      illustrativeBenchmarkHkd: ciBenchmark,
      shortfallHkd: Math.max(0, ciBenchmark - ciCover),
      summary:
        ciCover >= ciBenchmark * 0.85
          ? 'Critical illness cover aligns with 3x annual income recovery guideline.'
          : `HK$${Math.max(0, ciBenchmark - ciCover).toLocaleString()} illustrated gap vs. 3x income recovery buffer.`,
    },
    {
      key: 'life_income',
      label: 'Life / Family Income Shield',
      status: toStatus(lifeCover, lifeBenchmark),
      currentCoverHkd: lifeCover,
      illustrativeBenchmarkHkd: lifeBenchmark,
      shortfallHkd: Math.max(0, lifeBenchmark - lifeCover),
      summary:
        lifeCover >= lifeBenchmark * 0.85
          ? 'Life protection covers illustrated family income-replacement guideline.'
          : `HK$${Math.max(0, lifeBenchmark - lifeCover).toLocaleString()} illustrated gap for family obligations.`,
    },
    {
      key: 'disability_accident',
      label: 'Disability / Income Continuity',
      status: toStatus(disabilityCover, disabilityBenchmark),
      currentCoverHkd: disabilityCover,
      illustrativeBenchmarkHkd: disabilityBenchmark,
      shortfallHkd: Math.max(0, disabilityBenchmark - disabilityCover),
      summary:
        disabilityCover > 0
          ? 'Dedicated disability/accident benefit detected.'
          : 'No standalone disability income rider linked — review employer cover during annual review.',
    },
  ];

  const overallScore = Math.round(
    ratioScore(medicalCover, medicalBenchmark) * 0.3 +
      ratioScore(ciCover, ciBenchmark) * 0.3 +
      ratioScore(lifeCover, lifeBenchmark) * 0.3 +
      ratioScore(disabilityCover, disabilityBenchmark) * 0.1
  );

  const gaps = quadrants.filter((q) => q.status !== 'Covered').map((q) => q.label);
  const headlineNudge =
    gaps.length === 0
      ? 'All 4 protection quadrants meet illustrative Hong Kong guidelines.'
      : `Protection 360° check flagged gaps in: ${gaps.slice(0, 2).join(' & ')}.`;

  return {
    badge: 'ILLUSTRATION',
    overallScore,
    headlineNudge,
    quadrants,
    whyAmISeeingThis: {
      ruleName: 'Protection 360° Needs Benchmark',
      dataUsed: [
        `Annual Income: HK$${income.toLocaleString()}`,
        `Dependants Present: ${hasDependants ? 'Yes' : 'No'}`,
        `Linked Life & Health Policy Sum Assured (${activePolicies.length} policies)`,
      ],
      excludedNotice: 'Excluded: Private health claims, diagnoses, and medical history are never used.',
      disclaimer: 'Illustration only — not personal advice or underwriting approval.',
    },
  };
}

export type PillarKey = 'life' | 'health' | 'ilp' | 'mpf' | 'investment';

export interface ConsentRecord {
  pillar: PillarKey;
  shared_with_advisor: boolean;
  purpose?: string;
  expires_at?: string;
  access_requested_at?: string | null;
}

export interface HoldingRow {
  category: string;
  product_name: string;
  market_value_hkd: number;
  cost_basis_hkd: number;
  annual_fee_pct: number;
  asset_class: string;
  pillar?: string | null;
  source_system?: string | null;
  as_of_at?: string | null;
  future_premium_allocation_pct?: number | null;
}

export interface PolicyRow {
  policy_type: string;
  plan_name: string;
  sum_assured_hkd: number;
  annual_premium_hkd: number;
  status?: string;
  tax_deductible?: boolean;
  covered_person?: string;
  pillar?: string | null;
  source_system?: string | null;
  as_of_at?: string | null;
  payment_mode?: string | null;
}

export interface PillarCardSummary {
  key: 'protection' | 'ilp' | 'retirement' | 'investment';
  title: string;
  badge: 'FACT';
  sourceSystem: string;
  asOf: string;
  sharingState: 'Shared' | 'Not Shared by Client' | 'Unlinked' | 'Partial';
  liquidityNote: string;
  primaryMetricLabel: string;
  primaryMetricValueHkd: number | null;
  secondaryDetail: string;
  itemCount: number;
}

export interface HolisticFinancialSummary {
  // Two-Headline Bar (NEVER summed together into one "Net Worth")
  managedWealthAum: {
    totalConsentedAumHkd: number;
    liquidInvestmentsHkd: number;
    policyWrappedIlpHkd: number;
    preservedRetirementMpfHkd: number;
    excludedPillars: PillarKey[];
    disclaimer: string;
  };
  protectionCoverage: {
    lifeSumAssuredHkd: number; // Includes Whole/Term Life + 105% ILP death benefit proxy
    criticalIllnessSumAssuredHkd: number;
    medicalAnnualLimitHkd: number;
    medicalTierLabel: string;
    ilpDeathBenefitIncludedHkd: number;
    excludedPillars: PillarKey[];
  };
  pillars: PillarCardSummary[];
}

export function inferHoldingPillar(h: HoldingRow): 'ilp' | 'mpf' | 'investment' | 'life' {
  // Category is authoritative for well-known product lines (avoids bad backfills
  // that stamped MPF rows with pillar='investment').
  if (h.category === 'ILAS') return 'ilp';
  if (h.category === 'MPF') return 'mpf';
  if (h.category === 'Endowment') return 'life';
  if (h.pillar === 'ilp' || h.pillar === 'mpf' || h.pillar === 'investment' || h.pillar === 'life') {
    return h.pillar;
  }
  return 'investment';
}

export function inferPolicyPillar(p: PolicyRow): 'life' | 'health' {
  if (p.policy_type === 'VHIS' || p.pillar === 'health') return 'health';
  return 'life';
}

export function buildHolisticSummary(params: {
  holdings: HoldingRow[];
  policies: PolicyRow[];
  consents: ConsentRecord[];
  surface: 'client' | 'advisor' | 'co_browse';
  hasOpenHealthRequest?: boolean;
}): HolisticFinancialSummary {
  const { holdings, policies, consents, surface, hasOpenHealthRequest = false } = params;

  const isShared = (pillar: PillarKey): boolean => {
    if (surface === 'client') return true; // Client always sees own data
    const rec = consents.find((c) => c.pillar === pillar);
    return rec ? rec.shared_with_advisor : true;
  };

  const lifeAllowed = isShared('life');
  const healthAllowed = isShared('health');
  const ilpAllowed = isShared('ilp');
  const mpfAllowed = isShared('mpf');
  const invAllowed = isShared('investment');

  const ilpHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'ilp');
  const mpfHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'mpf');
  const invHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'investment');

  const lifePolicies = policies.filter((p) => inferPolicyPillar(p) === 'life');
  const healthPolicies = policies.filter((p) => inferPolicyPillar(p) === 'health');

  const ilpVal = ilpAllowed ? ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0) : 0;
  const mpfVal = mpfAllowed ? mpfHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0) : 0;
  const invVal = invAllowed ? invHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0) : 0;

  // HK IA GL15/GL26: ILP carries minimum 105% account value death benefit
  const ilpDeathBenefit = ilpVal > 0 ? Math.round(ilpVal * 1.05) : 0;

  const baseLifeSum = lifeAllowed
    ? lifePolicies
        .filter((p) => p.policy_type === 'Whole Life' || p.policy_type === 'Term Life')
        .reduce((s, p) => s + Number(p.sum_assured_hkd), 0)
    : 0;

  const ciSum = lifeAllowed
    ? lifePolicies
        .filter((p) => p.policy_type === 'Critical Illness')
        .reduce((s, p) => s + Number(p.sum_assured_hkd), 0)
    : 0;

  const medicalLimit = healthAllowed
    ? healthPolicies.reduce((s, p) => Math.max(s, Number(p.sum_assured_hkd)), 0)
    : 0;

  const medicalPlan = healthAllowed && healthPolicies[0] ? healthPolicies[0].plan_name : 'No active VHIS linked';

  const excludedWealth: PillarKey[] = [];
  if (!ilpAllowed) excludedWealth.push('ilp');
  if (!mpfAllowed) excludedWealth.push('mpf');
  if (!invAllowed) excludedWealth.push('investment');

  const excludedProt: PillarKey[] = [];
  if (!lifeAllowed) excludedProt.push('life');
  if (!healthAllowed) excludedProt.push('health');

  const nowIso = new Date().toISOString();

  const pillars: PillarCardSummary[] = [
    {
      key: 'protection',
      title: 'Protection (Life & Health)',
      badge: 'FACT',
      sourceSystem: 'LifeCo Policy Admin · Health',
      asOf: policies[0]?.as_of_at || nowIso,
      sharingState: !lifeAllowed && !healthAllowed ? 'Not Shared by Client' : !lifeAllowed || !healthAllowed ? 'Partial' : 'Shared',
      liquidityNote: 'Insurance cover — not liquid cash. Medical claims stay private.',
      primaryMetricLabel: 'Life & CI Sum Assured',
      primaryMetricValueHkd: lifeAllowed ? baseLifeSum + ciSum + ilpDeathBenefit : null,
      secondaryDetail: healthAllowed
        ? `${medicalPlan}${hasOpenHealthRequest ? ' · Health service request open' : ''}`
        : 'Health coverage not shared',
      itemCount: (lifeAllowed ? lifePolicies.length : 0) + (healthAllowed ? healthPolicies.length : 0),
    },
    {
      key: 'ilp',
      title: 'Investment-Linked (ILP)',
      badge: 'FACT',
      sourceSystem: ilpHoldings[0]?.source_system || 'LifeCo ILAS Policy Admin',
      asOf: ilpHoldings[0]?.as_of_at || nowIso,
      sharingState: !ilpAllowed ? 'Not Shared by Client' : ilpHoldings.length === 0 ? 'Unlinked' : 'Shared',
      liquidityNote: 'Policy-wrapped notional units (surrender charges may apply; 105% death benefit).',
      primaryMetricLabel: 'Policy Account Value',
      primaryMetricValueHkd: ilpAllowed ? (ilpHoldings.length > 0 ? ilpVal : null) : null,
      secondaryDetail: ilpAllowed
        ? ilpHoldings.length > 0
          ? `${ilpHoldings.length} underlying funds · Dual view: holdings vs. future premiums`
          : 'No ILP policy linked'
        : 'Excluded from plan & AI context',
      itemCount: ilpAllowed ? ilpHoldings.length : 0,
    },
    {
      key: 'retirement',
      title: 'Retirement (MPF & TVC)',
      badge: 'FACT',
      sourceSystem: mpfHoldings[0]?.source_system || 'HK Retirement / eMPF',
      asOf: mpfHoldings[0]?.as_of_at || nowIso,
      sharingState: !mpfAllowed ? 'Not Shared by Client' : mpfHoldings.length === 0 ? 'Unlinked' : 'Shared',
      liquidityNote: 'Preserved until age 65 (statutory MPF). Actions execute via eMPF.',
      primaryMetricLabel: 'MPF & TVC Balance',
      primaryMetricValueHkd: mpfAllowed ? (mpfHoldings.length > 0 ? mpfVal : null) : null,
      secondaryDetail: mpfAllowed
        ? mpfHoldings.length > 1
          ? `${mpfHoldings.length} MPF accounts detected (consolidation check available)`
          : mpfHoldings.length === 1
          ? '1 MPF account linked'
          : 'No MPF account linked'
        : 'Not shared by client — standalone eMPF access unaffected',
      itemCount: mpfAllowed ? mpfHoldings.length : 0,
    },
    {
      key: 'investment',
      title: 'Investments (iFUNDS)',
      badge: 'FACT',
      sourceSystem: invHoldings[0]?.source_system || 'GWAM iFUNDS / InvestChoice',
      asOf: invHoldings[0]?.as_of_at || nowIso,
      sharingState: !invAllowed ? 'Not Shared by Client' : invHoldings.length === 0 ? 'Unlinked' : 'Shared',
      liquidityNote: 'Liquid mutual funds, ETFs & reserves (T+2 to T+4 settlement).',
      primaryMetricLabel: 'Invested Portfolio Value',
      primaryMetricValueHkd: invAllowed ? (invHoldings.length > 0 ? invVal : null) : null,
      secondaryDetail: invAllowed
        ? invHoldings.length > 0
          ? `${invHoldings.length} investment holdings`
          : 'No fund holdings linked yet'
        : 'Excluded from plan & AI context',
      itemCount: invAllowed ? invHoldings.length : 0,
    },
  ];

  return {
    managedWealthAum: {
      totalConsentedAumHkd: invVal + ilpVal + mpfVal,
      liquidInvestmentsHkd: invVal,
      policyWrappedIlpHkd: ilpVal,
      preservedRetirementMpfHkd: mpfVal,
      excludedPillars: excludedWealth,
      disclaimer:
        excludedWealth.length > 0
          ? `Includes consented wealth pillars only (excludes: ${excludedWealth.join(', ').toUpperCase()}). Protection coverage is shown separately.`
          : 'Wealth & retirement assets segmented by liquidity. Life/Health insurance coverage is never added to AUM.',
    },
    protectionCoverage: {
      lifeSumAssuredHkd: baseLifeSum + ilpDeathBenefit,
      criticalIllnessSumAssuredHkd: ciSum,
      medicalAnnualLimitHkd: medicalLimit,
      medicalTierLabel: medicalPlan,
      ilpDeathBenefitIncludedHkd: ilpDeathBenefit,
      excludedPillars: excludedProt,
    },
    pillars,
  };
}

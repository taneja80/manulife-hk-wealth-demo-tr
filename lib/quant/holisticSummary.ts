export type PillarKey = 'life' | 'health' | 'ilp' | 'mpf' | 'investment';

export interface ConsentRecord {
  pillar: PillarKey;
  shared_with_advisor: boolean;
  purpose?: string;
  expires_at?: string | null;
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

export type FreshnessStatus = 'known' | 'mixed' | 'unknown' | 'stale';

export interface FreshnessMeta {
  asOf: string | null;
  earliestAsOf: string | null;
  status: FreshnessStatus;
  label: string;
}

export interface ReconciledAumBreakdown {
  totalAumHkd: number;
  liquidInvestmentsHkd: number;
  policyWrappedIlpHkd: number;
  preservedRetirementMpfHkd: number;
  endowmentSavingsHkd: number;
}

export interface PillarCardSummary {
  key: 'protection' | 'ilp' | 'retirement' | 'investment';
  title: string;
  badge: 'FACT';
  sourceSystem: string;
  asOf: string | null;
  freshness: FreshnessMeta;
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
    endowmentSavingsHkd: number;
    excludedPillars: PillarKey[];
    freshness: FreshnessMeta;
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

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const STALE_THRESHOLD_MS = 7 * ONE_DAY_MS;

function formatShortHkDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleDateString('en-HK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Fail-closed, expiry-aware consent evaluator.
 * Client surface always sees its own holdings/policies; advisor & co_browse require an
 * explicit active consent record (`shared_with_advisor === true` and not expired).
 */
export function isConsentActive(
  consents: ConsentRecord[],
  pillar: PillarKey,
  surface: 'client' | 'advisor' | 'co_browse',
  nowMs: number = Date.now(),
): boolean {
  if (surface === 'client') return true;
  const rec = consents.find((c) => c.pillar === pillar);
  if (!rec || !rec.shared_with_advisor) return false;
  if (rec.expires_at) {
    const exp = new Date(rec.expires_at).getTime();
    if (!Number.isFinite(exp) || exp <= nowMs) return false;
  }
  return true;
}

/**
 * Summarizes valuation timestamp provenance honestly without ever fabricating a live timestamp.
 */
export function summarizeFreshness(
  timestamps: Array<string | null | undefined>,
  nowMs: number = Date.now(),
  emptyLabel = 'No linked valuation',
): FreshnessMeta {
  if (timestamps.length === 0) {
    return { asOf: null, earliestAsOf: null, status: 'unknown', label: emptyLabel };
  }

  const parsed = timestamps
    .map((ts) => {
      if (!ts) return null;
      const ms = new Date(ts).getTime();
      return Number.isFinite(ms) ? { ms, iso: new Date(ms).toISOString() } : null;
    })
    .filter((entry): entry is { ms: number; iso: string } => entry !== null);

  if (parsed.length === 0) {
    return { asOf: null, earliestAsOf: null, status: 'unknown', label: 'Valuation date unknown' };
  }

  parsed.sort((a, b) => a.ms - b.ms);
  const earliest = parsed[0];
  const latest = parsed[parsed.length - 1];

  if (parsed.length < timestamps.length) {
    return {
      asOf: latest.iso,
      earliestAsOf: earliest.iso,
      status: 'mixed',
      label: `Mixed / partial dates (latest ${formatShortHkDate(latest.iso)})`,
    };
  }

  if (latest.ms - earliest.ms > ONE_DAY_MS) {
    return {
      asOf: latest.iso,
      earliestAsOf: earliest.iso,
      status: 'mixed',
      label: `Mixed dates (${formatShortHkDate(earliest.iso)} – ${formatShortHkDate(latest.iso)})`,
    };
  }

  if (nowMs - earliest.ms > STALE_THRESHOLD_MS) {
    return {
      asOf: latest.iso,
      earliestAsOf: earliest.iso,
      status: 'stale',
      label: `Stale · As of ${formatShortHkDate(latest.iso)}`,
    };
  }

  return {
    asOf: latest.iso,
    earliestAsOf: earliest.iso,
    status: 'known',
    label: `As of ${formatShortHkDate(latest.iso)}`,
  };
}

/**
 * Single source of truth for reconciling total wealth AUM across holdings pillars.
 */
export function calculateReconciledAum(holdings: HoldingRow[]): ReconciledAumBreakdown {
  let liquidInvestmentsHkd = 0;
  let policyWrappedIlpHkd = 0;
  let preservedRetirementMpfHkd = 0;
  let endowmentSavingsHkd = 0;

  for (const h of holdings) {
    const val = Number(h.market_value_hkd || 0);
    const pillar = inferHoldingPillar(h);
    if (pillar === 'ilp') policyWrappedIlpHkd += val;
    else if (pillar === 'mpf') preservedRetirementMpfHkd += val;
    else if (pillar === 'life') endowmentSavingsHkd += val;
    else liquidInvestmentsHkd += val;
  }

  return {
    totalAumHkd:
      liquidInvestmentsHkd +
      policyWrappedIlpHkd +
      preservedRetirementMpfHkd +
      endowmentSavingsHkd,
    liquidInvestmentsHkd,
    policyWrappedIlpHkd,
    preservedRetirementMpfHkd,
    endowmentSavingsHkd,
  };
}

/**
 * Computes a dynamic "No Change" baseline from the client's actual consented holdings
 * (preferring ILP holdings where present, otherwise all consented wealth holdings).
 */
export function computeNoChangeBaseline(holdings: HoldingRow[]): {
  currentAsiaConcentrationPct: number;
  currentWeightedTerPct: number;
  proposedAsiaConcentrationPct: number;
  proposedTerPct: number;
} {
  const ilpHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'ilp');
  const scope = ilpHoldings.length > 0 ? ilpHoldings : holdings;
  const total = scope.reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  if (total <= 0) {
    return {
      currentAsiaConcentrationPct: 0,
      currentWeightedTerPct: 0,
      proposedAsiaConcentrationPct: 10,
      proposedTerPct: 1.38,
    };
  }
  const asiaVal = scope
    .filter((h) => h.asset_class === 'HK/China Equity')
    .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  const weightedTer = scope.reduce(
    (s, h) => s + (Number(h.market_value_hkd || 0) / total) * Number(h.annual_fee_pct || 0),
    0,
  );
  return {
    currentAsiaConcentrationPct: Math.round((asiaVal / total) * 100),
    currentWeightedTerPct: Number(weightedTer.toFixed(2)),
    proposedAsiaConcentrationPct: 10,
    proposedTerPct: 1.38,
  };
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
  nowMs?: number;
}): HolisticFinancialSummary {
  const {
    holdings,
    policies,
    consents,
    surface,
    hasOpenHealthRequest = false,
    nowMs = Date.now(),
  } = params;

  const lifeAllowed = isConsentActive(consents, 'life', surface, nowMs);
  const healthAllowed = isConsentActive(consents, 'health', surface, nowMs);
  const ilpAllowed = isConsentActive(consents, 'ilp', surface, nowMs);
  const mpfAllowed = isConsentActive(consents, 'mpf', surface, nowMs);
  const invAllowed = isConsentActive(consents, 'investment', surface, nowMs);

  const ilpHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'ilp');
  const mpfHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'mpf');
  const invHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'investment');
  const endowmentHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'life');

  const lifePolicies = policies.filter((p) => inferPolicyPillar(p) === 'life');
  const healthPolicies = policies.filter((p) => inferPolicyPillar(p) === 'health');

  const ilpVal = ilpAllowed ? ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0) : 0;
  const mpfVal = mpfAllowed ? mpfHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0) : 0;
  const invVal = invAllowed ? invHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0) : 0;
  const endowmentVal = lifeAllowed
    ? endowmentHoldings.reduce((s, h) => s + Number(h.market_value_hkd), 0)
    : 0;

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
  if (!lifeAllowed) excludedWealth.push('life');

  const excludedProt: PillarKey[] = [];
  if (!lifeAllowed) excludedProt.push('life');
  if (!healthAllowed) excludedProt.push('health');

  const notSharedFreshness: FreshnessMeta = {
    asOf: null,
    earliestAsOf: null,
    status: 'unknown',
    label: 'Not shared by client',
  };

  const protFreshness =
    !lifeAllowed && !healthAllowed
      ? notSharedFreshness
      : summarizeFreshness(
          [
            ...(lifeAllowed ? lifePolicies.map((p) => p.as_of_at) : []),
            ...(healthAllowed ? healthPolicies.map((p) => p.as_of_at) : []),
            ...(lifeAllowed ? endowmentHoldings.map((h) => h.as_of_at) : []),
          ],
          nowMs,
          'No linked policy valuation',
        );

  const ilpFreshness = !ilpAllowed
    ? notSharedFreshness
    : summarizeFreshness(ilpHoldings.map((h) => h.as_of_at), nowMs, 'No ILP policy linked');

  const mpfFreshness = !mpfAllowed
    ? notSharedFreshness
    : summarizeFreshness(mpfHoldings.map((h) => h.as_of_at), nowMs, 'No MPF account linked');

  const invFreshness = !invAllowed
    ? notSharedFreshness
    : summarizeFreshness(invHoldings.map((h) => h.as_of_at), nowMs, 'No fund holdings linked');

  const wealthFreshness = summarizeFreshness(
    [
      ...(invAllowed ? invHoldings.map((h) => h.as_of_at) : []),
      ...(ilpAllowed ? ilpHoldings.map((h) => h.as_of_at) : []),
      ...(mpfAllowed ? mpfHoldings.map((h) => h.as_of_at) : []),
      ...(lifeAllowed ? endowmentHoldings.map((h) => h.as_of_at) : []),
    ],
    nowMs,
    'No linked valuation',
  );

  const pillars: PillarCardSummary[] = [
    {
      key: 'protection',
      title: 'Protection (Life & Health)',
      badge: 'FACT',
      sourceSystem: 'LifeCo Policy Admin · Health',
      asOf: protFreshness.asOf,
      freshness: protFreshness,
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
      sourceSystem: ilpAllowed
        ? ilpHoldings[0]?.source_system || 'LifeCo ILAS Policy Admin'
        : 'LifeCo ILAS Policy Admin',
      asOf: ilpFreshness.asOf,
      freshness: ilpFreshness,
      sharingState: !ilpAllowed ? 'Not Shared by Client' : ilpHoldings.length === 0 ? 'Unlinked' : 'Shared',
      liquidityNote: 'Policy-wrapped indicative units (surrender charges may apply; 105% death benefit).',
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
      sourceSystem: mpfAllowed
        ? mpfHoldings[0]?.source_system || 'HK Retirement / eMPF'
        : 'HK Retirement / eMPF',
      asOf: mpfFreshness.asOf,
      freshness: mpfFreshness,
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
      sourceSystem: invAllowed
        ? invHoldings[0]?.source_system || 'GWAM iFUNDS / InvestChoice'
        : 'GWAM iFUNDS / InvestChoice',
      asOf: invFreshness.asOf,
      freshness: invFreshness,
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
      totalConsentedAumHkd: invVal + ilpVal + mpfVal + endowmentVal,
      liquidInvestmentsHkd: invVal,
      policyWrappedIlpHkd: ilpVal,
      preservedRetirementMpfHkd: mpfVal,
      endowmentSavingsHkd: endowmentVal,
      excludedPillars: excludedWealth,
      freshness: wealthFreshness,
      disclaimer:
        excludedWealth.length > 0
          ? `Includes consented Manulife-linked wealth only (excludes: ${excludedWealth.join(', ').toUpperCase()}). External assets & insurance sum assured are excluded.`
          : 'Manulife-linked consented wealth segmented by liquidity. External assets & insurance sum assured are excluded.',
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

import type { HoldingRow, PolicyRow, ConsentRecord } from './holisticSummary';
import { inferHoldingPillar, isConsentActive } from './holisticSummary';

export type PriorityFilterTag =
  | 'ready_to_close'
  | 'mpf_consent_needed'
  | 'maturing_policy'
  | 'premium_step_up'
  | 'pre_retirement'
  | 'zero_protection'
  | 'underwater'
  | 'ilp_concentration'
  | 'risk_expired'
  | 'warm_handoff';

export interface ClosingPriorityAssessment {
  score: number; // 0 - 100 well-spread score (never flat 55)
  tier: 'Immediate Close' | 'High Priority' | 'Active Nurture';
  opportunityValueHkd: number;
  opportunityLabel: string;
  primaryTrigger: string;
  secondaryReason: string;
  readinessStatus: 'Ready to Close Today' | '1 Blocker: 2-Min Risk Renewal' | 'Consent Needed';
  isReadyToClose: boolean;
  recommendedFastTrackAction: string;
  recommendedModelCode?: string;
  filterTags: PriorityFilterTag[];
  scoreBreakdown: {
    eventUrgency: number; // max 35
    opportunitySize: number; // max 25
    digitalIntent: number; // max 20
    closeReadiness: number; // max 20
  };
}

export interface PriorityClientInput {
  id: string;
  full_name: string;
  age: number;
  annual_income_hkd: number;
  risk_profile: string;
  digital_intent_score?: number | null;
  days_since_last_contact?: number | null;
  holdings: HoldingRow[];
  policies: PolicyRow[];
  consents?: ConsentRecord[];
  riskProfileExpiresAt?: string | null;
  hasWarmHandoff?: boolean;
  hasExternalPolicyScan?: boolean;
}

export function calculateClosingPriority(client: PriorityClientInput): ClosingPriorityAssessment {
  const holdings = client.holdings || [];
  const policies = client.policies || [];
  const consents = client.consents || [];

  const totalAum = holdings.reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  const totalCost = holdings.reduce((s, h) => s + Number(h.cost_basis_hkd || 0), 0);
  const drawdownPct = totalCost > 0 ? ((totalAum - totalCost) / totalCost) * 100 : 0;

  const ilpHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'ilp');
  const ilpTotal = ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  const ilpAsia = ilpHoldings
    .filter((h) => h.asset_class === 'HK/China Equity')
    .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  const ilpAsiaPct = ilpTotal > 0 ? Math.round((ilpAsia / ilpTotal) * 100) : 0;

  const mpfHoldings = holdings.filter((h) => inferHoldingPillar(h) === 'mpf');
  const mpfTotal = mpfHoldings.reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  const mpfEquity = mpfHoldings
    .filter((h) => (h.asset_class || '').toLowerCase().includes('equity'))
    .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
  const mpfEquityPct = mpfTotal > 0 ? Math.round((mpfEquity / mpfTotal) * 100) : 0;

  const hasMaturingPolicy =
    holdings.some((h) => /matur/i.test(h.product_name || '')) ||
    policies.some((p) => /matur/i.test(p.plan_name || ''));
  const maturingValue = holdings
    .filter((h) => /matur/i.test(h.product_name || ''))
    .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);

  const hasPremiumStepUp = policies.some((p) => /step-up|jumps|renewable term/i.test(p.plan_name || ''));
  const isPreRetirement = client.age >= 57 && (mpfEquityPct >= 45 || ilpAsiaPct >= 50 || drawdownPct <= -8);
  const protectionConsented =
    consents.length === 0 ||
    isConsentActive(consents, 'life', 'advisor') ||
    isConsentActive(consents, 'health', 'advisor');
  const hasZeroManulifeProtection = protectionConsented && policies.length === 0 && totalAum > 0;
  const isUnderwater = drawdownPct <= -10;
  const hasIlpConcentration = ilpAsiaPct >= 55;

  const riskExpired = Boolean(
    client.riskProfileExpiresAt && new Date(client.riskProfileExpiresAt).getTime() < Date.now()
  );
  const hasMpfUnshared = consents.length > 0 && !isConsentActive(consents, 'mpf', 'advisor');
  const hasUnsharedWealth =
    consents.length > 0 &&
    (['mpf', 'ilp', 'investment'] as const).some((p) => !isConsentActive(consents, p, 'advisor'));

  const filterTags: PriorityFilterTag[] = [];
  if (hasMaturingPolicy) filterTags.push('maturing_policy');
  if (hasPremiumStepUp) filterTags.push('premium_step_up');
  if (isPreRetirement) filterTags.push('pre_retirement');
  if (hasZeroManulifeProtection) filterTags.push('zero_protection');
  if (isUnderwater) filterTags.push('underwater');
  if (hasIlpConcentration) filterTags.push('ilp_concentration');
  if (riskExpired) filterTags.push('risk_expired');
  if (hasMpfUnshared) filterTags.push('mpf_consent_needed');
  if (client.hasWarmHandoff) filterTags.push('warm_handoff');

  const isReadyToClose = !riskExpired && !hasUnsharedWealth;
  if (isReadyToClose) filterTags.push('ready_to_close');

  // 1. Event Urgency / Money-in-Motion (0 - 35 pts)
  let eventUrgency = 12;
  let primaryTrigger = hasMpfUnshared
    ? 'Annual Review · MPF Sharing Needed for Full Retirement Check'
    : 'Annual Holistic Review Due';
  let secondaryReason = hasMpfUnshared
    ? 'Request 1-tap HK PDPO / MPFA sharing to include MPF fees & HK$60k TVC tax check'
    : 'Cross-account review & HK$60k TVC/VHIS tax headroom';
  let opportunityValueHkd = Math.max(totalAum, Math.round(Number(client.annual_income_hkd || 0) * 2));
  let opportunityLabel = 'Reviewable Portfolio';
  let recommendedFastTrackAction = hasMpfUnshared
    ? 'Request MPF Access & Open Review'
    : 'Launch Annual Review & Proposal';
  let recommendedModelCode: string | undefined = 'MNL-BB-05';

  if (hasMaturingPolicy) {
    eventUrgency = 35;
    opportunityValueHkd = maturingValue || 1850000;
    opportunityLabel = 'Maturing Payout (28d)';
    primaryTrigger = `Policy Matures in 28d (HK$${(opportunityValueHkd / 1_000_000).toFixed(2)}M Payout)`;
    secondaryReason = 'SHK125 / policy-dividend over-allocation — redeploy into steady monthly income model';
    recommendedFastTrackAction = 'Fast-Track MNL-CI-01 Maturity Reinvestment';
    recommendedModelCode = 'MNL-CI-01';
  } else if (hasPremiumStepUp) {
    eventUrgency = 34;
    const termPolicy = policies.find((p) => p.policy_type === 'Term Life');
    opportunityValueHkd = Number(termPolicy?.sum_assured_hkd || 4000000);
    opportunityLabel = 'Coverage at Renewal Cutoff';
    primaryTrigger = 'Age-50 Premium Step-Up (2.35x) in 24 Days';
    secondaryReason = 'Exercise contractual conversion (GL27 exempt, no re-underwriting) + CI lock-in';
    recommendedFastTrackAction = 'Fast-Track Pre-Age-50 Conversion & CI Pack';
    recommendedModelCode = undefined;
  } else if (isPreRetirement) {
    eventUrgency = 32;
    opportunityValueHkd = mpfEquity + ilpTotal;
    opportunityLabel = hasMpfUnshared ? 'Shared Pre-Retirement ILP at Risk' : 'Pre-Retirement Equity at Risk';
    // Privacy wall: never reveal unshared MPF equity % when MPF consent is not granted
    primaryTrigger = hasMpfUnshared
      ? `Pre-Retirement De-Risking (ILP ${ilpAsiaPct}% Asia · MPF Consent Needed)`
      : `Pre-Retirement De-Risking (${mpfEquityPct}% MPF Equities)`;
    secondaryReason = hasMpfUnshared
      ? 'Request 1-tap MPF sharing for full retirement glidepath; review ILP MNL-CI-01 de-risking now'
      : 'Protect sequence-of-returns via ILP MNL-CI-01 + eMPF DIS149/MGRI glidepath';
    recommendedFastTrackAction = hasMpfUnshared
      ? 'Request MPF Access & De-Risk ILP'
      : 'Fast-Track Pre-Retirement Glidepath Proposal';
    recommendedModelCode = 'MNL-CI-01';
  } else if (hasZeroManulifeProtection) {
    eventUrgency = 30;
    opportunityValueHkd = Math.round(Number(client.annual_income_hkd || 1200000) * 5);
    opportunityLabel = 'Illustrated Protection Gap';
    primaryTrigger = `Investment-Only Client (HK$${(totalAum / 1_000_000).toFixed(2)}M AUM · HK$0 Protection)`;
    secondaryReason = client.hasExternalPolicyScan
      ? 'Uploaded external policy ready for side-by-side X-Ray comparison & additive layering'
      : 'Compare existing external policy & close young-family Protection 360° gap';
    recommendedFastTrackAction = 'Open Policy X-Ray & Additive Protection Pack';
    recommendedModelCode = undefined;
  } else if (client.hasWarmHandoff) {
    eventUrgency = 31;
    opportunityValueHkd = ilpTotal || totalAum;
    opportunityLabel = 'Client Callback Request';
    primaryTrigger = 'Client Requested Advice — Callback Slot Attached';
    secondaryReason = 'Client asked Ask Manulife for switching advice and requested advisor call';
    recommendedFastTrackAction = 'Open Request Context & Follow Up';
  } else if (isUnderwater) {
    eventUrgency = 27;
    opportunityValueHkd = ilpTotal || totalAum;
    opportunityLabel = 'Underwater AUM';
    primaryTrigger = `Drawdown Recovery (${drawdownPct.toFixed(1)}% Below Cost)`;
    secondaryReason = 'Rebalance into diversified income/balanced model to curb fee & regional drag';
    recommendedFastTrackAction = 'Fast-Track Drawdown Recovery Switch';
    recommendedModelCode = 'MNL-BI-04';
  } else if (hasIlpConcentration) {
    eventUrgency = 26;
    opportunityValueHkd = ilpTotal;
    opportunityLabel = 'Concentrated ILP';
    primaryTrigger = hasMpfUnshared
      ? `ILP ${ilpAsiaPct}% Asia Concentrated · MPF Consent Needed`
      : `ILP ${ilpAsiaPct}% Asia Concentrated + 2 MPF Accounts`;
    secondaryReason = 'Dual ILP review (existing + future premiums) & 2036 university RSP';
    recommendedFastTrackAction = 'Fast-Track Dual ILP & RSP Plan';
    recommendedModelCode = 'MNL-BB-05';
  }

  // 2. Capturable Opportunity Size (0 - 25 pts)
  let opportunitySize = 10;
  if (opportunityValueHkd >= 2500000) opportunitySize = 25;
  else if (opportunityValueHkd >= 1500000) opportunitySize = 22;
  else if (opportunityValueHkd >= 800000) opportunitySize = 17;
  else if (opportunityValueHkd >= 300000) opportunitySize = 13;

  // 3. Digital Intent & Recency (0 - 20 pts)
  const rawIntent = Math.min(100, Math.max(0, Number(client.digital_intent_score ?? 60)));
  const digitalIntent = Math.round((rawIntent / 100) * 20);

  // 4. Close Readiness Modifier (0 - 20 pts)
  let closeReadiness = 20;
  let readinessStatus: ClosingPriorityAssessment['readinessStatus'] = 'Ready to Close Today';
  if (riskExpired) {
    closeReadiness = 9;
    readinessStatus = '1 Blocker: 2-Min Risk Renewal';
  } else if (hasUnsharedWealth) {
    closeReadiness = 12;
    readinessStatus = 'Consent Needed';
  }

  const score = Math.min(99, Math.max(25, eventUrgency + opportunitySize + digitalIntent + closeReadiness));
  const tier: ClosingPriorityAssessment['tier'] =
    score >= 82 ? 'Immediate Close' : score >= 65 ? 'High Priority' : 'Active Nurture';

  return {
    score,
    tier,
    opportunityValueHkd,
    opportunityLabel,
    primaryTrigger,
    secondaryReason,
    readinessStatus,
    isReadyToClose,
    recommendedFastTrackAction,
    recommendedModelCode,
    filterTags,
    scoreBreakdown: {
      eventUrgency,
      opportunitySize,
      digitalIntent,
      closeReadiness,
    },
  };
}

/** Legacy adapter used by enrich-client before federated consents/cases are attached. */
export function calculatePriorityScore(client: {
  lapse_risk_flag: boolean;
  digital_intent_score: number;
  days_since_last_contact: number;
  holdings: HoldingRow[];
  policies: PolicyRow[];
  full_name?: string;
  age?: number;
  annual_income_hkd?: number;
  risk_profile?: string;
  id?: string;
}): ClosingPriorityAssessment & { urgencyTag: string } {
  const assessment = calculateClosingPriority({
    id: client.id || 'legacy',
    full_name: client.full_name || 'Client',
    age: client.age ?? 45,
    annual_income_hkd: client.annual_income_hkd ?? 0,
    risk_profile: client.risk_profile || 'Moderate',
    digital_intent_score: client.digital_intent_score,
    days_since_last_contact: client.days_since_last_contact,
    holdings: client.holdings,
    policies: client.policies,
  });
  return { ...assessment, urgencyTag: assessment.primaryTrigger };
}

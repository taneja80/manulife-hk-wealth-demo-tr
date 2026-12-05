import type { DemoSurface } from '@/lib/types/one-manulife';

export type Gl27Mode = 'none' | 'additive_layer' | 'contractual_conversion' | 'policy_replacement';

export interface ExternalPolicyRecord {
  id: string;
  client_id?: string;
  insurer_name_internal: string; // STRICTLY Advisor-only — masked as "Existing External Policy" on client & co_browse
  policy_category: string;
  plan_name: string;
  sum_assured_hkd: number;
  annual_premium_hkd: number;
  key_gaps: string[];
  manulife_additive_option: {
    title: string;
    recommendedActionType: 'New Policy' | 'Top-Up' | 'Switch' | 'Conversion';
    description: string;
    indicativeAmountHkd: number;
    estimatedAnnualPremiumOrFeeDelta: string;
    gl27Mode: Gl27Mode;
  };
  internal_battlecard_points: string[]; // STRICTLY Advisor-only — stripped completely on client & co_browse
  uploaded_at?: string;
}

export interface MaskedExternalPolicyRecord {
  id: string;
  display_provider_label: string;
  policy_category: string;
  plan_name: string;
  sum_assured_hkd: number;
  annual_premium_hkd: number;
  key_gaps: string[];
  manulife_additive_option: ExternalPolicyRecord['manulife_additive_option'];
  internal_battlecard_points: string[]; // Always empty [] on client & co_browse
  gl27Notice: Gl27ComplianceGuidance;
  uploaded_at?: string;
}

export interface Gl27ComplianceGuidance {
  mode: Gl27Mode;
  badgeLabel: string;
  requiresIfsPr: boolean;
  coolingOffDays: number | null;
  summary: string;
}

export function evaluateGl27Guidance(mode: Gl27Mode): Gl27ComplianceGuidance {
  if (mode === 'additive_layer') {
    return {
      mode,
      badgeLabel: 'GL27 SAFE · ADDITIVE LAYER (NO CANCELLATION)',
      requiresIfsPr: false,
      coolingOffDays: 21,
      summary:
        'Recommended approach: Keep existing external policy intact to preserve incontestability & surrender value, and add a targeted Manulife layer on top. No GL27 Policy Replacement triggered; new Manulife policy carries standard 21-calendar-day cooling-off.',
    };
  }
  if (mode === 'contractual_conversion') {
    return {
      mode,
      badgeLabel: 'GL27 EXEMPT · CONTRACTUAL CONVERSION',
      requiresIfsPr: false,
      coolingOffDays: 21,
      summary:
        'Exercising an existing Manulife Term-to-Permanent conversion privilege requires zero medical re-underwriting and is exempt from HK IA GL27 policy replacement restrictions.',
    };
  }
  if (mode === 'policy_replacement') {
    return {
      mode,
      badgeLabel: 'GL27 ALERT · IFS-PR DISCLOSURE REQUIRED',
      requiresIfsPr: true,
      coolingOffDays: 21,
      summary:
        'Replacing or lapsing an existing life policy triggers HK IA Guideline 27 (GL27): Advisor MUST complete the Important Facts Statement – Policy Replacement (IFS-PR) comparing surrender loss, contestability reset, and new underwriting, with a 21-calendar-day cooling-off period.',
    };
  }
  return {
    mode: 'none',
    badgeLabel: 'STANDARD SUITABILITY REVIEW',
    requiresIfsPr: false,
    coolingOffDays: null,
    summary: 'Standard SFC / IA suitability and "No Change" comparison apply.',
  };
}

/**
 * Hard privacy & compliance boundary for Co-Browse & Client Portal:
 * - On `client` or `co_browse`, NEVER expose competitor insurer names or internal battlecard talking points.
 * - Replaces provider label cleanly with "Existing External Policy".
 */
export function maskExternalPolicyForSurface(
  record: ExternalPolicyRecord,
  surface: DemoSurface
): MaskedExternalPolicyRecord {
  const isAdvisorOnly = surface === 'advisor';
  const scrubCompetitorTokens = (value: string) =>
    value.replace(/\b(AIA|Prudential|Sun Life|AXA|FWD)\b/gi, 'External');
  return {
    // Opaque id on client/co_browse so preset keys like "preset-aia-*" never leak competitor names.
    id: isAdvisorOnly
      ? record.id
      : scrubCompetitorTokens(record.id).replace(/aia|prudential|sunlife|axa|fwd/gi, 'external'),
    display_provider_label: isAdvisorOnly
      ? record.insurer_name_internal
      : 'Existing External Policy',
    policy_category: record.policy_category,
    plan_name: isAdvisorOnly ? record.plan_name : scrubCompetitorTokens(record.plan_name),
    sum_assured_hkd: Number(record.sum_assured_hkd || 0),
    annual_premium_hkd: Number(record.annual_premium_hkd || 0),
    key_gaps: Array.isArray(record.key_gaps) ? record.key_gaps : [],
    manulife_additive_option: record.manulife_additive_option,
    internal_battlecard_points: isAdvisorOnly ? record.internal_battlecard_points || [] : [],
    gl27Notice: evaluateGl27Guidance(record.manulife_additive_option.gl27Mode),
    uploaded_at: record.uploaded_at,
  };
}

export const SAMPLE_EXTERNAL_POLICIES: ExternalPolicyRecord[] = [
  {
    id: 'preset-aia-ci-medical',
    insurer_name_internal: 'AIA Hong Kong (Competitor)',
    policy_category: 'Critical Illness & Basic Hospital',
    plan_name: 'Legacy Single-Claim CI + Basic Ward Hospital Plan (2017)',
    sum_assured_hkd: 800000,
    annual_premium_hkd: 18400,
    key_gaps: [
      'Single-claim Critical Illness terminates after 1st major claim (zero cancer recurrence or heart/stroke relapse protection).',
      'Basic ward sub-limits cap surgeon fees and modern non-surgical cancer immunotherapy.',
      'HK$800,000 CI sum assured covers < 7 months of household income vs. 3x annual income guideline.',
    ],
    manulife_additive_option: {
      title: 'Additive Layer: Manulife VHIS Flexi (HK$6M/yr) + HK$2.5M Multi-Stage CI Top-Up',
      recommendedActionType: 'New Policy',
      description:
        'Keep existing base policy untouched (zero surrender loss) and layer Manulife VHIS Flexi Plan (HK$8,000/yr HK tax deduction) + Multi-Stage CI Top-Up covering recurrence & early-stage conditions.',
      indicativeAmountHkd: 2500000,
      estimatedAnnualPremiumOrFeeDelta: 'HK$21,800/yr (after ~HK$1,360 VHIS tax saving)',
      gl27Mode: 'additive_layer',
    },
    internal_battlecard_points: [
      'Do NOT advise cancelling the 2017 base plan — client keeps 9-year incontestability & low original entry age while Manulife captures the high-value major-medical + multi-stage CI upgrade.',
      'Anchor on Hong Kong private hospital cancer costs (HK$850k–HK$1.5M) where ward-level sub-limits create >HK$400k out-of-pocket exposure.',
      'Use VHIS Flexi tax deductibility (up to HK$8,000 per insured family member) to offset first-year outlay.',
    ],
  },
  {
    id: 'preset-pru-highfee-ilas',
    insurer_name_internal: 'Prudential Hong Kong (Competitor)',
    policy_category: 'Investment-Linked Assurance (ILAS)',
    plan_name: 'Legacy Asia-Heavy Regular-Premium ILAS (High 2.45% Drag)',
    sum_assured_hkd: 1650000,
    annual_premium_hkd: 72000,
    key_gaps: [
      '78% concentrated in Greater China & HK equities with weighted fund + policy fee drag of ~2.45% p.a.',
      'Past initial contribution period, yet ongoing monthly premiums still purchase legacy regional funds.',
      'Only 105% account-value death benefit with no diversified global income glidepath.',
    ],
    manulife_additive_option: {
      title: 'New Contributions Redirect: Manulife iFUNDS Balanced Core RSP (MNL-BB-05) or Apollo PLP',
      recommendedActionType: 'New Policy',
      description:
        'Avoid punitive surrender charges on external ILAS (GL27 safe): pause/reduce optional top-ups externally and direct new HK$6,000/mo savings into transparent Manulife iFUNDS MNL-BB-05 (1.38% TER, zero lock-in).',
      indicativeAmountHkd: 72000,
      estimatedAnnualPremiumOrFeeDelta: '-1.07% p.a. indicative fee drag on new capital',
      gl27Mode: 'additive_layer',
    },
    internal_battlecard_points: [
      'Check external surrender charge schedule before ever discussing redemption — if surrender penalty > 0%, capture new monthly cash flow cleanly via iFUNDS RSP with zero GL27 replacement friction.',
      'Contrast 2.45% stacked ILAS fee drag vs. 1.38% transparent MNL-BB-05 model in the 3-column No Change table.',
    ],
  },
  {
    id: 'preset-sunlife-term-stepup',
    insurer_name_internal: 'Sun Life Hong Kong (Competitor)',
    policy_category: 'Renewable Term Life',
    plan_name: '10-Year Renewable Term Life Approaching Age-50 Step-Up',
    sum_assured_hkd: 3500000,
    annual_premium_hkd: 10200,
    key_gaps: [
      'Upcoming 10-year age-band renewal jumps premium by ~2.3x with zero cash value accumulation.',
      'No Critical Illness rider attached — household relies solely on death benefit.',
      'Evaluating full replacement requires HK IA GL27 IFS-PR comparison before any lapse decision.',
    ],
    manulife_additive_option: {
      title: 'Pre-Age-50 Level Protection & Multi-Stage CI Lock-In (Subject to GL27 Review)',
      recommendedActionType: 'Top-Up',
      description:
        'Lock in HK$2,000,000 Multi-Stage CI before Age-50 issue-age band and compare level Manulife protection against external renewal schedule (with full IFS-PR disclosure if replacing).',
      indicativeAmountHkd: 2000000,
      estimatedAnnualPremiumOrFeeDelta: 'Locks level Age-49 issue-age pricing prior to birthday cutoff',
      gl27Mode: 'policy_replacement',
    },
    internal_battlecard_points: [
      'Explicitly walk through GL27 IFS-PR if client chooses to replace the expiring external term — never let client cancel the external policy until Manulife underwriting is formally approved and issued.',
      'Position Multi-Stage CI as an additive layer immediately so the family closes the HK$0 CI gap before age 50.',
    ],
  },
];

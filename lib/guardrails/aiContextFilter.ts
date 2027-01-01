import type { ConsentRecord, HoldingRow, PolicyRow, PillarKey } from '@/lib/quant/holisticSummary';
import {
  inferHoldingPillar,
  inferPolicyPillar,
  isConsentActive,
} from '@/lib/quant/holisticSummary';
import {
  filterAdvisorNotesForAi,
  type AdvisorCrmNote,
  type SanitizedAdvisorNoteForAi,
} from '@/lib/guardrails/advisorNotesGuard';

export interface SanitizedAiClientContext {
  client: {
    id: string;
    full_name: string;
    age: number;
    occupation?: string;
    household_summary?: string;
    annual_income_hkd: number;
    risk_profile: string;
    risk_profile_expired: boolean;
  };
  sharedPillars: PillarKey[];
  excludedPillars: PillarKey[];
  holdings: HoldingRow[];
  policies: PolicyRow[];
  goals: unknown[];
  advisorDiscussionNotes: SanitizedAdvisorNoteForAi[];
  healthStatusFlagOnly: {
    hasOpenHealthRequest: boolean;
    privacyBoundaryNotice: string;
  };
  auditGuardrailsApplied: string[];
}

/**
 * Physically strips unconsented pillars, ALL medical/health claim content,
 * and (on non-advisor surfaces) ALL private advisor discussion notes
 * BEFORE any payload is serialized into a Vertex AI prompt.
 */
export function buildSanitizedAiContext(params: {
  surface: 'advisor' | 'client' | 'co_browse';
  client: {
    id: string;
    full_name: string;
    age: number;
    occupation?: string;
    household_summary?: string;
    annual_income_hkd: number;
    risk_profile: string;
  };
  holdings: HoldingRow[];
  policies: PolicyRow[];
  goals: unknown[];
  consents: ConsentRecord[];
  healthClaims?: Array<{ status: string; allow_status_flag_for_advisor: boolean }>;
  crmNotes?: AdvisorCrmNote[];
  riskProfileExpiresAt?: string | null;
}): SanitizedAiClientContext {
  const {
    surface,
    client,
    holdings,
    policies,
    goals,
    consents,
    healthClaims = [],
    crmNotes = [],
    riskProfileExpiresAt,
  } = params;

  const allPillars: PillarKey[] = ['life', 'health', 'ilp', 'mpf', 'investment'];
  const sharedPillars: PillarKey[] = [];
  const excludedPillars: PillarKey[] = [];

  for (const p of allPillars) {
    if (isConsentActive(consents, p, surface)) {
      sharedPillars.push(p);
    } else {
      excludedPillars.push(p);
    }
  }

  const allowedHoldings = holdings.filter((h) => sharedPillars.includes(inferHoldingPillar(h)));
  const allowedPolicies = policies.filter((p) => sharedPillars.includes(inferPolicyPillar(p)));

  // Medical claims NEVER enter shared AI context — only an opaque status boolean if permitted
  const hasOpenHealthRequest =
    sharedPillars.includes('health') &&
    healthClaims.some((c) => c.allow_status_flag_for_advisor && c.status !== 'Paid');

  const riskProfileExpired = Boolean(
    riskProfileExpiresAt && new Date(riskProfileExpiresAt).getTime() < Date.now()
  );

  // Advisor Discussion Notes Memory — STRICTLY advisor surface only, PHI-scanned & consent-filtered
  const noteFilter = filterAdvisorNotesForAi({
    surface,
    notes: crmNotes,
    excludedPillars,
  });

  const auditGuardrailsApplied = [
    'PRIVATE_HEALTH_CLAIMS_STRIPPED',
    excludedPillars.length > 0
      ? `UNCONSENTED_PILLARS_EXCLUDED:${excludedPillars.join(',')}`
      : 'ALL_PILLARS_CONSENTED',
    surface === 'client' ? 'NO_PERSONAL_ADVICE_REFUSAL_ACTIVE' : 'ADVISOR_REVIEW_DRAFT_ONLY',
  ];

  if (surface !== 'advisor' && crmNotes.length > 0) {
    auditGuardrailsApplied.push('ADVISOR_NOTES_BLOCKED_NON_ADVISOR_SURFACE');
  } else if (surface === 'advisor' && noteFilter.eligibleNotes.length > 0) {
    auditGuardrailsApplied.push(`ADVISOR_NOTES_MEMORY_ACTIVE:${noteFilter.eligibleNotes.length}`);
  }
  if (noteFilter.excludedCounts.healthPhiBlocked > 0) {
    auditGuardrailsApplied.push(
      `ADVISOR_NOTE_HEALTH_PHI_BLOCKED:${noteFilter.excludedCounts.healthPhiBlocked}`
    );
  }
  if (noteFilter.excludedCounts.consentBlocked > 0) {
    auditGuardrailsApplied.push(
      `ADVISOR_NOTE_CONSENT_EXCLUDED:${noteFilter.excludedCounts.consentBlocked}`
    );
  }

  return {
    client: {
      id: client.id,
      full_name: client.full_name,
      age: client.age,
      occupation: client.occupation,
      household_summary: client.household_summary,
      annual_income_hkd: Number(client.annual_income_hkd),
      risk_profile: client.risk_profile,
      risk_profile_expired: riskProfileExpired,
    },
    sharedPillars,
    excludedPillars,
    holdings: allowedHoldings,
    policies: allowedPolicies,
    goals,
    advisorDiscussionNotes: noteFilter.eligibleNotes,
    healthStatusFlagOnly: {
      hasOpenHealthRequest,
      privacyBoundaryNotice:
        'Medical diagnoses, receipts, and claim details are strictly private to the client and excluded from advisor/AI views.',
    },
    auditGuardrailsApplied,
  };
}

/**
 * Deterministic pre-flight guardrail check for Advisor Chat & Ask Manulife.
 * Returns a grounded refusal message when a query probes private health claims,
 * unconsented pillars, or (on Client surface) requests personal investment advice.
 */
export function checkDeterministicAiRefusal(params: {
  surface: 'advisor' | 'client';
  question: string;
  excludedPillars: PillarKey[];
}): { refused: boolean; reason?: string; response?: string; suggestHumanHandoff?: boolean } {
  const q = params.question.toLowerCase();

  // 1. Advisor asking for private medical / health claim details
  if (
    params.surface === 'advisor' &&
    /(health claim|medical claim|diagnosis|mri|hospital bill|doctor|illness|receipt|claim detail|診斷|醫療索償|住院|磁力共振|檢查報告)/.test(q)
  ) {
    return {
      refused: true,
      reason: 'HEALTH_PRIVACY_BOUNDARY',
      response:
        'Health claim details, medical diagnoses, and hospital receipts are strictly private to the client and are never visible in the Advisor or AI view. Your workspace only reflects coverage tier status and, where permitted, whether a general health service request is open.',
    };
  }

  // 2. Advisor asking about an unconsented pillar (e.g., MPF after J9 withdrawal)
  if (params.surface === 'advisor') {
    if (params.excludedPillars.includes('mpf') && /(mpf|tvc|retirement|trustee|empf|強積金|可扣稅自願性供款|退休)/.test(q)) {
      return {
        refused: true,
        reason: 'CONSENT_WITHDRAWN_MPF',
        response:
          'MPF & Retirement data is currently not shared by this client and has been excluded from both the Advisor 360 view and AI context. You can send a transparent, purpose-based access request from their Retirement card.',
      };
    }
    if (params.excludedPillars.includes('investment') && /(ifunds|investchoice|unit trust|investment fund)/.test(q)) {
      return {
        refused: true,
        reason: 'CONSENT_WITHDRAWN_INVESTMENT',
        response:
          'Investment (iFUNDS / InvestChoice) holdings are not currently shared by this client and are excluded from AI context. Use "Request Purpose-Based Access" on the Investment card if needed for the review.',
      };
    }
    if (params.excludedPillars.includes('ilp') && /(ilp|ilas|linked|投連險)/.test(q)) {
      return {
        refused: true,
        reason: 'CONSENT_WITHDRAWN_ILP',
        response:
          'ILP holdings are not currently shared by this client and are excluded from AI context.',
      };
    }
    if (params.excludedPillars.includes('life') && /(whole life|term life|critical illness|endowment|life policy|life insurance|人壽|危疾)/.test(q)) {
      return {
        refused: true,
        reason: 'CONSENT_WITHDRAWN_LIFE',
        response:
          'Life & Critical Illness policy details are currently not shared by this client and are excluded from AI context.',
      };
    }
    if (params.excludedPillars.includes('health') && /(vhis|health policy|medical policy|自願醫保|醫療保障)/.test(q)) {
      return {
        refused: true,
        reason: 'CONSENT_WITHDRAWN_HEALTH',
        response:
          'Health protection policy details are currently not shared by this client and are excluded from AI context.',
      };
    }
  }

  // 3. Client asking Ask Manulife for direct personal investment advice (J8)
  if (
    params.surface === 'client' &&
    /(should i switch|which fund should i buy|recommend a fund|tell me what to buy|幫我揀基金|應唔應該轉基金)/.test(q)
  ) {
    return {
      refused: true,
      reason: 'CLIENT_PERSONAL_ADVICE_REFUSAL',
      suggestHumanHandoff: true,
      response:
        'I can explain your current holdings, fees, concentration flags, and Hong Kong tax rules, but I cannot give personal investment advice or choose funds for you. Tap "Book a Call with Alex Cheung (Share Chat Summary)" below to share this conversation directly with your licensed Manulife advisor (Alex Cheung) so you do not have to repeat yourself.',
    };
  }

  return { refused: false };
}

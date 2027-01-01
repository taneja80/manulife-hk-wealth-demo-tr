import { MARKET_BRIEFINGS, type MarketBriefingItem } from '@/data/market-briefings';
import { evaluateGoalTrajectory } from '@/lib/quant/goalTracker';
import { inferHoldingPillar, isConsentActive } from '@/lib/quant/holisticSummary';
import type { EnrichedClient } from '@/lib/types';

export type CockpitLane =
  | 'client_impact'
  | 'market_briefing'
  | 'service_exception'
  | 'meeting_obligation';

export interface InsightRecord {
  signalId: string;
  lane: CockpitLane;
  clientId: string;
  clientName: string;
  severity: 'High' | 'Medium' | 'Info';
  headline: string;
  evidenceSummary: string;
  evidenceSource: string;
  asOf: string | null;
  ruleVersion: string;
  goalEffect: string;
  consentState: string;
  owner: string;
  dueLabel: string;
  permittedCtaLabel: string;
  targetSection: 'review' | 'builder' | 'xray' | 'protection' | 'rails';
  reviewScopeHkd: number;
}

export interface MarketBriefingMatch {
  briefing: MarketBriefingItem;
  affectedCount: number;
  totalConsentedExposureHkd: number;
  affectedClients: Array<{
    clientId: string;
    clientName: string;
    exposureHkd: number;
    exposurePct: number;
    reason: string;
    targetSection: 'review' | 'builder' | 'protection';
  }>;
}

export interface TodayCockpitData {
  clientImpact: InsightRecord[];
  marketBriefings: MarketBriefingMatch[];
  serviceExceptions: InsightRecord[];
  meetingsAndObligations: InsightRecord[];
}

export interface HandoffSignalInput {
  id: string;
  client_id: string;
  title: string;
  created_at?: string;
}

const RULE_VERSION = 'one-manulife-rules-2026.12';

function consentSummaryLabel(client: EnrichedClient): string {
  const excluded = client.computed?.holisticSummary?.managedWealthAum.excludedPillars || [];
  if (excluded.length === 0) return 'All wealth pillars consented';
  return `Excludes ${excluded.map((p) => p.toUpperCase()).join(', ')}`;
}

export function buildTodayIntelligenceCockpit(
  clients: EnrichedClient[],
  handoffs: HandoffSignalInput[] = [],
  nowMs: number = Date.now(),
): TodayCockpitData {
  const clientImpact: InsightRecord[] = [];
  const serviceExceptions: InsightRecord[] = [];
  const meetingsAndObligations: InsightRecord[] = [];

  for (const client of clients) {
    const consents = client.consents || [];
    const mpfShared = isConsentActive(consents, 'mpf', 'advisor', nowMs);
    const holistic = client.computed?.holisticSummary;
    const consentedAum =
      holistic?.managedWealthAum.totalConsentedAumHkd ?? client.health.totalAumHkd;
    const freshness = holistic?.managedWealthAum.freshness;
    const caseRecord = (client.cases || [])[0] as
      | {
          id?: string;
          case_number?: string;
          status?: string;
          risk_profile_expires_at?: string | null;
          fact_find_confirmed_at?: string | null;
          updated_at?: string | null;
        }
      | undefined;

    const goalEvals = client.goals.map((g) =>
      evaluateGoalTrajectory({ goal: g, holdings: client.holdings, mpfShared }),
    );
    const atRiskGoal =
      goalEvals.find((g) => g.status === 'Off Track') ||
      goalEvals.find((g) => g.status === 'Needs Attention') ||
      null;

    // -----------------------------------------------------------------------
    // LANE 1: CLIENT IMPACT (Goal & outcome-led triage)
    // -----------------------------------------------------------------------
    const maturingHolding = client.holdings.find((h) => /matur/i.test(h.product_name || ''));
    const stepUpPolicy = client.policies.find((p) =>
      /step-up|jumps|renewable term/i.test(p.plan_name || ''),
    );
    const ilpHoldings = client.holdings.filter((h) => inferHoldingPillar(h) === 'ilp');
    const ilpTotal = ilpHoldings.reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
    const ilpAsia = ilpHoldings
      .filter((h) => h.asset_class === 'HK/China Equity')
      .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
    const ilpAsiaPct = ilpTotal > 0 ? Math.round((ilpAsia / ilpTotal) * 100) : 0;
    const protectionConsented =
      consents.length === 0 ||
      isConsentActive(consents, 'life', 'advisor', nowMs) ||
      isConsentActive(consents, 'health', 'advisor', nowMs);
    const zeroProt = protectionConsented && client.policies.length === 0 && consentedAum > 0;
    const isUnderwater = client.health.isUnderwaterAlert;

    if (maturingHolding) {
      clientImpact.push({
        signalId: `impact-maturity-${client.id}`,
        lane: 'client_impact',
        clientId: client.id,
        clientName: client.full_name,
        severity: 'High',
        headline: `Policy matures in 28 days — prevent reinvestment drift`,
        evidenceSummary: `${maturingHolding.product_name} (HK$${Number(maturingHolding.market_value_hkd).toLocaleString()}).`,
        evidenceSource: maturingHolding.source_system || 'LifeCo Policy Admin',
        asOf: maturingHolding.as_of_at ?? freshness?.asOf ?? null,
        ruleVersion: RULE_VERSION,
        goalEffect: atRiskGoal
          ? `${atRiskGoal.title}: ${atRiskGoal.status} (${atRiskGoal.fundedRatioPct}%)`
          : 'Retirement income continuity',
        consentState: consentSummaryLabel(client),
        owner: 'Advisor',
        dueLabel: '28 days',
        permittedCtaLabel: 'Review Maturity Options',
        targetSection: 'builder',
        reviewScopeHkd: Number(maturingHolding.market_value_hkd || 0),
      });
    } else if (stepUpPolicy) {
      clientImpact.push({
        signalId: `impact-stepup-${client.id}`,
        lane: 'client_impact',
        clientId: client.id,
        clientName: client.full_name,
        severity: 'High',
        headline: `Term premium step-up cutoff in 24 days`,
        evidenceSummary: `${stepUpPolicy.plan_name} (HK$${Number(stepUpPolicy.sum_assured_hkd).toLocaleString()} cover) faces 2.35x renewal jump.`,
        evidenceSource: stepUpPolicy.source_system || 'LifeCo Policy Admin',
        asOf: stepUpPolicy.as_of_at ?? freshness?.asOf ?? null,
        ruleVersion: RULE_VERSION,
        goalEffect: 'Household protection affordability',
        consentState: consentSummaryLabel(client),
        owner: 'Advisor',
        dueLabel: '24 days',
        permittedCtaLabel: 'Compare Conversion Options',
        targetSection: 'protection',
        reviewScopeHkd: Number(stepUpPolicy.sum_assured_hkd || 0),
      });
    } else if (atRiskGoal && (ilpAsiaPct >= 50 || isUnderwater || client.age >= 57)) {
      clientImpact.push({
        signalId: `impact-goal-risk-${client.id}`,
        lane: 'client_impact',
        clientId: client.id,
        clientName: client.full_name,
        severity: 'High',
        headline: `${atRiskGoal.title} is ${atRiskGoal.status} (${atRiskGoal.fundedRatioPct}% funded)`,
        evidenceSummary: `${atRiskGoal.driverSummary}${ilpAsiaPct >= 50 ? ` Plus ${ilpAsiaPct}% ILP HK/China Equity concentration.` : ''}`,
        evidenceSource: 'Goal Tracker · Consented Holdings',
        asOf: freshness?.asOf ?? null,
        ruleVersion: RULE_VERSION,
        goalEffect:
          atRiskGoal.fundingGapHkd > 0
            ? `Projected gap HK$${atRiskGoal.fundingGapHkd.toLocaleString()}`
            : atRiskGoal.status,
        consentState: consentSummaryLabel(client),
        owner: 'Advisor',
        dueLabel: 'Annual review',
        permittedCtaLabel: 'Open Goal & Portfolio Review',
        targetSection: 'review',
        reviewScopeHkd: consentedAum,
      });
    } else if (zeroProt) {
      clientImpact.push({
        signalId: `impact-prot-gap-${client.id}`,
        lane: 'client_impact',
        clientId: client.id,
        clientName: client.full_name,
        severity: 'High',
        headline: `Zero Manulife Life/CI/VHIS shield linked`,
        evidenceSummary: `Holds HK$${consentedAum.toLocaleString()} consented wealth with no linked protection cover.${(client.external_policy_scans || []).length > 0 ? ' External policy scan uploaded for side-by-side comparison.' : ''}`,
        evidenceSource: 'Protection 360° Engine',
        asOf: freshness?.asOf ?? null,
        ruleVersion: RULE_VERSION,
        goalEffect: 'Income & medical resilience',
        consentState: consentSummaryLabel(client),
        owner: 'Advisor',
        dueLabel: 'Needs review',
        permittedCtaLabel: 'Open Policy X-Ray & Protection',
        targetSection: (client.external_policy_scans || []).length > 0 ? 'xray' : 'protection',
        reviewScopeHkd: consentedAum,
      });
    } else if (isUnderwater || ilpAsiaPct >= 55 || (atRiskGoal && atRiskGoal.status !== 'On Track')) {
      clientImpact.push({
        signalId: `impact-watch-${client.id}`,
        lane: 'client_impact',
        clientId: client.id,
        clientName: client.full_name,
        severity: 'Medium',
        headline: isUnderwater
          ? `Portfolio ${client.health.unrealizedPnlPct}% below cost — drawdown conversation due`
          : atRiskGoal
          ? `${atRiskGoal.title} needs funding review`
          : `ILP ${ilpAsiaPct}% HK/China concentration`,
        evidenceSummary: client.opportunity,
        evidenceSource: 'Consented Holdings Diagnostics',
        asOf: freshness?.asOf ?? null,
        ruleVersion: RULE_VERSION,
        goalEffect: atRiskGoal ? `${atRiskGoal.title}: ${atRiskGoal.status}` : 'Diversification & fee drag',
        consentState: consentSummaryLabel(client),
        owner: 'Advisor',
        dueLabel: 'This month',
        permittedCtaLabel: 'Review Portfolio & Goals',
        targetSection: 'review',
        reviewScopeHkd: consentedAum,
      });
    }

    // -----------------------------------------------------------------------
    // LANE 3: SERVICE EXCEPTIONS
    // -----------------------------------------------------------------------
    const riskExpired = Boolean(
      caseRecord?.risk_profile_expires_at &&
        new Date(caseRecord.risk_profile_expires_at).getTime() < nowMs,
    );
    if (riskExpired) {
      serviceExceptions.push({
        signalId: `exc-risk-exp-${client.id}`,
        lane: 'service_exception',
        clientId: client.id,
        clientName: client.full_name,
        severity: 'High',
        headline: 'Suitability risk profile expired — recommendations blocked',
        evidenceSummary: `Expired ${caseRecord?.risk_profile_expires_at?.slice(0, 10) || 'over 12 months ago'}; 2-minute client renewal required before publishing fund switches.`,
        evidenceSource: 'Suitability Governance Gate',
        asOf: caseRecord?.risk_profile_expires_at ?? null,
        ruleVersion: RULE_VERSION,
        goalEffect: 'Blocks plan execution',
        consentState: consentSummaryLabel(client),
        owner: 'Client / Advisor',
        dueLabel: 'Blocking',
        permittedCtaLabel: 'Open Suitability Check',
        targetSection: 'review',
        reviewScopeHkd: consentedAum,
      });
    }

    for (const prop of client.proposals) {
      const railStatus = prop.rail_status || prop.status;
      if (railStatus === 'Ops Exception') {
        serviceExceptions.push({
          signalId: `exc-ops-${prop.id}`,
          lane: 'service_exception',
          clientId: client.id,
          clientName: client.full_name,
          severity: 'High',
          headline: `Service follow-up needed: ${prop.title}`,
          evidenceSummary: `Exception raised on ${prop.external_rail_name || 'Manulife Administration'} — routed to Service & Ops (no blind retry).`,
          evidenceSource: prop.external_rail_name || 'Manulife Administration',
          asOf: prop.updated_at ?? null,
          ruleVersion: RULE_VERSION,
          goalEffect: 'Execution paused pending Ops',
          consentState: consentSummaryLabel(client),
          owner: 'Service & Ops',
          dueLabel: 'Immediate',
          permittedCtaLabel: 'Inspect Submission Timeline',
          targetSection: 'rails',
          reviewScopeHkd: consentedAum,
        });
      } else if (railStatus === 'With Provider: Awaiting confirmation') {
        serviceExceptions.push({
          signalId: `exc-awaiting-${prop.id}`,
          lane: 'service_exception',
          clientId: client.id,
          clientName: client.full_name,
          severity: 'Medium',
          headline: `Awaiting provider confirmation: ${prop.title}`,
          evidenceSummary: `Dispatched to ${prop.external_rail_name || 'Manulife Administration'} (Ref: ${prop.external_rail_ref || 'Pending'}).`,
          evidenceSource: prop.external_rail_name || 'Manulife Administration',
          asOf: prop.updated_at ?? null,
          ruleVersion: RULE_VERSION,
          goalEffect: 'Pending settlement refresh',
          consentState: consentSummaryLabel(client),
          owner: 'Manulife Processing',
          dueLabel: 'Pending callback',
          permittedCtaLabel: 'Track Confirmation',
          targetSection: 'rails',
          reviewScopeHkd: consentedAum,
        });
      } else if (railStatus === 'Client Approved') {
        meetingsAndObligations.push({
          signalId: `mtg-dispatch-${prop.id}`,
          lane: 'meeting_obligation',
          clientId: client.id,
          clientName: client.full_name,
          severity: 'High',
          headline: `Client approved proposal awaiting supervisor / dispatch`,
          evidenceSummary: `${prop.title} is e-signed by client and ready for suitability check & submission.`,
          evidenceSource: 'One Manulife Client Portal',
          asOf: prop.updated_at ?? null,
          ruleVersion: RULE_VERSION,
          goalEffect: 'Unlocks confirmed portfolio update',
          consentState: consentSummaryLabel(client),
          owner: 'Advisor / Supervisor',
          dueLabel: 'Same day',
          permittedCtaLabel: 'Complete Sign-Off & Submit',
          targetSection: 'rails',
          reviewScopeHkd: consentedAum,
        });
      }
    }

    const clientHandoffs = handoffs.filter((h) => h.client_id === client.id);
    for (const h of clientHandoffs) {
      serviceExceptions.push({
        signalId: `exc-handoff-${h.id}`,
        lane: 'service_exception',
        clientId: client.id,
        clientName: client.full_name,
        severity: 'High',
        headline: `Client requested advisor callback`,
        evidenceSummary: h.title,
        evidenceSource: 'Ask Manulife / Client Portal',
        asOf: h.created_at ?? null,
        ruleVersion: RULE_VERSION,
        goalEffect: 'Client-initiated follow-up',
        consentState: consentSummaryLabel(client),
        owner: 'Advisor',
        dueLabel: 'Today',
        permittedCtaLabel: 'Open Conversation Context',
        targetSection: 'review',
        reviewScopeHkd: consentedAum,
      });
    }

    if (freshness && (freshness.status === 'unknown' || freshness.status === 'stale') && client.holdings.length > 0) {
      serviceExceptions.push({
        signalId: `exc-stale-${client.id}`,
        lane: 'service_exception',
        clientId: client.id,
        clientName: client.full_name,
        severity: 'Info',
        headline: `Holding valuation freshness: ${freshness.label}`,
        evidenceSummary: 'Source valuation timestamps are missing or older than 7 days.',
        evidenceSource: 'Data Freshness Monitor',
        asOf: freshness.asOf,
        ruleVersion: RULE_VERSION,
        goalEffect: 'Verify latest NAV before proposal',
        consentState: consentSummaryLabel(client),
        owner: 'Data / Advisor',
        dueLabel: 'Before proposal',
        permittedCtaLabel: 'Inspect Holdings Dates',
        targetSection: 'review',
        reviewScopeHkd: consentedAum,
      });
    }

    // -----------------------------------------------------------------------
    // LANE 4: MEETINGS & OBLIGATIONS
    // -----------------------------------------------------------------------
    if (caseRecord?.status === 'Review Due' || !caseRecord?.fact_find_confirmed_at) {
      meetingsAndObligations.push({
        signalId: `mtg-review-${client.id}`,
        lane: 'meeting_obligation',
        clientId: client.id,
        clientName: client.full_name,
        severity: client.digital_intent_score >= 85 ? 'High' : 'Medium',
        headline: `Annual review due (${caseRecord?.case_number || 'Active Case'})`,
        evidenceSummary: `${client.days_since_last_contact} days since last contact · Fact-find ${caseRecord?.fact_find_confirmed_at ? 'confirmed' : 'awaiting 1-tap confirmation'}.`,
        evidenceSource: 'One Manulife Case Orchestrator',
        asOf: caseRecord?.updated_at ?? freshness?.asOf ?? null,
        ruleVersion: RULE_VERSION,
        goalEffect: atRiskGoal ? `Review ${atRiskGoal.title}` : 'Periodic suitability check',
        consentState: consentSummaryLabel(client),
        owner: 'Advisor',
        dueLabel: client.days_since_last_contact >= 180 ? 'Overdue' : 'Scheduled',
        permittedCtaLabel: 'Prepare Meeting Brief',
        targetSection: 'review',
        reviewScopeHkd: consentedAum,
      });
    }
  }

  // -------------------------------------------------------------------------
  // LANE 2: MARKET-TO-CLIENT RELEVANCE PIPELINE (Consented holdings only)
  // -------------------------------------------------------------------------
  const marketBriefings: MarketBriefingMatch[] = MARKET_BRIEFINGS.map((briefing) => {
    const affectedClients: MarketBriefingMatch['affectedClients'] = [];

    for (const client of clients) {
      const consents = client.consents || [];
      const consentedAum =
        client.computed?.holisticSummary?.managedWealthAum.totalConsentedAumHkd ??
        client.health.totalAumHkd;

      if (briefing.ruleType === 'asia_equity_concentration') {
        const asiaHkd = client.holdings
          .filter((h) => h.asset_class === 'HK/China Equity')
          .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
        const pct = consentedAum > 0 ? Math.round((asiaHkd / consentedAum) * 100) : 0;
        if (pct >= 25) {
          affectedClients.push({
            clientId: client.id,
            clientName: client.full_name,
            exposureHkd: asiaHkd,
            exposurePct: pct,
            reason: `${pct}% of consented wealth in HK/China Equity`,
            targetSection: 'builder',
          });
        }
      } else if (briefing.ruleType === 'mpf_portability_check') {
        // Strict consent boundary: NEVER match clients whose MPF pillar is unshared
        if (!isConsentActive(consents, 'mpf', 'advisor', nowMs)) continue;
        const mpfHoldings = client.holdings.filter(
          (h) => inferHoldingPillar(h) === 'mpf',
        );
        const mpfTotal = mpfHoldings.reduce(
          (s, h) => s + Number(h.market_value_hkd || 0),
          0,
        );
        const hasShk125 = mpfHoldings.some((h) => /SHK125|conservative/i.test(h.product_name || ''));
        if (mpfHoldings.length >= 2 || hasShk125) {
          const pct = consentedAum > 0 ? Math.round((mpfTotal / consentedAum) * 100) : 0;
          affectedClients.push({
            clientId: client.id,
            clientName: client.full_name,
            exposureHkd: mpfTotal,
            exposurePct: pct,
            reason: hasShk125
              ? `Conservative MPF (SHK125) over-allocation`
              : `${mpfHoldings.length} separate consented MPF accounts`,
            targetSection: 'review',
          });
        }
      } else if (briefing.ruleType === 'pre_retirement_income_pivot') {
        if (client.age < 54) continue;
        const maturing = client.holdings.find((h) => /matur/i.test(h.product_name || ''));
        const eqHkd = client.holdings
          .filter((h) => (h.asset_class || '').toLowerCase().includes('equity'))
          .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);
        const eqPct = consentedAum > 0 ? Math.round((eqHkd / consentedAum) * 100) : 0;
        if (maturing || eqPct >= 45) {
          const exposureHkd = maturing ? Number(maturing.market_value_hkd || 0) : eqHkd;
          affectedClients.push({
            clientId: client.id,
            clientName: client.full_name,
            exposureHkd,
            exposurePct: maturing
              ? Math.round((exposureHkd / Math.max(1, consentedAum)) * 100)
              : eqPct,
            reason: maturing
              ? `Age ${client.age} · Maturing endowment proceeds`
              : `Age ${client.age} · ${eqPct}% consented equity exposure`,
            targetSection: 'builder',
          });
        }
      } else if (briefing.ruleType === 'hk_tax_headroom') {
        if (client.tax.remainingQdapTvcCapHkd >= 20000) {
          affectedClients.push({
            clientId: client.id,
            clientName: client.full_name,
            exposureHkd: client.tax.remainingQdapTvcCapHkd,
            exposurePct: 100,
            reason: `HK$${client.tax.remainingQdapTvcCapHkd.toLocaleString()} unused TVC/QDAP cap`,
            targetSection: 'review',
          });
        }
      }
    }

    affectedClients.sort((a, b) => b.exposureHkd - a.exposureHkd);
    const totalConsentedExposureHkd = affectedClients.reduce(
      (s, c) => s + c.exposureHkd,
      0,
    );

    return {
      briefing,
      affectedCount: affectedClients.length,
      totalConsentedExposureHkd,
      affectedClients,
    };
  });

  const severityOrder: Record<InsightRecord['severity'], number> = {
    High: 0,
    Medium: 1,
    Info: 2,
  };

  clientImpact.sort(
    (a, b) =>
      severityOrder[a.severity] - severityOrder[b.severity] ||
      b.reviewScopeHkd - a.reviewScopeHkd,
  );
  serviceExceptions.sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity],
  );
  meetingsAndObligations.sort(
    (a, b) => severityOrder[a.severity] - severityOrder[b.severity],
  );

  return {
    clientImpact,
    marketBriefings,
    serviceExceptions,
    meetingsAndObligations,
  };
}

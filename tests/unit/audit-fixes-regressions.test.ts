import React from 'react'
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { renderToBuffer, type DocumentProps } from '@react-pdf/renderer'
import { OneManulifeProposalPdf } from '@/lib/pdf/OneManulifeProposalPdf'
import { pdfFilename } from '@/lib/pdf/renderProposalPdf'
import {
  DEMO_AUTH_COOKIE,
  createDemoAuthCookieValue,
  extractClientIdFromNextPath,
} from '@/lib/demo-auth'
import { extractFirstName } from '@/lib/format'
import { enrichClient } from '@/lib/enrich-client'
import { projectFederatedClient } from '@/lib/federated-view'
import { isConsentActive } from '@/lib/quant/holisticSummary'
import { calculateHkTaxOptimization } from '@/lib/quant/hkTax'
import { calculateRetirementReadiness } from '@/lib/quant/retirementReadiness'
import { evaluateGoalTrajectory } from '@/lib/quant/goalTracker'
import { buildFallbackTalkingPoints } from '@/lib/ai/talkingPointsBuilder'
import { KELVIN_INITIAL_CASE, KELVIN_PROPOSAL_ID, KELVIN_WONG_ID, KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong'
import { PATRICK_CHEUNG_ID, VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas'
import type { Goal, Holding, Policy, Proposal } from '@/lib/types'

const mockState = vi.hoisted(() => ({
  proposals: [] as Array<Record<string, unknown>>,
  consents: [] as Array<Record<string, unknown>>,
  cases: [] as Array<Record<string, unknown>>,
  holdings: [] as Array<Record<string, unknown>>,
  goals: [] as Array<Record<string, unknown>>,
  events: [] as Array<Record<string, unknown>>,
}))

function createMockSupabase() {
  const from = (table: string) => {
    const getRows = () => {
      if (table === 'proposals') return mockState.proposals
      if (table === 'consents') return mockState.consents
      if (table === 'cases') return mockState.cases
      if (table === 'holdings') return mockState.holdings
      if (table === 'goals') return mockState.goals
      return mockState.events
    }
    const filters: Array<(row: Record<string, unknown>) => boolean> = []
    const apply = () => getRows().filter((r) => filters.every((fn) => fn(r)))

    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: (col: string, val: unknown) => {
        filters.push((r) => r[col] === val)
        return builder
      },
      in: (col: string, vals: unknown[]) => {
        filters.push((r) => vals.includes(r[col]))
        return builder
      },
      order: () => builder,
      limit: () => builder,
      maybeSingle: async () => ({ data: apply()[0] ?? null, error: null }),
      single: async () => {
        const row = apply()[0]
        return row ? { data: row, error: null } : { data: null, error: { message: 'Not found' } }
      },
      insert: (payload: Record<string, unknown> | Array<Record<string, unknown>>) => {
        const rows = Array.isArray(payload) ? payload : [payload]
        getRows().push(...rows)
        return {
          select: () => ({
            single: async () => ({ data: rows[0], error: null }),
          }),
          then: (resolve: (v: { data: unknown; error: null }) => unknown) =>
            resolve({ data: rows, error: null }),
        }
      },
      upsert: (payload: Record<string, unknown>) => {
        getRows().push(payload)
        return {
          select: () => ({
            single: async () => ({ data: payload, error: null }),
          }),
        }
      },
      update: (patch: Record<string, unknown>) => {
        apply().forEach((r) => Object.assign(r, patch))
        return {
          eq: () => builder,
          select: () => Promise.resolve({ data: apply(), error: null }),
          then: (resolve: (v: { data: unknown; error: null }) => unknown) =>
            resolve({ data: apply(), error: null }),
        }
      },
      then: (resolve: (v: { data: unknown; error: null }) => unknown) =>
        resolve({ data: apply(), error: null }),
    }
    return builder
  }

  return { from }
}

vi.mock('@/lib/supabase', () => ({
  getSupabaseAdmin: () => createMockSupabase(),
}))

import { POST as proposalsPost } from '@/app/api/proposals/route'
import { PATCH as consentsPatch } from '@/app/api/consents/route'
import { POST as railsCallbackPost } from '@/app/api/rails/callback/route'
import { POST as timelinePost } from '@/app/api/timeline/route'

function makeReq(
  method: string,
  url: string,
  opts: { body?: unknown; headers?: Record<string, string>; cookie?: string } = {},
) {
  const headers: Record<string, string> = { ...(opts.headers || {}) }
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  if (opts.cookie) headers.cookie = opts.cookie
  return new NextRequest(url, {
    method,
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  })
}

function buildKelvinEnriched(overrides?: { proposals?: Proposal[] }) {
  const holdings: Holding[] = KELVIN_WONG_PERSONA.holdings.map((h, i) => ({
    ...h,
    ...KELVIN_WONG_PERSONA.holding_meta[i],
    id: `kh-${i}`,
    currency: h.currency ?? 'HKD',
    as_of_at: '2026-12-16T08:00:00.000Z',
  }))
  const policies: Policy[] = KELVIN_WONG_PERSONA.policies.map((p, i) => ({
    ...p,
    ...KELVIN_WONG_PERSONA.policy_meta[i],
    id: `kp-${i}`,
    status: p.status ?? 'Active',
    tax_deductible: p.tax_deductible ?? false,
    covered_person: p.covered_person ?? 'Self',
    as_of_at: '2026-12-16T08:00:00.000Z',
  }))
  const goals: Goal[] = KELVIN_WONG_PERSONA.goals.map((g, i) => ({
    ...g,
    id: `kg-${i}`,
    monthly_contribution_hkd: g.monthly_contribution_hkd ?? 0,
  }))
  return enrichClient(
    {
      id: KELVIN_WONG_ID,
      full_name: KELVIN_WONG_PERSONA.full_name,
      age: KELVIN_WONG_PERSONA.age,
      cohort: KELVIN_WONG_PERSONA.cohort,
      occupation: KELVIN_WONG_PERSONA.occupation ?? null,
      household_summary: KELVIN_WONG_PERSONA.household_summary ?? null,
      annual_income_hkd: KELVIN_WONG_PERSONA.annual_income_hkd,
      risk_profile: KELVIN_WONG_PERSONA.risk_profile,
      preferred_currency: 'HKD',
      days_since_last_contact: KELVIN_WONG_PERSONA.days_since_last_contact,
      digital_intent_score: KELVIN_WONG_PERSONA.digital_intent_score,
      lapse_risk_flag: false,
      is_seed_data: true,
    },
    holdings,
    policies,
    goals,
    overrides?.proposals ?? [],
    [],
    [],
    'mint',
  )
}

describe('Audit fixes regressions', () => {
  const prevPin = process.env.DEMO_ACCESS_PIN

  beforeEach(() => {
    process.env.DEMO_ACCESS_PIN = '246810'
    mockState.proposals = [
      {
        id: KELVIN_PROPOSAL_ID,
        client_id: KELVIN_WONG_ID,
        title: 'Confirmed ILP Rebalance',
        pillar: 'ilp',
        status: 'Approved',
        rail_status: 'Confirmed',
        initiated_by: 'Advisor',
      },
    ]
    mockState.consents = []
    mockState.cases = [{ ...KELVIN_INITIAL_CASE }]
    mockState.holdings = []
    mockState.goals = []
    mockState.events = []
  })

  afterEach(() => {
    if (prevPin === undefined) delete process.env.DEMO_ACCESS_PIN
    else process.env.DEMO_ACCESS_PIN = prevPin
  })

  it('renders OneManulifeProposalPdf cleanly when comparator values are numeric strings', async () => {
    const element = React.createElement(OneManulifeProposalPdf, {
      caseNumber: 'CASE-2026-HK-0045',
      planVersion: 2,
      clientName: 'Kelvin Wong',
      riskProfile: 'Balanced',
      proposalTitle: 'ILP Diversification Review',
      railStatus: 'Sent',
      rationale: 'Reduce HK/China equity concentration and align with risk profile.',
      actions: [{ actionType: 'Switch', description: 'Switch to MNL-BB-05', amountHkd: 1450000 }],
      comparator: {
        currentAsiaConcentrationPct: '70',
        proposedAsiaConcentrationPct: '10',
        currentWeightedTerPct: '2.02',
        proposedTerPct: '1.38',
        selectedModelCode: 'MNL-BB-05',
      },
      generatedAtIso: '2026-12-31T12:00:00.000Z',
    }) as unknown as React.ReactElement<DocumentProps>

    const buf = await renderToBuffer(element)
    expect(buf.byteLength).toBeGreaterThan(500)
    expect(Buffer.from(buf).subarray(0, 5).toString('utf8')).toBe('%PDF-')
    expect(pdfFilename('陳大文')).toBe('Manulife_Proposal_Client.pdf')
  })

  it('extracts client ids from both ?persona= and ?clientId= next paths and strips honorifics in extractFirstName', () => {
    expect(extractClientIdFromNextPath('/client?persona=patrick-cheung')).toBe('patrick-cheung')
    expect(extractClientIdFromNextPath('/client?clientId=kelvin-wong')).toBe('kelvin-wong')
    expect(extractFirstName('Dr. Raymond Lo')).toBe('Raymond')
    expect(extractFirstName('Madam Wong')).toBe('Wong')
    expect(extractFirstName('Uncle Chan')).toBe('Chan')
    expect(extractFirstName('Raymond & Michelle Chan')).toBe('Raymond & Michelle')
  })

  it('projects federated views safely across client Draft hiding, co_browse scan masking, MPF nudges, and newest case expiry', () => {
    const proposals: Proposal[] = [
      {
        id: 'prop-draft',
        client_id: KELVIN_WONG_ID,
        title: 'Internal Draft',
        initiated_by: 'Advisor',
        status: 'Draft',
        rail_status: 'Draft',
        recommended_actions: [],
        projected_impact: {
          annualFeeDeltaPct: -0.62,
          estimatedTaxSavingHkd: 10200,
          monthlyIncomeBoostHkd: 2500,
        },
        advisor_suitability_rationale: 'Advisor internal notes',
        pdf_email_draft: '',
        is_seed_data: false,
      },
      {
        id: 'prop-sent',
        client_id: KELVIN_WONG_ID,
        title: 'Client Ready Proposal',
        initiated_by: 'Advisor',
        status: 'Sent',
        rail_status: 'Sent',
        recommended_actions: [],
        projected_impact: {
          annualFeeDeltaPct: -0.62,
          estimatedTaxSavingHkd: 10200,
          monthlyIncomeBoostHkd: 2500,
        },
        advisor_suitability_rationale: 'Should be stripped on client',
        pdf_email_draft: '',
        is_seed_data: false,
      },
    ]
    const kelvin = buildKelvinEnriched({ proposals })
    const nowMs = new Date('2026-12-31T00:00:00.000Z').getTime()
    const consents = [
      { pillar: 'life' as const, shared_with_advisor: true },
      { pillar: 'health' as const, shared_with_advisor: true },
      { pillar: 'ilp' as const, shared_with_advisor: true },
      { pillar: 'mpf' as const, shared_with_advisor: false },
      { pillar: 'investment' as const, shared_with_advisor: true },
    ]
    const cases = [
      {
        id: 'case-old',
        client_id: KELVIN_WONG_ID,
        risk_profile_expires_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z',
      },
      {
        id: 'case-new',
        client_id: KELVIN_WONG_ID,
        risk_profile_expires_at: '2027-12-01T00:00:00.000Z',
        updated_at: '2026-12-20T00:00:00.000Z',
      },
    ]

    const clientView = projectFederatedClient(kelvin, {
      cases,
      consents,
      claims: [],
      hasWarmHandoff: false,
      surface: 'client',
      nowMs,
    })

    expect(clientView.proposals.map((p) => p.id)).toEqual(['prop-sent'])
    expect(clientView.proposals[0].advisor_suitability_rationale).toBeNull()
    expect(clientView.computed?.contextualNudges?.some((n) => n.id === 'nudge-cross-lob-consent')).toBe(true)
    expect(clientView.computed?.contextualNudges?.some((n) => n.id === 'nudge-risk-expired')).toBe(false)

    const vivianBundle = VELOCITY_PERSONA_BUNDLES.find((b) => b.persona.slug === 'vivian-kwok')!
    const vivian = enrichClient(
      {
        id: vivianBundle.persona.id,
        full_name: vivianBundle.persona.full_name,
        age: vivianBundle.persona.age,
        cohort: vivianBundle.persona.cohort,
        occupation: vivianBundle.persona.occupation ?? null,
        household_summary: vivianBundle.persona.household_summary ?? null,
        annual_income_hkd: vivianBundle.persona.annual_income_hkd,
        risk_profile: vivianBundle.persona.risk_profile,
        preferred_currency: 'HKD',
        days_since_last_contact: vivianBundle.persona.days_since_last_contact,
        digital_intent_score: vivianBundle.persona.digital_intent_score,
        lapse_risk_flag: false,
        is_seed_data: true,
      },
      [],
      [],
      [],
      [],
      [],
      vivianBundle.externalPolicyScan
        ? [
            {
              id: vivianBundle.externalPolicyScan.id,
              client_id: vivianBundle.persona.id,
              file_name: 'AIA_Legacy_Policy.pdf',
              insurer_name: 'AIA Hong Kong',
              policy_category: 'Critical Illness',
              extracted_terms: {
                insurerName: 'AIA Hong Kong',
                planName: 'AIA Premier Care',
                policyCategory: 'Critical Illness',
                currency: 'HKD',
                annualLimitHkdEquiv: null,
                lifetimeLimitHkdEquiv: null,
                deductibleHkdEquiv: null,
                roomWardTier: null,
                hasSurgicalSubLimits: false,
                surgicalSubLimitNote: null,
                outpatientCancerCovered: null,
                outpatientCancerLimitHkdEquiv: null,
                earlyStageCiCovered: null,
                multiPayCiCount: null,
                nonGuaranteedRatioPct: null,
                keyExclusionsOrWaitingPeriods: [],
                citations: [],
                extractionConfidence: 'High',
              },
              deterministic_gaps: {
                hkBenchmarkLabel: 'Benchmark',
                hkBenchmarkAmountHkd: 1000000,
                existingEffectiveCoverHkd: 800000,
                estimatedOutOfPocketGapHkd: 200000,
                severity: 'Moderate',
                recommendedManulifeSolution: 'VHIS Flexi',
                keyFindings: [],
              },
              source_confidence: 'High',
              is_seed_data: true,
            },
          ]
        : [],
      'amber',
    )

    const coBrowseView = projectFederatedClient(vivian, {
      cases: [vivianBundle.caseRecord],
      consents,
      claims: [],
      hasWarmHandoff: false,
      surface: 'co_browse',
      nowMs,
    })
    if (coBrowseView.external_policy_scans.length > 0) {
      expect(coBrowseView.external_policy_scans[0].insurer_name).toBe('Existing External Policy')
      expect(JSON.stringify(coBrowseView.external_policy_scans[0])).not.toMatch(/\bAIA\b/i)
    }
  })

  it('guards quant edge cases and omits MPF talking points when MPF is unconsented', () => {
    expect(
      isConsentActive(
        [{ pillar: 'mpf', shared_with_advisor: true, expires_at: 'not-a-date' }],
        'mpf',
        'advisor',
      ),
    ).toBe(false)

    const zeroTax = calculateHkTaxOptimization({
      annualIncomeHkd: 0,
      existingTvcContributionHkd: -5000,
      existingQdapPremiumHkd: -1000,
      existingVhisPremiumHkd: -500,
    })
    expect(zeroTax.marginalTaxRatePct).toBe(0)
    expect(zeroTax.totalPotentialTaxSavingHkd).toBe(0)
    expect(zeroTax.currentQdapTvcUsedHkd).toBe(0)
    expect(zeroTax.currentVhisUsedHkd).toBe(0)

    const retired = calculateRetirementReadiness({
      age: 67,
      targetRetirementAge: 65,
      annualIncomeHkd: 800000,
      holdings: [],
      mpfShared: true,
    })
    expect(retired.yearsToRetirement).toBe(0)
    expect(Number.isFinite(retired.projectedNestEggHkd)).toBe(true)

    const goalEval = evaluateGoalTrajectory({
      goal: {
        id: 'g-small',
        title: 'Emergency Buffer',
        target_amount_hkd: 50000,
        current_allocated_hkd: 10000,
        target_year: 2029,
        monthly_contribution_hkd: 1000,
      },
      holdings: [],
      mpfShared: true,
      overrides: {
        targetAmountHkd: Number.NaN,
        targetYear: Number.NaN,
        monthlyContributionHkd: Number.NaN,
      },
    })
    expect(goalEval.targetAmountHkd).toBe(50000)
    expect(Number.isFinite(goalEval.projectedBaseHkd)).toBe(true)

    const tp = buildFallbackTalkingPoints({
      sanitized: {
        client: {
          id: PATRICK_CHEUNG_ID,
          full_name: 'Patrick Cheung',
          age: 61,
          annual_income_hkd: 1820000,
          risk_profile: 'Balanced',
          risk_profile_expired: false,
        },
        sharedPillars: ['ilp', 'life', 'health', 'investment'],
        excludedPillars: ['mpf'],
        holdings: [],
        policies: [],
        goals: [],
        advisorDiscussionNotes: [],
        healthStatusFlagOnly: {
          hasOpenHealthRequest: false,
          privacyBoundaryNotice: '',
        },
        auditGuardrailsApplied: [],
      },
      priority: {
        score: 88,
        tier: 'Immediate Close',
        opportunityValueHkd: 1200000,
        opportunityLabel: 'ILP',
        primaryTrigger: 'Pre-Retirement De-Risking',
        secondaryReason: 'Reduce equity volatility',
        readinessStatus: 'Consent Needed',
        isReadyToClose: false,
        recommendedFastTrackAction: 'Review ILP',
        filterTags: ['pre_retirement'],
        scoreBreakdown: {
          eventUrgency: 32,
          opportunitySize: 22,
          digitalIntent: 16,
          closeReadiness: 18,
        },
      },
      locale: 'en',
    })
    expect(tp.openerSpoken).not.toMatch(/\bMPF\b/i)
  })

  it('enforces API route guards on proposals, consents, rails/callback, and timeline', async () => {
    const advisorCookie = `${DEMO_AUTH_COOKIE}=${await createDemoAuthCookieValue('246810', 'advisor')}`
    const clientCookie = `${DEMO_AUTH_COOKIE}=${await createDemoAuthCookieValue('246810', 'client', 'kelvin-wong')}`

    const missingTitle = await proposalsPost(
      makeReq('POST', 'http://localhost:3000/api/proposals', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
        body: { client_id: KELVIN_WONG_ID },
      }),
    )
    expect(missingTitle.status).toBe(400)

    const clientApprovedAttempt = await proposalsPost(
      makeReq('POST', 'http://localhost:3000/api/proposals', {
        headers: { 'x-demo-surface': 'client' },
        cookie: clientCookie,
        body: { client_id: KELVIN_WONG_ID, title: 'Forge Approved', status: 'Approved' },
      }),
    )
    expect(clientApprovedAttempt.status).toBe(403)

    const bothToggleAndRequest = await consentsPatch(
      makeReq('PATCH', 'http://localhost:3000/api/consents', {
        headers: { 'x-demo-surface': 'client' },
        cookie: clientCookie,
        body: {
          clientId: KELVIN_WONG_ID,
          pillar: 'mpf',
          shared_with_advisor: true,
          requestAccess: true,
        },
      }),
    )
    expect(bothToggleAndRequest.status).toBe(400)

    const clientRequestAccess = await consentsPatch(
      makeReq('PATCH', 'http://localhost:3000/api/consents', {
        headers: { 'x-demo-surface': 'client' },
        cookie: clientCookie,
        body: {
          clientId: KELVIN_WONG_ID,
          pillar: 'mpf',
          requestAccess: true,
        },
      }),
    )
    expect(clientRequestAccess.status).toBe(403)

    const duplicateCallback = await railsCallbackPost(
      makeReq('POST', 'http://localhost:3000/api/rails/callback', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
        body: {
          proposal_id: KELVIN_PROPOSAL_ID,
          client_id: KELVIN_WONG_ID,
          outcome: 'confirmed',
        },
      }),
    )
    expect(duplicateCallback.status).toBe(409)

    const forgedConfirmedEvent = await timelinePost(
      makeReq('POST', 'http://localhost:3000/api/timeline', {
        headers: { 'x-demo-surface': 'client' },
        cookie: clientCookie,
        body: {
          client_id: KELVIN_WONG_ID,
          event_type: 'rail_confirmed',
          title: 'Forged confirmation',
          status_badge: 'Confirmed',
          source_system: 'Client App',
        },
      }),
    )
    expect(forgedConfirmedEvent.status).toBe(403)
  })
})

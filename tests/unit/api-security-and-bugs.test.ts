import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { DEMO_AUTH_COOKIE, createDemoAuthCookieValue } from '@/lib/demo-auth'
import { KELVIN_CASE_ID, KELVIN_PROPOSAL_ID, KELVIN_WONG_ID, KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong'
import { PATRICK_CHEUNG_ID, VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas'
import { buildBookOverviewCsv } from '@/lib/export/bookOverviewCsv'
import { calculateClosingPriority } from '@/lib/quant/priorityScore'
import { generateStructuredJson } from '@/lib/vertex'
import type { EnrichedClient } from '@/lib/types'

const PATRICK_BUNDLE = VELOCITY_PERSONA_BUNDLES.find((b) => b.persona.id === PATRICK_CHEUNG_ID)!
const PATRICK_CASE_ID = PATRICK_BUNDLE.caseRecord.id
const PATRICK_PROPOSAL_ID = '22222222-2222-4222-8222-000000000017'

type MockDbState = {
  clients: Array<Record<string, unknown>>
  holdings: Array<Record<string, unknown>>
  policies: Array<Record<string, unknown>>
  goals: Array<Record<string, unknown>>
  cases: Array<Record<string, unknown>>
  proposals: Array<Record<string, unknown>>
  consents: Array<Record<string, unknown>>
  consent_events: Array<Record<string, unknown>>
  case_timeline_events: Array<Record<string, unknown>>
  external_policy_scans: Array<Record<string, unknown>>
  health_claims: Array<Record<string, unknown>>
  crm_notes: Array<Record<string, unknown>>
  competitor_battlecards: Array<Record<string, unknown>>
  demo_events: Array<Record<string, unknown>>
  tableErrors: Record<string, { message: string } | null>
  lastUpdates: Array<{ table: string; patch: Record<string, unknown>; filters: Array<[string, string, unknown]> }>
  lastInserts: Array<{ table: string; payload: unknown }>
  lastDeletes: Array<{ table: string; filters: Array<[string, string, unknown]> }>
  lastSelectFilters: Array<{ table: string; filters: Array<[string, string, unknown]> }>
}

const mockDb = vi.hoisted((): MockDbState => ({
  clients: [],
  holdings: [],
  policies: [],
  goals: [],
  cases: [],
  proposals: [],
  consents: [],
  consent_events: [],
  case_timeline_events: [],
  external_policy_scans: [],
  health_claims: [],
  crm_notes: [],
  competitor_battlecards: [],
  demo_events: [],
  tableErrors: {},
  lastUpdates: [],
  lastInserts: [],
  lastDeletes: [],
  lastSelectFilters: [],
}))

const mockEnrichedClients = vi.hoisted(() => new Map<string, EnrichedClient>())

function seedMockDb() {
  mockDb.tableErrors = {}
  mockDb.lastUpdates = []
  mockDb.lastInserts = []
  mockDb.lastDeletes = []
  mockDb.lastSelectFilters = []
  mockDb.clients = [
    {
      id: KELVIN_WONG_ID,
      slug: 'kelvin-wong',
      full_name: KELVIN_WONG_PERSONA.full_name,
      age: KELVIN_WONG_PERSONA.age,
      cohort: KELVIN_WONG_PERSONA.cohort,
      occupation: KELVIN_WONG_PERSONA.occupation,
      household_summary: KELVIN_WONG_PERSONA.household_summary,
      annual_income_hkd: KELVIN_WONG_PERSONA.annual_income_hkd,
      risk_profile: KELVIN_WONG_PERSONA.risk_profile,
      preferred_currency: 'HKD',
      days_since_last_contact: KELVIN_WONG_PERSONA.days_since_last_contact,
      digital_intent_score: KELVIN_WONG_PERSONA.digital_intent_score,
      lapse_risk_flag: false,
      is_seed_data: true,
    },
    {
      id: PATRICK_CHEUNG_ID,
      slug: 'patrick-cheung',
      full_name: PATRICK_BUNDLE.persona.full_name,
      age: PATRICK_BUNDLE.persona.age,
      cohort: PATRICK_BUNDLE.persona.cohort,
      occupation: PATRICK_BUNDLE.persona.occupation,
      household_summary: PATRICK_BUNDLE.persona.household_summary,
      annual_income_hkd: PATRICK_BUNDLE.persona.annual_income_hkd,
      risk_profile: PATRICK_BUNDLE.persona.risk_profile,
      preferred_currency: 'HKD',
      days_since_last_contact: PATRICK_BUNDLE.persona.days_since_last_contact,
      digital_intent_score: PATRICK_BUNDLE.persona.digital_intent_score,
      lapse_risk_flag: false,
      is_seed_data: true,
    },
  ]
  mockDb.holdings = KELVIN_WONG_PERSONA.holdings.map((h, i) => ({
    ...h,
    ...KELVIN_WONG_PERSONA.holding_meta[i],
    id: `k-h-${i}`,
    client_id: KELVIN_WONG_ID,
  }))
  mockDb.policies = KELVIN_WONG_PERSONA.policies.map((p, i) => ({
    ...p,
    ...KELVIN_WONG_PERSONA.policy_meta[i],
    id: `k-p-${i}`,
    client_id: KELVIN_WONG_ID,
    status: p.status ?? 'Active',
    tax_deductible: p.tax_deductible ?? false,
    covered_person: p.covered_person ?? 'Self',
  }))
  mockDb.goals = KELVIN_WONG_PERSONA.goals.map((g, i) => ({
    ...g,
    id: `k-g-${i}`,
    client_id: KELVIN_WONG_ID,
    monthly_contribution_hkd: g.monthly_contribution_hkd ?? 0,
  }))
  mockDb.cases = [
    {
      id: KELVIN_CASE_ID,
      case_number: 'CASE-2026-HK-0045',
      client_id: KELVIN_WONG_ID,
      plan_version: 1,
      status: 'Review Due',
      fact_find_snapshot: {},
      risk_profile_expires_at: '2025-10-01T00:00:00.000Z',
      updated_at: '2026-12-10T00:00:00.000Z',
    },
    {
      id: PATRICK_CASE_ID,
      case_number: PATRICK_BUNDLE.caseRecord.case_number,
      client_id: PATRICK_CHEUNG_ID,
      plan_version: 1,
      status: 'Review Due',
      fact_find_snapshot: {},
      risk_profile_expires_at: PATRICK_BUNDLE.caseRecord.risk_profile_expires_at,
      updated_at: '2026-12-11T00:00:00.000Z',
    },
  ]
  mockDb.proposals = [
    {
      id: KELVIN_PROPOSAL_ID,
      client_id: KELVIN_WONG_ID,
      case_id: KELVIN_CASE_ID,
      title: 'Kelvin Review Plan',
      status: 'Draft',
      rail_status: 'Draft',
      plan_version: 1,
      recommended_actions: [],
    },
    {
      id: PATRICK_PROPOSAL_ID,
      client_id: PATRICK_CHEUNG_ID,
      case_id: PATRICK_CASE_ID,
      title: 'Patrick Confidential Plan',
      status: 'Draft',
      rail_status: 'Draft',
      plan_version: 1,
      recommended_actions: [],
    },
  ]
  mockDb.consents = [
    { client_id: KELVIN_WONG_ID, pillar: 'ilp', shared_with_advisor: false, version: 1 },
    { client_id: KELVIN_WONG_ID, pillar: 'mpf', shared_with_advisor: true, version: 1 },
    { client_id: PATRICK_CHEUNG_ID, pillar: 'mpf', shared_with_advisor: false, version: 1 },
  ]
  mockDb.consent_events = []
  mockDb.case_timeline_events = [
    {
      id: 'tl-kelvin-1',
      client_id: KELVIN_WONG_ID,
      case_id: KELVIN_CASE_ID,
      pillar: 'life',
      actor_role: 'Advisor',
      event_type: 'review_started',
      title: 'Kelvin review started',
      status_badge: 'Fact',
      source_system: 'One Manulife',
      created_at: '2026-12-15T10:00:00.000Z',
    },
    {
      id: 'tl-patrick-1',
      client_id: PATRICK_CHEUNG_ID,
      case_id: PATRICK_CASE_ID,
      pillar: 'mpf',
      actor_role: 'Advisor',
      event_type: 'review_started',
      title: 'Patrick private timeline event',
      status_badge: 'Fact',
      source_system: 'One Manulife',
      created_at: '2026-12-15T11:00:00.000Z',
    },
  ]
  mockDb.external_policy_scans = []
  mockDb.health_claims = []
  mockDb.crm_notes = []
  mockDb.competitor_battlecards = []
  mockDb.demo_events = []

  mockEnrichedClients.clear()
  mockEnrichedClients.set(KELVIN_WONG_ID, {
    id: KELVIN_WONG_ID,
    slug: 'kelvin-wong',
    full_name: KELVIN_WONG_PERSONA.full_name,
    age: 45,
    cohort: 'cross_sell',
    occupation: 'Director',
    household_summary: 'Married',
    annual_income_hkd: 1680000,
    risk_profile: 'Balanced',
    preferred_currency: 'HKD',
    days_since_last_contact: 30,
    digital_intent_score: 91,
    lapse_risk_flag: false,
    is_seed_data: true,
    holdings: [],
    policies: [],
    goals: [],
    proposals: [],
    crm_notes: [],
    external_policy_scans: [],
    health: {
      overallScore: 65,
      totalAumHkd: 2990000,
      diversificationScore: 60,
      feeEfficiencyScore: 60,
      protectionScore: 70,
      goalFundingScore: 60,
      weightedFeePct: 1.8,
      asiaEquityPct: 50,
      flags: [],
      strengths: [],
      topActions: [],
    },
    tax: {
      vhisPremiumHkd: 0,
      qdapTvcContributionHkd: 0,
      vhisRemainingCapHkd: 8000,
      tvcQdapRemainingCapHkd: 60000,
      estimatedTaxSavingHkd: 10200,
    },
    drawdown: {
      totalCostBasisHkd: 0,
      totalMarketValueHkd: 0,
      unrealizedLossHkd: 0,
      unrealizedLossPct: 0,
      paths: [],
    },
    avatarVariant: 'mint',
  } as unknown as EnrichedClient)
  mockEnrichedClients.set(PATRICK_CHEUNG_ID, {
    ...mockEnrichedClients.get(KELVIN_WONG_ID)!,
    id: PATRICK_CHEUNG_ID,
    slug: 'patrick-cheung',
    full_name: 'Patrick Cheung',
  } as unknown as EnrichedClient)
}

function makeQueryBuilder(table: keyof MockDbState & string) {
  let op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'
  let payload: unknown = null
  const filters: Array<[string, string, unknown]> = []
  let isSingle = false
  let isMaybeSingle = false
  let headCount = false

  function rows() {
    const arr = (mockDb[table] as Array<Record<string, unknown>>) || []
    return arr.filter((row) =>
      filters.every(([kind, col, val]) => {
        if (kind === 'eq') return row[col] === val
        if (kind === 'in') return Array.isArray(val) && val.includes(row[col])
        if (kind === 'not_null') return row[col] !== null && row[col] !== undefined
        if (kind === 'or') return true
        return true
      }),
    )
  }

  function execute() {
    const tableErr = mockDb.tableErrors[table]
    if (tableErr) return { data: null, error: tableErr, count: 0 }

    const list = (mockDb[table] as Array<Record<string, unknown>>) || []
    if (op === 'insert') {
      mockDb.lastInserts.push({ table, payload })
      const items = (Array.isArray(payload) ? payload : [payload]).map((item, idx) => ({
        id: (item as Record<string, unknown>).id ?? `${table}-ins-${Date.now()}-${idx}`,
        created_at: new Date().toISOString(),
        ...(item as Record<string, unknown>),
      }))
      list.push(...items)
      return { data: isSingle || isMaybeSingle ? items[0] : items, error: null }
    }
    if (op === 'upsert') {
      mockDb.lastInserts.push({ table, payload })
      const items = (Array.isArray(payload) ? payload : [payload]).map((item) => ({
        ...(item as Record<string, unknown>),
      }))
      for (const item of items) {
        const idx = list.findIndex(
          (r) =>
            (item.id && r.id === item.id) ||
            (table === 'consents' && r.client_id === item.client_id && r.pillar === item.pillar),
        )
        if (idx >= 0) list[idx] = { ...list[idx], ...item }
        else list.push(item)
      }
      return { data: isSingle || isMaybeSingle ? items[0] : items, error: null }
    }
    if (op === 'update') {
      const patch = payload as Record<string, unknown>
      mockDb.lastUpdates.push({ table, patch, filters: [...filters] })
      const matched = rows()
      for (const row of matched) Object.assign(row, patch)
      if (isSingle) {
        return matched[0]
          ? { data: matched[0], error: null }
          : { data: null, error: { message: 'Not found' } }
      }
      if (isMaybeSingle) return { data: matched[0] ?? null, error: null }
      return { data: matched, error: null }
    }
    if (op === 'delete') {
      mockDb.lastDeletes.push({ table, filters: [...filters] })
      const matched = rows()
      mockDb[table] = list.filter((row) => !matched.includes(row)) as never
      return { data: matched, error: null }
    }

    mockDb.lastSelectFilters.push({ table, filters: [...filters] })
    const matched = rows()
    if (headCount) return { data: null, error: null, count: matched.length }
    if (isSingle) {
      return matched[0]
        ? { data: matched[0], error: null }
        : { data: null, error: { message: 'Not found' } }
    }
    if (isMaybeSingle) return { data: matched[0] ?? null, error: null }
    return { data: matched, error: null }
  }

  const builder: Record<string, unknown> = {
    select(_cols?: string, opts?: { count?: string; head?: boolean }) {
      if (opts?.head) headCount = true
      return builder
    },
    insert(data: unknown) {
      op = 'insert'
      payload = data
      return builder
    },
    update(data: unknown) {
      op = 'update'
      payload = data
      return builder
    },
    upsert(data: unknown) {
      op = 'upsert'
      payload = data
      return builder
    },
    delete() {
      op = 'delete'
      return builder
    },
    eq(col: string, val: unknown) {
      filters.push(['eq', col, val])
      return builder
    },
    in(col: string, val: unknown[]) {
      filters.push(['in', col, val])
      return builder
    },
    not(col: string, _operator: string, val: unknown) {
      if (val === null) filters.push(['not_null', col, val])
      return builder
    },
    or(expr: string) {
      filters.push(['or', 'or', expr])
      return builder
    },
    order() {
      return builder
    },
    limit() {
      return builder
    },
    single() {
      isSingle = true
      return Promise.resolve(execute())
    },
    maybeSingle() {
      isMaybeSingle = true
      return Promise.resolve(execute())
    },
    then(onFulfilled: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
      return Promise.resolve(execute()).then(onFulfilled, onRejected)
    },
  }
  return builder
}

vi.mock('@/lib/supabase', () => ({
  getSupabaseAdmin: () => ({
    from: (table: string) => makeQueryBuilder(table as keyof MockDbState & string),
  }),
}))

vi.mock('@/lib/enrich-client', () => ({
  getEnrichedClient: vi.fn(async (id: string) => {
    for (const c of mockEnrichedClients.values()) {
      if (c.id === id || c.slug === id) return c
    }
    return null
  }),
  listEnrichedClients: vi.fn(async () => Array.from(mockEnrichedClients.values())),
}))

vi.mock('@react-pdf/renderer', () => ({
  renderToBuffer: vi.fn(async () => Buffer.from('%PDF-1.4-mock')),
  Document: 'Document',
  Page: 'Page',
  Text: 'Text',
  View: 'View',
  StyleSheet: { create: (s: unknown) => s },
}))

import { POST as lifeEventsPost } from '@/app/api/life-events/route'
import { GET as externalPoliciesGet, POST as externalPoliciesPost } from '@/app/api/external-policies/route'
import { GET as proposalPdfGet } from '@/app/api/proposals/[id]/pdf/route'
import { GET as proposalsGet, POST as proposalsPost } from '@/app/api/proposals/route'
import { GET as casesGet, PATCH as casesPatch } from '@/app/api/cases/route'
import { GET as timelineGet, POST as timelinePost } from '@/app/api/timeline/route'
import { GET as telemetryGet, POST as telemetryPost } from '@/app/api/telemetry/route'
import { POST as aiActionPost } from '@/app/api/ai/[action]/route'
import { PATCH as consentsPatch } from '@/app/api/consents/route'
import { POST as railsSubmitPost } from '@/app/api/rails/submit/route'
import { GET as clientsGet, POST as clientsPost } from '@/app/api/clients/route'
import { POST as clientsResetPost } from '@/app/api/clients/reset/route'
import { POST as healthClaimsPost } from '@/app/api/health-claims/route'
import { POST as goalsPost } from '@/app/api/goals/route'
import { POST as advisorChatPost } from '@/app/api/ai/advisor-chat/route'

function makeReq(
  method: string,
  url: string,
  opts?: { body?: unknown; rawBody?: string; headers?: Record<string, string>; cookie?: string },
) {
  const headers: Record<string, string> = { ...(opts?.headers || {}) }
  if (opts?.cookie) headers.cookie = `${DEMO_AUTH_COOKIE}=${opts.cookie}`
  let body: string | undefined
  if (opts?.rawBody !== undefined) {
    body = opts.rawBody
    headers['content-type'] = headers['content-type'] || 'application/json'
  } else if (opts?.body !== undefined) {
    body = JSON.stringify(opts.body)
    headers['content-type'] = headers['content-type'] || 'application/json'
  }
  return new NextRequest(url, { method, headers, body })
}

describe('Task 3: api-helpers, CSV neutralization, and Vertex short-circuit', () => {
  const prevProject = process.env.GCP_PROJECT_ID
  const prevCreds = process.env.GCP_SERVICE_ACCOUNT_B64

  afterEach(() => {
    if (prevProject === undefined) delete process.env.GCP_PROJECT_ID
    else process.env.GCP_PROJECT_ID = prevProject
    if (prevCreds === undefined) delete process.env.GCP_SERVICE_ACCOUNT_B64
    else process.env.GCP_SERVICE_ACCOUNT_B64 = prevCreds
  })

  it('readJsonBody returns 400 on malformed JSON and apiErrorResponse returns 503 for missing runtime secrets', async () => {
    const { readJsonBody, apiErrorResponse } = await import('@/lib/api-helpers')
    const badReq = makeReq('POST', 'http://localhost:3000/api/test', { rawBody: '{invalid-json' })
    const parsed = await readJsonBody(badReq)
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) {
      expect(parsed.response.status).toBe(400)
      expect(await parsed.response.json()).toEqual({ error: 'Invalid JSON request body' })
    }

    const secretErrRes = apiErrorResponse(
      new Error('Missing runtime secret: SUPABASE_SERVICE_ROLE_KEY'),
      'Fallback error',
    )
    expect(secretErrRes.status).toBe(503)
    expect(await secretErrRes.json()).toEqual({
      error: 'Missing runtime secret: SUPABASE_SERVICE_ROLE_KEY',
    })

    const genericErrRes = apiErrorResponse(new Error('Boom'), 'Fallback error')
    expect(genericErrRes.status).toBe(500)
    expect(await genericErrRes.json()).toEqual({ error: 'Boom' })
  })

  it('buildBookOverviewCsv neutralizes CSV formula injection cells', () => {
    const basePriority = calculateClosingPriority({
      id: KELVIN_WONG_ID,
      full_name: '=CMD|calc!A0',
      age: 45,
      annual_income_hkd: 1000000,
      risk_profile: 'Balanced',
      holdings: [],
      policies: [],
    })
    const csv = buildBookOverviewCsv([
      {
        full_name: '=CMD|calc!A0',
        age: 45,
        caseNumber: '+SUM(1,2)',
        consentedAumHkd: 1000,
        priority: {
          ...basePriority,
          primaryTrigger: '-1+1',
          opportunityLabel: '@foo',
          recommendedFastTrackAction: '\tcmd',
        },
      },
    ])
    expect(csv).toContain("'=CMD|calc!A0")
    expect(csv).toContain("'+SUM(1,2)")
    expect(csv).toContain("'-1+1")
    expect(csv).toContain("'@foo")
    expect(csv).toContain("'\tcmd")
  })

  it('generateStructuredJson short-circuits in < 100ms when GCP creds are unset', async () => {
    delete process.env.GCP_PROJECT_ID
    delete process.env.GCP_SERVICE_ACCOUNT_B64
    const fallbackData = { ok: true, source: 'fallback' }
    const start = Date.now()
    const result = await generateStructuredJson({
      systemInstruction: 'Return JSON',
      userPrompt: 'Hello',
      fallbackData,
      timeoutMs: 300,
    })
    const elapsed = Date.now() - start
    expect(elapsed).toBeLessThan(100)
    expect(result.mode).toBe('auto_recovered')
    expect(result.data).toEqual(fallbackData)
  })
})

describe('Task 3: Client APIs, Cross-Client IDOR, Role Guards, Validation & Error Codes', () => {
  const prevPin = process.env.DEMO_ACCESS_PIN
  let kelvinCookie = ''
  let advisorCookie = ''

  beforeEach(async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    seedMockDb()
    kelvinCookie = await createDemoAuthCookieValue('246810', 'client', KELVIN_WONG_ID)
    advisorCookie = await createDemoAuthCookieValue('246810', 'advisor')
  })

  afterEach(() => {
    if (prevPin === undefined) delete process.env.DEMO_ACCESS_PIN
    else process.env.DEMO_ACCESS_PIN = prevPin
  })

  it('POST /api/life-events allows Kelvin on client surface without J3 spec tags and blocks Patrick (403)', async () => {
    const okRes = await lifeEventsPost(
      makeReq('POST', 'http://localhost:3000/api/life-events', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: { client_id: KELVIN_WONG_ID, case_id: KELVIN_CASE_ID, event_key: 'promotion_20' },
      }),
    )
    expect(okRes.status).toBe(200)
    const okJson = await okRes.json()
    expect(okJson.ok).toBe(true)

    const insertedEvent = mockDb.lastInserts.find((i) => i.table === 'case_timeline_events')?.payload as Record<string, unknown>
    expect(insertedEvent?.source_system).toBe('One Manulife Client App')
    expect(String(insertedEvent?.source_system)).not.toContain('Journey J3')

    const caseUpdate = mockDb.lastUpdates.find((u) => u.table === 'cases')?.patch
    const snapshot = caseUpdate?.fact_find_snapshot as Record<string, { label: string }>
    expect(snapshot?.latestLifeMilestone?.label).toBe('Client Reported Life Event')

    const idorRes = await lifeEventsPost(
      makeReq('POST', 'http://localhost:3000/api/life-events', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: { client_id: PATRICK_CHEUNG_ID, event_key: 'promotion_20' },
      }),
    )
    expect(idorRes.status).toBe(403)
  })

  it('GET & POST /api/external-policies allow Kelvin on client surface (masked) and block Patrick (403)', async () => {
    const getIdor = await externalPoliciesGet(
      makeReq('GET', `http://localhost:3000/api/external-policies?clientId=${PATRICK_CHEUNG_ID}`, {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
      }),
    )
    expect(getIdor.status).toBe(403)

    const postOk = await externalPoliciesPost(
      makeReq('POST', 'http://localhost:3000/api/external-policies', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: { client_id: KELVIN_WONG_ID, preset_id: 'preset-external-2' },
      }),
    )
    expect(postOk.status).toBe(200)
    const postJson = await postOk.json()
    expect(postJson.ok).toBe(true)
    expect(postJson.scan.display_provider_label).toBe('Existing External Policy')
    expect(postJson.scan.internal_battlecard_points).toEqual([])
    expect(JSON.stringify(postJson.scan)).not.toMatch(/\b(AIA|Prudential|Sun Life)\b/i)

    const postIdor = await externalPoliciesPost(
      makeReq('POST', 'http://localhost:3000/api/external-policies', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: { client_id: PATRICK_CHEUNG_ID, preset_id: 'preset-external-1' },
      }),
    )
    expect(postIdor.status).toBe(403)
  })

  it('GET /api/proposals/[id]/pdf blocks Kelvin from fetching Patrick proposal PDF (403)', async () => {
    const res = await proposalPdfGet(
      makeReq('GET', `http://localhost:3000/api/proposals/${PATRICK_PROPOSAL_ID}/pdf`, {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
      }),
      { params: Promise.resolve({ id: PATRICK_PROPOSAL_ID }) },
    )
    expect(res.status).toBe(403)
  })

  it('GET /api/cases scopes to Kelvin and PATCH /api/cases blocks bump_plan_version & cross-client updates (403)', async () => {
    const listRes = await casesGet(
      makeReq('GET', 'http://localhost:3000/api/cases', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
      }),
    )
    expect(listRes.status).toBe(200)
    const listJson = await listRes.json()
    expect(listJson.cases).toHaveLength(1)
    expect(listJson.cases[0].client_id).toBe(KELVIN_WONG_ID)

    const bumpRes = await casesPatch(
      makeReq('PATCH', 'http://localhost:3000/api/cases', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: { id: KELVIN_CASE_ID, action: 'bump_plan_version' },
      }),
    )
    expect(bumpRes.status).toBe(403)

    const idorPatch = await casesPatch(
      makeReq('PATCH', 'http://localhost:3000/api/cases', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: { id: PATRICK_CASE_ID, action: 'confirm_fact_find' },
      }),
    )
    expect(idorPatch.status).toBe(403)
  })

  it('GET /api/timeline blocks book-wide, cross-client clientId, and cross-client caseId; POST blocks cross-client (403)', async () => {
    const bookRes = await timelineGet(
      makeReq('GET', 'http://localhost:3000/api/timeline?limit=25', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
      }),
    )
    expect(bookRes.status).toBe(403)

    const crossClientRes = await timelineGet(
      makeReq('GET', `http://localhost:3000/api/timeline?clientId=${PATRICK_CHEUNG_ID}`, {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
      }),
    )
    expect(crossClientRes.status).toBe(403)

    const crossCaseRes = await timelineGet(
      makeReq('GET', `http://localhost:3000/api/timeline?caseId=${PATRICK_CASE_ID}`, {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
      }),
    )
    expect(crossCaseRes.status).toBe(403)

    const postIdor = await timelinePost(
      makeReq('POST', 'http://localhost:3000/api/timeline', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: {
          client_id: PATRICK_CHEUNG_ID,
          event_type: 'note',
          title: 'Spoof',
          status_badge: 'Fact',
          source_system: 'Test',
        },
      }),
    )
    expect(postIdor.status).toBe(403)
  })

  it('GET /api/telemetry blocks client (403) and returns 500 on Supabase error', async () => {
    const clientRes = await telemetryGet(
      makeReq('GET', 'http://localhost:3000/api/telemetry', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
      }),
    )
    expect(clientRes.status).toBe(403)

    mockDb.tableErrors.demo_events = { message: 'DB outage' }
    const errRes = await telemetryGet(
      makeReq('GET', 'http://localhost:3000/api/telemetry', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
      }),
    )
    expect(errRes.status).toBe(500)
  })

  it('POST /api/ai/brief and /debrief block client (403); /knowledge blocks cross-client (403)', async () => {
    const briefRes = await aiActionPost(
      makeReq('POST', 'http://localhost:3000/api/ai/brief', {
        headers: { 'x-demo-surface': 'client', 'x-forwarded-for': '203.0.113.101' },
        cookie: kelvinCookie,
        body: { clientId: KELVIN_WONG_ID, fallbackMode: true },
      }),
      { params: Promise.resolve({ action: 'brief' }) },
    )
    expect(briefRes.status).toBe(403)

    const debriefRes = await aiActionPost(
      makeReq('POST', 'http://localhost:3000/api/ai/debrief', {
        headers: { 'x-demo-surface': 'client', 'x-forwarded-for': '203.0.113.102' },
        cookie: kelvinCookie,
        body: { clientId: KELVIN_WONG_ID, transcript: 'Met client', fallbackMode: true },
      }),
      { params: Promise.resolve({ action: 'debrief' }) },
    )
    expect(debriefRes.status).toBe(403)

    const knowledgeIdor = await aiActionPost(
      makeReq('POST', 'http://localhost:3000/api/ai/knowledge', {
        headers: { 'x-demo-surface': 'client', 'x-forwarded-for': '203.0.113.103' },
        cookie: kelvinCookie,
        body: { clientId: PATRICK_CHEUNG_ID, question: 'Explain VHIS', fallbackMode: true },
      }),
      { params: Promise.resolve({ action: 'knowledge' }) },
    )
    expect(knowledgeIdor.status).toBe(403)
  })

  it('PATCH /api/consents blocks advisor toggling shared_with_advisor (403), allows requestAccess on advisor and toggle on client', async () => {
    const advisorToggle = await consentsPatch(
      makeReq('PATCH', 'http://localhost:3000/api/consents', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
        body: { clientId: KELVIN_WONG_ID, pillar: 'ilp', shared_with_advisor: true },
      }),
    )
    expect(advisorToggle.status).toBe(403)

    const advisorRequest = await consentsPatch(
      makeReq('PATCH', 'http://localhost:3000/api/consents', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
        body: { clientId: KELVIN_WONG_ID, pillar: 'ilp', requestAccess: true },
      }),
    )
    expect(advisorRequest.status).toBe(200)

    const clientToggle = await consentsPatch(
      makeReq('PATCH', 'http://localhost:3000/api/consents', {
        headers: { 'x-demo-surface': 'client' },
        cookie: advisorCookie,
        body: { clientId: KELVIN_WONG_ID, pillar: 'ilp', shared_with_advisor: true },
      }),
    )
    expect(clientToggle.status).toBe(200)
  })

  it('POST /api/rails/submit rejects client e-sign of an unsent draft and accepts a sent proposal', async () => {
    const draftAttempt = await railsSubmitPost(
      makeReq('POST', 'http://localhost:3000/api/rails/submit', {
        headers: { 'x-demo-surface': 'client' },
        cookie: advisorCookie,
        body: {
          action: 'client_esign',
          client_id: KELVIN_WONG_ID,
          proposal_id: KELVIN_PROPOSAL_ID,
        },
      }),
    )
    expect(draftAttempt.status).toBe(409)
    expect(mockDb.proposals.find((proposal) => proposal.id === KELVIN_PROPOSAL_ID)?.rail_status).toBe('Draft')

    const kelvinProposal = mockDb.proposals.find((proposal) => proposal.id === KELVIN_PROPOSAL_ID)
    if (kelvinProposal) {
      kelvinProposal.status = 'Sent'
      kelvinProposal.rail_status = 'Sent'
    }
    const sentAttempt = await railsSubmitPost(
      makeReq('POST', 'http://localhost:3000/api/rails/submit', {
        headers: { 'x-demo-surface': 'client' },
        cookie: advisorCookie,
        body: {
          action: 'client_esign',
          client_id: KELVIN_WONG_ID,
          case_id: KELVIN_CASE_ID,
          proposal_id: KELVIN_PROPOSAL_ID,
        },
      }),
    )
    expect(sentAttempt.status).toBe(200)
    expect(mockDb.proposals.find((proposal) => proposal.id === KELVIN_PROPOSAL_ID)?.rail_status).toBe(
      'Client Approved',
    )
  })

  it('POST /api/rails/submit scopes proposal updates by client_id and returns 404 when proposal belongs to another client', async () => {
    const res = await railsSubmitPost(
      makeReq('POST', 'http://localhost:3000/api/rails/submit', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
        body: {
          action: 'submit_to_rail',
          client_id: KELVIN_WONG_ID,
          proposal_id: PATRICK_PROPOSAL_ID,
        },
      }),
    )
    expect(res.status).toBe(404)
    const patrickProposal = mockDb.proposals.find((p) => p.id === PATRICK_PROPOSAL_ID)
    expect(patrickProposal?.rail_status).toBe('Draft')
  })

  it('POST /api/clients validates age/income/opening_balance; health-claims rejects <=0; goals rejects invalid targetYear', async () => {
    const badAge = await clientsPost(
      makeReq('POST', 'http://localhost:3000/api/clients', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
        body: { full_name: 'Bad Age', age: -5 },
      }),
    )
    expect(badAge.status).toBe(400)

    const badIncome = await clientsPost(
      makeReq('POST', 'http://localhost:3000/api/clients', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
        body: { full_name: 'Bad Income', annual_income_hkd: -100 },
      }),
    )
    expect(badIncome.status).toBe(400)

    const badClaim = await healthClaimsPost(
      makeReq('POST', 'http://localhost:3000/api/health-claims', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: {
          client_id: KELVIN_WONG_ID,
          diagnosis_or_treatment_private: 'Checkup',
          provider_name: 'Clinic',
          amount_hkd: -50,
        },
      }),
    )
    expect(badClaim.status).toBe(400)

    const badGoal = await goalsPost(
      makeReq('POST', 'http://localhost:3000/api/goals', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: {
          client_id: KELVIN_WONG_ID,
          title: 'Future Goal',
          target_amount_hkd: 100000,
          target_year: 1999,
        },
      }),
    )
    expect(badGoal.status).toBe(400)
  })

  it('GET /api/clients?id= returns 403 for cross-client id and 400 on malformed JSON in routes', async () => {
    const crossClient = await clientsGet(
      makeReq('GET', `http://localhost:3000/api/clients?id=${PATRICK_CHEUNG_ID}`, {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
      }),
    )
    expect(crossClient.status).toBe(403)

    const malformed = await clientsPost(
      makeReq('POST', 'http://localhost:3000/api/clients', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
        rawBody: '{bad json',
      }),
    )
    expect(malformed.status).toBe(400)
  })

  it('POST /api/clients/reset restores Kelvin Wong policies with original Annual Cheque payment_mode', async () => {
    mockDb.policies = mockDb.policies.map((p) => ({
      ...p,
      payment_mode: 'Autopay (Pending Bank Confirmation)',
    }))
    const res = await clientsResetPost(
      makeReq('POST', 'http://localhost:3000/api/clients/reset', {
        headers: { 'x-demo-surface': 'advisor' },
        cookie: advisorCookie,
      }),
    )
    expect(res.status).toBe(200)
    const kelvinPolicies = mockDb.policies.filter((p) => p.client_id === KELVIN_WONG_ID)
    expect(kelvinPolicies.length).toBe(KELVIN_WONG_PERSONA.policies.length)
    expect(kelvinPolicies.every((p) => p.payment_mode === 'Annual Cheque')).toBe(true)
  })

  it('POST /api/ai/advisor-chat fail-safe book answers follow the asked chip topic', async () => {
    const expiredRes = await advisorChatPost(
      makeReq('POST', 'http://localhost:3000/api/ai/advisor-chat', {
        headers: { 'x-demo-surface': 'advisor', 'x-forwarded-for': '203.0.113.122' },
        cookie: advisorCookie,
        body: {
          question: 'Which clients across my 20-client book have expired risk profiles or >50% HK/China concentration?',
          scope: 'book',
          failSafeMode: true,
        },
      }),
    )
    const consentRes = await advisorChatPost(
      makeReq('POST', 'http://localhost:3000/api/ai/advisor-chat', {
        headers: { 'x-demo-surface': 'advisor', 'x-forwarded-for': '203.0.113.123' },
        cookie: advisorCookie,
        body: {
          question: 'Which clients have unshared pillars where I should send a value-exchange consent request?',
          scope: 'book',
          failSafeMode: true,
        },
      }),
    )
    expect(expiredRes.status).toBe(200)
    expect(consentRes.status).toBe(200)
    const expired = (await expiredRes.json()) as { answer?: string }
    const consent = (await consentRes.json()) as { answer?: string }
    expect(expired.answer).toMatch(/Expired Risk Profiles/)
    expect(expired.answer).toMatch(/ILP concentration flags/)
    expect(consent.answer).toMatch(/Partial Consent Opportunities/)
    expect(consent.answer).not.toEqual(expired.answer)
  })

  it('POST /api/ai/advisor-chat returns 400 when selected-client scope has no clientId', async () => {
    const res = await advisorChatPost(
      makeReq('POST', 'http://localhost:3000/api/ai/advisor-chat', {
        headers: { 'x-demo-surface': 'advisor', 'x-forwarded-for': '203.0.113.121' },
        cookie: advisorCookie,
        body: { question: 'Prep this meeting', scope: 'client', failSafeMode: true },
      }),
    )
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Client is required for selected-client questions' })
  })

  it('POST /api/ai/advisor-chat throws/returns 500 when a book query returns an error', async () => {
    mockDb.tableErrors.holdings = { message: 'Holdings query failed' }
    const res = await advisorChatPost(
      makeReq('POST', 'http://localhost:3000/api/ai/advisor-chat', {
        headers: { 'x-demo-surface': 'advisor', 'x-forwarded-for': '203.0.113.120' },
        cookie: advisorCookie,
        body: { question: 'Top clients?', scope: 'book', failSafeMode: true },
      }),
    )
    expect(res.status).toBe(500)
  })

  it('POST /api/life-events rejects a foreign case_id with 403 without mutating client, case, or timeline', async () => {
    const res = await lifeEventsPost(
      makeReq('POST', 'http://localhost:3000/api/life-events', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: { client_id: KELVIN_WONG_ID, case_id: PATRICK_CASE_ID, event_key: 'promotion_20' },
      }),
    )
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: 'Forbidden: case_id does not belong to client' })
    expect(mockDb.lastUpdates).toEqual([])
    expect(mockDb.lastInserts).toEqual([])
  })

  it('PATCH /api/consents rejects toggling shared_with_advisor when x-demo-surface is co_browse (403)', async () => {
    const coBrowseToggle = await consentsPatch(
      makeReq('PATCH', 'http://localhost:3000/api/consents', {
        headers: { 'x-demo-surface': 'co_browse' },
        cookie: advisorCookie,
        body: { clientId: KELVIN_WONG_ID, pillar: 'ilp', shared_with_advisor: true },
      }),
    )
    expect(coBrowseToggle.status).toBe(403)
  })

  it('POST /api/telemetry allows authenticated client logging own client_id and rejects cross-client client_id (403)', async () => {
    const ownRes = await telemetryPost(
      makeReq('POST', 'http://localhost:3000/api/telemetry', {
        headers: { 'x-demo-surface': 'client', 'x-forwarded-for': '203.0.113.150' },
        cookie: kelvinCookie,
        body: {
          session_id: 'sess-kelvin-1',
          client_id: KELVIN_WONG_ID,
          event_name: 'consent_toggle',
        },
      }),
    )
    expect(ownRes.status).toBe(200)
    expect(await ownRes.json()).toEqual({ ok: true })

    const crossRes = await telemetryPost(
      makeReq('POST', 'http://localhost:3000/api/telemetry', {
        headers: { 'x-demo-surface': 'client', 'x-forwarded-for': '203.0.113.151' },
        cookie: kelvinCookie,
        body: {
          session_id: 'sess-kelvin-1',
          client_id: PATRICK_CHEUNG_ID,
          event_name: 'consent_toggle',
        },
      }),
    )
    expect(crossRes.status).toBe(403)
  })

  it('POST /api/timeline, /api/external-policies, and /api/rails/submit reject foreign case_id with 403', async () => {
    const timelineRes = await timelinePost(
      makeReq('POST', 'http://localhost:3000/api/timeline', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: {
          client_id: KELVIN_WONG_ID,
          case_id: PATRICK_CASE_ID,
          event_type: 'note',
          title: 'Test',
          status_badge: 'Fact',
          source_system: 'Test',
        },
      }),
    )
    expect(timelineRes.status).toBe(403)

    const extRes = await externalPoliciesPost(
      makeReq('POST', 'http://localhost:3000/api/external-policies', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: {
          client_id: KELVIN_WONG_ID,
          case_id: PATRICK_CASE_ID,
          preset_id: 'preset-external-1',
        },
      }),
    )
    expect(extRes.status).toBe(403)

    const railRes = await railsSubmitPost(
      makeReq('POST', 'http://localhost:3000/api/rails/submit', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: {
          action: 'empf_handoff',
          client_id: KELVIN_WONG_ID,
          case_id: PATRICK_CASE_ID,
        },
      }),
    )
    expect(railRes.status).toBe(403)
    expect(mockDb.lastInserts).toEqual([])
  })

  it('POST /api/proposals rejects malformed JSON (400) and rejects a foreign case_id (403)', async () => {
    const malformedRes = await proposalsPost(
      makeReq('POST', 'http://localhost:3000/api/proposals', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        rawBody: '{bad-json',
      }),
    )
    expect(malformedRes.status).toBe(400)
    expect(await malformedRes.json()).toEqual({ error: 'Invalid JSON request body' })

    const foreignCaseRes = await proposalsPost(
      makeReq('POST', 'http://localhost:3000/api/proposals', {
        headers: { 'x-demo-surface': 'client' },
        cookie: kelvinCookie,
        body: {
          client_id: KELVIN_WONG_ID,
          case_id: PATRICK_CASE_ID,
          title: 'Cross-client case attempt',
        },
      }),
    )
    expect(foreignCaseRes.status).toBe(403)
    expect(await foreignCaseRes.json()).toEqual({ error: 'Forbidden: case_id does not belong to client' })
    expect(mockDb.lastInserts).toEqual([])
  })

  it('GET /api/proposals resolves a slug-bound client.kelvin-wong session and slug query param to canonical UUIDs', async () => {
    const slugCookie = await createDemoAuthCookieValue('246810', 'client', 'kelvin-wong')
    const sessionRes = await proposalsGet(
      makeReq('GET', 'http://localhost:3000/api/proposals', {
        headers: { 'x-demo-surface': 'client' },
        cookie: slugCookie,
      }),
    )
    expect(sessionRes.status).toBe(200)
    const sessionJson = await sessionRes.json()
    expect(sessionJson.proposals).toHaveLength(1)
    expect(sessionJson.proposals[0].client_id).toBe(KELVIN_WONG_ID)

    const sessionQuery = mockDb.lastSelectFilters.find((entry) => entry.table === 'proposals')
    expect(sessionQuery).toBeDefined()
    const sessionClientFilter = sessionQuery!.filters.find(([, col]) => col === 'client_id')
    expect(sessionClientFilter).toBeDefined()
    expect(['eq', 'in']).toContain(sessionClientFilter![0])
    const filterValues = Array.isArray(sessionClientFilter![2])
      ? sessionClientFilter![2]
      : [sessionClientFilter![2]]
    expect(filterValues).toContain(KELVIN_WONG_ID)
    expect(filterValues).not.toContain('kelvin-wong')

    mockDb.lastSelectFilters = []
    const queryRes = await proposalsGet(
      makeReq('GET', 'http://localhost:3000/api/proposals?clientId=kelvin-wong', {
        headers: { 'x-demo-surface': 'client' },
        cookie: slugCookie,
      }),
    )
    expect(queryRes.status).toBe(200)
    const queryJson = await queryRes.json()
    expect(queryJson.proposals).toHaveLength(1)
    expect(queryJson.proposals[0].client_id).toBe(KELVIN_WONG_ID)

    const paramQuery = mockDb.lastSelectFilters.find((entry) => entry.table === 'proposals')
    const paramClientFilter = paramQuery!.filters.find(([, col]) => col === 'client_id')
    const paramValues = Array.isArray(paramClientFilter![2])
      ? paramClientFilter![2]
      : [paramClientFilter![2]]
    expect(paramValues).toContain(KELVIN_WONG_ID)
    expect(paramValues).not.toContain('kelvin-wong')
  })
})

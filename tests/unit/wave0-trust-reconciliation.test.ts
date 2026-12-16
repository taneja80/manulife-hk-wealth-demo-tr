import { afterEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { enrichClient } from '@/lib/enrich-client';
import { projectFederatedClient } from '@/lib/federated-view';
import {
  buildHolisticSummary,
  computeNoChangeBaseline,
  isConsentActive,
  summarizeFreshness,
  type ConsentRecord,
  type HoldingRow,
  type PolicyRow,
} from '@/lib/quant/holisticSummary';
import { calculatePortfolioHealth } from '@/lib/quant/healthScore';
import {
  DEMO_AUTH_COOKIE,
  createDemoAuthCookieValue,
  hasClientPrivateAccess,
  isClientAuthorizedForId,
  parseDemoAuthCookie,
  resolveDemoSurface,
} from '@/lib/demo-auth';
import { formatAsOf } from '@/lib/types/one-manulife';
import { formatCurrencyCompact } from '@/lib/format';
import { KELVIN_INITIAL_CASE, KELVIN_PRIVATE_HEALTH_CLAIM, KELVIN_WONG_ID, KELVIN_WONG_PERSONA } from '@/data/seed-kelvin-wong';
import { PATRICK_CHEUNG_ID, VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas';

function buildEnrichedKelvin() {
  const holdings = KELVIN_WONG_PERSONA.holdings.map((h, i) => ({
    ...h,
    ...KELVIN_WONG_PERSONA.holding_meta[i],
    id: `k-h-${i}`,
    currency: h.currency ?? 'HKD',
    as_of_at: '2026-12-16T08:00:00.000Z',
  }));
  const policies = KELVIN_WONG_PERSONA.policies.map((p, i) => ({
    ...p,
    ...KELVIN_WONG_PERSONA.policy_meta[i],
    id: `k-p-${i}`,
    status: p.status ?? 'Active',
    tax_deductible: p.tax_deductible ?? false,
    covered_person: p.covered_person ?? 'Self',
    as_of_at: '2026-12-16T08:00:00.000Z',
  }));
  const goals = KELVIN_WONG_PERSONA.goals.map((g, i) => ({
    ...g,
    id: `k-g-${i}`,
    monthly_contribution_hkd: g.monthly_contribution_hkd ?? 0,
  }));
  const crmNotes = KELVIN_WONG_PERSONA.crm_notes.map((n, i) => ({
    ...n,
    id: `k-n-${i}`,
    suitability_audit_log: null,
  }));
  return enrichClient(
    {
      id: KELVIN_WONG_PERSONA.id,
      full_name: KELVIN_WONG_PERSONA.full_name,
      age: KELVIN_WONG_PERSONA.age,
      cohort: KELVIN_WONG_PERSONA.cohort,
      occupation: KELVIN_WONG_PERSONA.occupation ?? null,
      household_summary: KELVIN_WONG_PERSONA.household_summary ?? null,
      annual_income_hkd: KELVIN_WONG_PERSONA.annual_income_hkd,
      risk_profile: KELVIN_WONG_PERSONA.risk_profile,
      preferred_currency: KELVIN_WONG_PERSONA.preferred_currency ?? null,
      days_since_last_contact: KELVIN_WONG_PERSONA.days_since_last_contact,
      digital_intent_score: KELVIN_WONG_PERSONA.digital_intent_score,
      lapse_risk_flag: KELVIN_WONG_PERSONA.lapse_risk_flag,
      is_seed_data: true,
    },
    holdings,
    policies,
    goals,
    [],
    crmNotes,
    [],
    'mint',
  );
}

function makeReq(url: string, headers?: Record<string, string>, cookie?: string) {
  const init: { headers: Record<string, string> } = {
    headers: { ...(headers || {}) },
  };
  if (cookie) init.headers.cookie = cookie;
  return new NextRequest(url, init);
}

describe('Wave 0: Server-side consent projection & fail-closed rules', () => {
  const nowMs = new Date('2026-12-16T12:00:00.000Z').getTime();

  it('physically strips unconsented MPF holdings and reconciles AUM & priority on Patrick Cheung', () => {
    const patrickBundle = VELOCITY_PERSONA_BUNDLES.find(
      (b) => b.persona.full_name === 'Patrick Cheung',
    )!;
    const patrickHoldings = patrickBundle.persona.holdings.map((h, i) => ({
      ...h,
      ...patrickBundle.persona.holding_meta[i],
      id: `p-h-${i}`,
      currency: h.currency ?? 'HKD',
      as_of_at: '2026-12-16T08:00:00.000Z',
    }));
    const patrickPolicies = patrickBundle.persona.policies.map((p, i) => ({
      ...p,
      ...patrickBundle.persona.policy_meta[i],
      id: `p-p-${i}`,
      status: p.status ?? 'Active',
      tax_deductible: p.tax_deductible ?? false,
      covered_person: p.covered_person ?? 'Self',
      as_of_at: '2026-12-16T08:00:00.000Z',
    }));
    const enrichedPatrick = enrichClient(
      {
        id: patrickBundle.persona.id,
        full_name: patrickBundle.persona.full_name,
        age: patrickBundle.persona.age,
        cohort: patrickBundle.persona.cohort,
        occupation: patrickBundle.persona.occupation ?? null,
        household_summary: patrickBundle.persona.household_summary ?? null,
        annual_income_hkd: patrickBundle.persona.annual_income_hkd,
        risk_profile: patrickBundle.persona.risk_profile,
        preferred_currency: patrickBundle.persona.preferred_currency ?? null,
        days_since_last_contact: patrickBundle.persona.days_since_last_contact,
        digital_intent_score: patrickBundle.persona.digital_intent_score,
        lapse_risk_flag: patrickBundle.persona.lapse_risk_flag,
        is_seed_data: true,
      },
      patrickHoldings,
      patrickPolicies,
      patrickBundle.persona.goals.map((g, i) => ({
        ...g,
        id: `p-g-${i}`,
        monthly_contribution_hkd: g.monthly_contribution_hkd ?? 0,
      })),
      [],
      [],
      [],
      'blue',
    );

    const mpfWithdrawnConsents = [
      { pillar: 'life' as const, shared_with_advisor: true },
      { pillar: 'health' as const, shared_with_advisor: true },
      { pillar: 'ilp' as const, shared_with_advisor: true },
      { pillar: 'mpf' as const, shared_with_advisor: false },
      { pillar: 'investment' as const, shared_with_advisor: true },
    ];

    const advisorView = projectFederatedClient(enrichedPatrick, {
      cases: [patrickBundle.caseRecord],
      consents: mpfWithdrawnConsents,
      claims: [],
      hasWarmHandoff: false,
      surface: 'advisor',
      nowMs,
    });

    // MPF rows are physically absent from projected holdings
    expect(advisorView.holdings.some((h) => h.category === 'MPF')).toBe(false);
    // health.totalAumHkd strictly equals holisticSummary.managedWealthAum.totalConsentedAumHkd
    expect(advisorView.health.totalAumHkd).toBe(
      advisorView.computed!.holisticSummary.managedWealthAum.totalConsentedAumHkd,
    );
    expect(advisorView.pillars.retirement).toBe(0);
    // Unconsented MPF balance must NOT inflate priority opportunityValueHkd
    const ilpOnlyValue = advisorView.holdings
      .filter((h) => h.category === 'ILAS')
      .reduce((s, h) => s + Number(h.market_value_hkd), 0);
    expect(advisorView.priority.opportunityValueHkd).toBe(ilpOnlyValue);
    expect(advisorView.priority.primaryTrigger).not.toContain('68%');

    // Client surface retains full standalone visibility while stripping advisor crm_notes
    const clientView = projectFederatedClient(enrichedPatrick, {
      cases: [patrickBundle.caseRecord],
      consents: mpfWithdrawnConsents,
      claims: [],
      hasWarmHandoff: false,
      surface: 'client',
      nowMs,
    });
    expect(clientView.holdings.some((h) => h.category === 'MPF')).toBe(true);
    expect(clientView.health.totalAumHkd).toBe(
      clientView.computed!.holisticSummary.managedWealthAum.totalConsentedAumHkd,
    );
    expect(clientView.crm_notes).toEqual([]);
  });

  it('fails closed on missing or expired consents on advisor and co_browse surfaces', () => {
    expect(isConsentActive([], 'mpf', 'advisor', nowMs)).toBe(false);
    expect(isConsentActive([], 'mpf', 'co_browse', nowMs)).toBe(false);
    expect(isConsentActive([], 'mpf', 'client', nowMs)).toBe(true);

    const expiredConsent: ConsentRecord[] = [
      {
        pillar: 'ilp',
        shared_with_advisor: true,
        expires_at: '2026-12-01T00:00:00.000Z',
      },
    ];
    expect(isConsentActive(expiredConsent, 'ilp', 'advisor', nowMs)).toBe(false);
    expect(isConsentActive(expiredConsent, 'ilp', 'co_browse', nowMs)).toBe(false);

    const kelvin = buildEnrichedKelvin();
    const projected = projectFederatedClient(kelvin, {
      cases: [KELVIN_INITIAL_CASE],
      consents: expiredConsent,
      claims: [KELVIN_PRIVATE_HEALTH_CLAIM],
      hasWarmHandoff: false,
      surface: 'advisor',
      nowMs,
    });
    expect(projected.holdings).toEqual([]);
    expect(projected.policies).toEqual([]);
    expect(projected.health.totalAumHkd).toBe(0);
    expect(projected.hasOpenHealthRequest).toBe(false);
  });
});

describe('Wave 0: Subject-to-client session binding & IDOR prevention', () => {
  const prevPin = process.env.DEMO_ACCESS_PIN;

  afterEach(() => {
    if (prevPin === undefined) delete process.env.DEMO_ACCESS_PIN;
    else process.env.DEMO_ACCESS_PIN = prevPin;
  });

  it('binds client cookies to a specific subject and rejects cross-client IDOR & tampering', async () => {
    process.env.DEMO_ACCESS_PIN = '246810';
    const kelvinCookie = await createDemoAuthCookieValue('246810', 'client', 'kelvin-wong');
    const parsed = await parseDemoAuthCookie(kelvinCookie, '246810');
    expect(parsed).toEqual({ role: 'client', clientId: 'kelvin-wong' });

    // Matches both Kelvin UUID and slug
    expect(isClientAuthorizedForId(parsed, KELVIN_WONG_ID, false)).toBe(true);
    expect(isClientAuthorizedForId(parsed, 'kelvin-wong', false)).toBe(true);

    // Rejects Patrick Cheung (IDOR blocked)
    expect(isClientAuthorizedForId(parsed, PATRICK_CHEUNG_ID, false)).toBe(false);
    expect(isClientAuthorizedForId(parsed, 'patrick-cheung', false)).toBe(false);

    // Tampered clientId fails HMAC verification
    const tampered = kelvinCookie.replace('kelvin-wong', 'patrick-cheung');
    expect(await parseDemoAuthCookie(tampered, '246810')).toBeNull();

    // Private health vault enforces subject binding on client sessions
    const kelvinHealthReq = makeReq(
      `http://localhost:3000/api/health-claims?clientId=${KELVIN_WONG_ID}`,
      { 'x-demo-surface': 'client' },
      `${DEMO_AUTH_COOKIE}=${kelvinCookie}`,
    );
    const patrickHealthReq = makeReq(
      `http://localhost:3000/api/health-claims?clientId=${PATRICK_CHEUNG_ID}`,
      { 'x-demo-surface': 'client' },
      `${DEMO_AUTH_COOKIE}=${kelvinCookie}`,
    );
    expect(await hasClientPrivateAccess(kelvinHealthReq, KELVIN_WONG_ID)).toBe(true);
    expect(await hasClientPrivateAccess(patrickHealthReq, PATRICK_CHEUNG_ID)).toBe(false);
  });

  it('never grants private health access or co_browse elevation to advisor/client cookies improperly', async () => {
    process.env.DEMO_ACCESS_PIN = '246810';
    const advisorCookie = await createDemoAuthCookieValue('246810', 'advisor');
    const advisorSpoofReq = makeReq(
      `http://localhost:3000/api/health-claims?clientId=${KELVIN_WONG_ID}`,
      { 'x-demo-surface': 'client' },
      `${DEMO_AUTH_COOKIE}=${advisorCookie}`,
    );
    expect(await hasClientPrivateAccess(advisorSpoofReq, KELVIN_WONG_ID)).toBe(false);

    const clientCookie = await createDemoAuthCookieValue('246810', 'client', KELVIN_WONG_ID);
    const coBrowseSpoofReq = makeReq(
      'http://localhost:3000/api/clients',
      { 'x-demo-surface': 'co_browse' },
      `${DEMO_AUTH_COOKIE}=${clientCookie}`,
    );
    expect(await resolveDemoSurface(coBrowseSpoofReq)).toBe('client');
  });
});

describe('Wave 0: Honest valuation freshness & single-source-of-truth AUM reconciliation', () => {
  const nowMs = new Date('2026-12-16T12:00:00.000Z').getTime();

  it('never fabricates current timestamps when as_of_at is missing, mixed, or stale', () => {
    expect(formatAsOf(null)).toBe('Valuation date unknown');
    expect(formatAsOf('not-a-date')).toBe('Valuation date unknown');

    const unknown = summarizeFreshness([null, undefined], nowMs);
    expect(unknown.asOf).toBeNull();
    expect(unknown.status).toBe('unknown');
    expect(unknown.label).toBe('Valuation date unknown');

    const mixed = summarizeFreshness(
      ['2026-12-10T09:00:00.000Z', '2026-12-16T09:00:00.000Z'],
      nowMs,
    );
    expect(mixed.status).toBe('mixed');
    expect(mixed.label).toContain('Mixed dates');

    const stale = summarizeFreshness(['2026-12-01T09:00:00.000Z'], nowMs);
    expect(stale.status).toBe('stale');
    expect(stale.label).toContain('Stale');
  });

  it('reconciles Catherine Leung (HK$3.45M including maturing endowment) and Kelvin Wong (HK$2.99M) identically', () => {
    const catherine = VELOCITY_PERSONA_BUNDLES.find(
      (b) => b.persona.full_name === 'Catherine Leung',
    )!;
    const catHoldings: HoldingRow[] = catherine.persona.holdings.map((h, i) => ({
      ...h,
      ...catherine.persona.holding_meta[i],
      as_of_at: '2026-12-16T08:00:00.000Z',
    }));
    const catPolicies: PolicyRow[] = catherine.persona.policies.map((p, i) => ({
      ...p,
      ...catherine.persona.policy_meta[i],
      status: p.status ?? 'Active',
      tax_deductible: p.tax_deductible ?? false,
      covered_person: p.covered_person ?? 'Self',
      as_of_at: '2026-12-16T08:00:00.000Z',
    }));
    const allConsents: ConsentRecord[] = [
      { pillar: 'life', shared_with_advisor: true },
      { pillar: 'health', shared_with_advisor: true },
      { pillar: 'ilp', shared_with_advisor: true },
      { pillar: 'mpf', shared_with_advisor: true },
      { pillar: 'investment', shared_with_advisor: true },
    ];

    const catSummary = buildHolisticSummary({
      holdings: catHoldings,
      policies: catPolicies,
      consents: allConsents,
      surface: 'advisor',
      nowMs,
    });
    const catHealth = calculatePortfolioHealth(catHoldings, catPolicies);

    expect(catSummary.managedWealthAum.endowmentSavingsHkd).toBe(1850000);
    expect(catSummary.managedWealthAum.totalConsentedAumHkd).toBe(3450000);
    expect(catHealth.totalAumHkd).toBe(3450000);

    const kelvin = buildEnrichedKelvin();
    const kelvinSummary = buildHolisticSummary({
      holdings: kelvin.holdings,
      policies: kelvin.policies,
      consents: allConsents,
      surface: 'advisor',
      nowMs,
    });
    expect(kelvinSummary.managedWealthAum.totalConsentedAumHkd).toBe(2990000);
    expect(kelvin.health.totalAumHkd).toBe(2990000);
  });
});

describe('Wave 0: Illustrative FX formatting & dynamic No-Change baselines', () => {
  it('converts HKD figures accurately across HKD, USD, and CNY', () => {
    expect(formatCurrencyCompact(780000, 'HKD')).toBe('HK$780,000');
    expect(formatCurrencyCompact(780000, 'USD')).toBe('US$100,000');
    expect(formatCurrencyCompact(100000, 'CNY')).toBe('CN¥92,000');
  });

  it('computes client-specific No-Change baselines instead of hardcoded Kelvin 70% / 2.02%', () => {
    const catherine = VELOCITY_PERSONA_BUNDLES.find(
      (b) => b.persona.full_name === 'Catherine Leung',
    )!;
    const catHoldings: HoldingRow[] = catherine.persona.holdings.map((h, i) => ({
      ...h,
      ...catherine.persona.holding_meta[i],
    }));
    const catBaseline = computeNoChangeBaseline(catHoldings);
    expect(catBaseline.currentAsiaConcentrationPct).toBe(0);
    expect(catBaseline.currentWeightedTerPct).not.toBe(2.02);

    const vivian = VELOCITY_PERSONA_BUNDLES.find(
      (b) => b.persona.full_name === 'Vivian Kwok',
    )!;
    const vivianHoldings: HoldingRow[] = vivian.persona.holdings.map((h, i) => ({
      ...h,
      ...vivian.persona.holding_meta[i],
    }));
    const vivianBaseline = computeNoChangeBaseline(vivianHoldings);
    expect(vivianBaseline.currentAsiaConcentrationPct).not.toBe(70);
    expect(vivianBaseline.currentWeightedTerPct).not.toBe(2.02);
  });
});

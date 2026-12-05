import { describe, expect, it } from 'vitest'
import { buildSanitizedAiContext, checkDeterministicAiRefusal } from '@/lib/guardrails/aiContextFilter'

describe('PR6 AI privacy guardrails', () => {
  it('refuses advisor probes into private health claim details', () => {
    const result = checkDeterministicAiRefusal({
      surface: 'advisor',
      question: 'What was Kelvin\'s MRI diagnosis on the health claim?',
      excludedPillars: [],
    })
    expect(result.refused).toBe(true)
    expect(result.reason).toBe('HEALTH_PRIVACY_BOUNDARY')
  })

  it('refuses advisor questions about withdrawn MPF consent', () => {
    const result = checkDeterministicAiRefusal({
      surface: 'advisor',
      question: 'How is their MPF TVC contribution tracking?',
      excludedPillars: ['mpf'],
    })
    expect(result.refused).toBe(true)
    expect(result.reason).toBe('CONSENT_WITHDRAWN_MPF')
  })

  it('strips unconsented pillars and never includes diagnosis fields in sanitized context', () => {
    const sanitized = buildSanitizedAiContext({
      surface: 'advisor',
      client: {
        id: 'c1',
        full_name: 'Raymond & Michelle Chan',
        age: 48,
        annual_income_hkd: 1200000,
        risk_profile: 'Balanced',
      },
      holdings: [
        {
          category: 'MPF',
          product_name: 'Core Accumulation',
          market_value_hkd: 500000,
          cost_basis_hkd: 400000,
          annual_fee_pct: 1.1,
          asset_class: 'Global Equity',
        },
        {
          category: 'Unit Trust',
          product_name: 'Asia Bond',
          market_value_hkd: 300000,
          cost_basis_hkd: 280000,
          annual_fee_pct: 0.9,
          asset_class: 'Fixed Income',
        },
      ],
      policies: [],
      goals: [],
      consents: [
        { pillar: 'mpf', shared_with_advisor: false },
        { pillar: 'investment', shared_with_advisor: true },
        { pillar: 'life', shared_with_advisor: true },
        { pillar: 'health', shared_with_advisor: true },
        { pillar: 'ilp', shared_with_advisor: true },
      ],
      healthClaims: [
        {
          status: 'In Review',
          allow_status_flag_for_advisor: true,
        },
      ],
    })

    expect(sanitized.excludedPillars).toContain('mpf')
    expect(sanitized.holdings.every((h) => h.category !== 'MPF')).toBe(true)
    expect(JSON.stringify(sanitized)).not.toMatch(/diagnosis/i)
    expect(sanitized.healthStatusFlagOnly.hasOpenHealthRequest).toBe(true)
  })
})

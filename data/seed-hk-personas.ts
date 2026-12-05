import { deterministicUuid, isoDaysFromToday } from './ids'
import type { Cohort, CrmNote, Goal, Holding, Policy, Proposal, SeedPersona as CanonicalSeedPersona } from '@/lib/types'

const hid = (slug: string, key: string) => deterministicUuid(`${slug}:holding:${key}`)
const pid = (slug: string, key: string) => deterministicUuid(`${slug}:policy:${key}`)
const gid = (slug: string, key: string) => deterministicUuid(`${slug}:goal:${key}`)
const nid = (slug: string, key: string) => deterministicUuid(`${slug}:note:${key}`)
const prid = (slug: string, key: string) => deterministicUuid(`${slug}:proposal:${key}`)

function holding(slug: string, key: string, row: Omit<Holding, 'id'>): Holding {
  return { id: hid(slug, key), ...row }
}
function policy(slug: string, key: string, row: Omit<Policy, 'id'>): Policy {
  return { id: pid(slug, key), ...row }
}
function goal(slug: string, key: string, row: Omit<Goal, 'id'>): Goal {
  return { id: gid(slug, key), ...row }
}
function note(slug: string, key: string, row: Omit<CrmNote, 'id'>): CrmNote {
  return { id: nid(slug, key), ...row }
}

function persona(input: Omit<CanonicalSeedPersona, 'id' | 'is_seed_data'>): CanonicalSeedPersona {
  return { ...input, id: deterministicUuid(`client:${input.slug}`), is_seed_data: true }
}

const hkd = 'HKD'

export const SEED_PERSONAS: CanonicalSeedPersona[] = [
  persona({
    slug: 'kenneth-wong',
    full_name: 'Kenneth Wong',
    age: 56,
    cohort: 'difficult_conversation',
    occupation: 'Regional Operations Director',
    household_summary: 'Kowloon household. Legacy ILAS is the reason this meeting cannot be postponed.',
    annual_income_hkd: 960000,
    risk_profile: 'Balanced',
    preferred_currency: hkd,
    days_since_last_contact: 18,
    digital_intent_score: 41,
    lapse_risk_flag: false,
    holdings: [
      holding('kenneth-wong', 'ilas', { category: 'ILAS', product_name: 'Legacy China Equity ILAS', currency: hkd, market_value_hkd: 2150000, cost_basis_hkd: 3002793, annual_fee_pct: 2.35, asset_class: 'HK/China Equity', maturity_date: null }),
      holding('kenneth-wong', 'mpf', { category: 'MPF', product_name: 'MPF Core Accumulation', currency: hkd, market_value_hkd: 1850000, cost_basis_hkd: 1720000, annual_fee_pct: 1.25, asset_class: 'Global Equity', maturity_date: null }),
      holding('kenneth-wong', 'cash', { category: 'MPF', pillar: 'mpf', product_name: 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)', source_system: 'HK Retirement / eMPF', currency: hkd, market_value_hkd: 280000, cost_basis_hkd: 280000, annual_fee_pct: 0.72, asset_class: 'Money Market', maturity_date: null }),
    ],
    policies: [
      policy('kenneth-wong', 'vhis', { policy_type: 'VHIS', plan_name: 'Standard VHIS', sum_assured_hkd: 420000, annual_premium_hkd: 4800, status: 'Active', tax_deductible: true, covered_person: 'Self' }),
    ],
    goals: [goal('kenneth-wong', 'retire', { title: 'Retirement income at 65', target_amount_hkd: 8000000, current_allocated_hkd: 1850000, target_year: 2035, monthly_contribution_hkd: 8000 })],
    proposals: [
      {
        id: '22222222-2222-4222-8222-000000000001',
        client_id: deterministicUuid('client:kenneth-wong'),
        title: 'ILAS Drawdown Recovery: Path B Pivot to Global Income',
        initiated_by: 'Advisor',
        status: 'Draft',
        recommended_actions: [
          { actionType: 'Switch', description: 'Switch 40% of Greater China ILAS sleeve into Global Multi-Asset Diversified Income Fund', amountHkd: 688000 },
          { actionType: 'Switch', description: 'Rebalance 50% of HK Equity MPF into Global Equity & DIS Core Accumulation', amountHkd: 675000 },
        ],
        projected_impact: { annualFeeDeltaPct: -0.42, estimatedTaxSavingHkd: 10200, monthlyIncomeBoostHkd: 14500, protectionGapClosedHkd: 0 },
        advisor_suitability_rationale: 'Reduces single-market HK/China concentration from 76% to 42% ahead of 2032 retirement while generating monthly income without locking in a full policy surrender penalty.',
        pdf_email_draft: 'Dear Kenneth,\n\nThe attached note sets out a drawdown recovery discussion. Nothing is switched unless you approve it in writing.\n\nBest,\nAlex Cheung',
        is_seed_data: true,
      } satisfies Proposal,
    ],
    crm_notes: [note('kenneth-wong', 'last', { channel: 'Face-to-Face', summary: 'Kenneth asked to pause ILAS reviews after the China equity drawdown. He has not opened the last statement.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'grace-cheung',
    full_name: 'Grace Cheung',
    age: 49,
    cohort: 'difficult_conversation',
    occupation: 'School Principal',
    household_summary: 'Mid-Levels household. Unit-trust fees and overlap are the quiet leak in the book.',
    annual_income_hkd: 840000,
    risk_profile: 'Moderate',
    preferred_currency: hkd,
    days_since_last_contact: 40,
    digital_intent_score: 36,
    lapse_risk_flag: false,
    holdings: [
      holding('grace-cheung', 'ut', { category: 'Unit Trust', product_name: 'HK & Greater China Equity Fund', currency: hkd, market_value_hkd: 1450000, cost_basis_hkd: 1794554, annual_fee_pct: 2.15, asset_class: 'HK/China Equity', maturity_date: null }),
      holding('grace-cheung', 'endow', { category: 'Endowment', product_name: 'Participating Endowment', currency: hkd, market_value_hkd: 950000, cost_basis_hkd: 980000, annual_fee_pct: 1.6, asset_class: 'Fixed Income', maturity_date: '2030-04-01' }),
      holding('grace-cheung', 'mpf', { category: 'MPF', product_name: 'MPF Balanced Fund', currency: hkd, market_value_hkd: 400000, cost_basis_hkd: 410000, annual_fee_pct: 1.2, asset_class: 'Global Equity', maturity_date: null }),
    ],
    policies: [
      policy('grace-cheung', 'vhis', { policy_type: 'VHIS', plan_name: 'VHIS Flexi', sum_assured_hkd: 500000, annual_premium_hkd: 6000, status: 'Active', tax_deductible: true, covered_person: 'Self' }),
      policy('grace-cheung', 'ci', { policy_type: 'Critical Illness', plan_name: 'CI Care', sum_assured_hkd: 800000, annual_premium_hkd: 12000, status: 'Active', tax_deductible: false, covered_person: 'Self' }),
    ],
    goals: [goal('grace-cheung', 'fees', { title: 'Cut overlapping fund fees', target_amount_hkd: 200000, current_allocated_hkd: 0, target_year: 2027, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('grace-cheung', 'last', { channel: 'Telephone', summary: 'Grace said the unit-trust statement “feels like paying rent to stay invested.”', suitability_audit_log: null })],
  }),
  persona({
    slug: 'victor-leung',
    full_name: 'Victor Leung',
    age: 43,
    cohort: 'difficult_conversation',
    occupation: 'Technology Product Lead',
    household_summary: 'No personal critical illness cover. Equity book is concentrated in HK and technology.',
    annual_income_hkd: 1800000,
    risk_profile: 'Growth',
    preferred_currency: hkd,
    days_since_last_contact: 55,
    digital_intent_score: 22,
    lapse_risk_flag: false,
    holdings: [
      holding('victor-leung', 'tech', { category: 'Unit Trust', product_name: 'HK / Technology Equity Sleeve', currency: hkd, market_value_hkd: 3200000, cost_basis_hkd: 4129032, annual_fee_pct: 1.45, asset_class: 'HK/China Equity', maturity_date: null }),
      holding('victor-leung', 'mpf', { category: 'MPF', product_name: 'MPF Growth Fund', currency: hkd, market_value_hkd: 900000, cost_basis_hkd: 860000, annual_fee_pct: 1.1, asset_class: 'Global Equity', maturity_date: null }),
    ],
    policies: [
      policy('victor-leung', 'term', { policy_type: 'Term Life', plan_name: 'Basic Term Life', sum_assured_hkd: 2000000, annual_premium_hkd: 6000, status: 'Active', tax_deductible: false, covered_person: 'Self' }),
    ],
    goals: [goal('victor-leung', 'family', { title: 'Income replacement for 10 years', target_amount_hkd: 12000000, current_allocated_hkd: 2000000, target_year: 2036, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('victor-leung', 'last', { channel: 'Email/PDF', summary: 'Victor declined a CI conversation last quarter and asked to “stay in the names he knows.”', suitability_audit_log: null })],
  }),
  persona({
    slug: 'raymond-michelle-chan',
    full_name: 'Raymond & Michelle Chan',
    age: 44,
    cohort: 'cross_sell',
    occupation: 'Dual-income professional household',
    household_summary: 'Joint household ages 44 / 42. Four MPF accounts, HK$1.2M over-allocated in MPF Conservative (SHK125), one basic VHIS.',
    annual_income_hkd: 1450000,
    risk_profile: 'Moderate',
    preferred_currency: hkd,
    days_since_last_contact: 21,
    digital_intent_score: 58,
    lapse_risk_flag: false,
    holdings: [
      holding('raymond-michelle-chan', 'mpf1', { category: 'MPF', product_name: 'Employer MPF — Raymond', currency: hkd, market_value_hkd: 620000, cost_basis_hkd: 540000, annual_fee_pct: 1.35, asset_class: 'Global Equity', maturity_date: null }),
      holding('raymond-michelle-chan', 'mpf2', { category: 'MPF', product_name: 'Employer MPF — Michelle', currency: hkd, market_value_hkd: 540000, cost_basis_hkd: 490000, annual_fee_pct: 1.4, asset_class: 'Global Equity', maturity_date: null }),
      holding('raymond-michelle-chan', 'mpf3', { category: 'MPF', product_name: 'Preserved MPF Account A', currency: hkd, market_value_hkd: 480000, cost_basis_hkd: 450000, annual_fee_pct: 1.55, asset_class: 'HK/China Equity', maturity_date: null }),
      holding('raymond-michelle-chan', 'mpf4', { category: 'MPF', product_name: 'Preserved MPF Account B', currency: hkd, market_value_hkd: 460000, cost_basis_hkd: 430000, annual_fee_pct: 1.5, asset_class: 'Multi-Asset Income', maturity_date: null }),
      holding('raymond-michelle-chan', 'cash', { category: 'MPF', pillar: 'mpf', product_name: 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)', source_system: 'HK Retirement / eMPF', currency: hkd, market_value_hkd: 1200000, cost_basis_hkd: 1200000, annual_fee_pct: 0.72, asset_class: 'Money Market', maturity_date: null }),
      holding('raymond-michelle-chan', 'ut', { category: 'Unit Trust', product_name: 'Global Balanced Fund', currency: hkd, market_value_hkd: 1500000, cost_basis_hkd: 1450000, annual_fee_pct: 1.15, asset_class: 'Multi-Asset Income', maturity_date: null }),
    ],
    policies: [
      policy('raymond-michelle-chan', 'vhis', { policy_type: 'VHIS', plan_name: 'Basic VHIS — one insured', sum_assured_hkd: 200000, annual_premium_hkd: 3600, status: 'Active', tax_deductible: true, covered_person: 'Self' }),
      policy('raymond-michelle-chan', 'term', { policy_type: 'Term Life', plan_name: 'Family Term Life', sum_assured_hkd: 3000000, annual_premium_hkd: 9000, status: 'Active', tax_deductible: false, covered_person: 'Household' }),
    ],
    goals: [goal('raymond-michelle-chan', 'tax', { title: 'Use household QDAP/TVC allowance', target_amount_hkd: 120000, current_allocated_hkd: 0, target_year: 2027, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('raymond-michelle-chan', 'last', { channel: 'Face-to-Face', summary: 'Michelle asked whether the four MPF accounts can be simplified before the next tax filing.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'mei-ling-ho',
    full_name: 'Madam Mei-Ling Ho',
    age: 63,
    cohort: 'cross_sell',
    occupation: 'Retired retailer',
    household_summary: 'Endowment matures in 38 days. Most other wealth sits in over-allocated MPF Conservative Fund (SHK125).',
    annual_income_hkd: 420000,
    risk_profile: 'Conservative',
    preferred_currency: hkd,
    days_since_last_contact: 12,
    digital_intent_score: 33,
    lapse_risk_flag: false,
    holdings: [
      holding('mei-ling-ho', 'endow', { category: 'Endowment', product_name: 'Maturing Participating Endowment', currency: hkd, market_value_hkd: 2800000, cost_basis_hkd: 2650000, annual_fee_pct: 1.4, asset_class: 'Fixed Income', maturity_date: isoDaysFromToday(38) }),
      holding('mei-ling-ho', 'td', { category: 'MPF', pillar: 'mpf', product_name: 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)', source_system: 'HK Retirement / eMPF', currency: hkd, market_value_hkd: 3400000, cost_basis_hkd: 3400000, annual_fee_pct: 0.72, asset_class: 'Money Market', maturity_date: null }),
    ],
    policies: [
      policy('mei-ling-ho', 'vhis', { policy_type: 'VHIS', plan_name: 'VHIS Standard Plus', sum_assured_hkd: 800000, annual_premium_hkd: 9000, status: 'Active', tax_deductible: true, covered_person: 'Self' }),
      policy('mei-ling-ho', 'wl', { policy_type: 'Whole Life', plan_name: 'Whole of Life', sum_assured_hkd: 1500000, annual_premium_hkd: 0, status: 'Active', tax_deductible: false, covered_person: 'Self' }),
    ],
    goals: [goal('mei-ling-ho', 'income', { title: 'Monthly income after maturity', target_amount_hkd: 18000, current_allocated_hkd: 0, target_year: 2027, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('mei-ling-ho', 'last', { channel: 'Telephone', summary: 'Mei-Ling will not move the maturity into another equity fund. She asked for something she can explain to her daughter.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'david-lin',
    full_name: 'David Lin',
    age: 52,
    cohort: 'cross_sell',
    occupation: 'GBA trading company owner',
    household_summary: 'USD Savings Plan, CNY funds and LifeCo accumulated policy dividends. Estate liquidity is the open question.',
    annual_income_hkd: 2400000,
    risk_profile: 'Balanced',
    preferred_currency: 'USD',
    days_since_last_contact: 60,
    digital_intent_score: 28,
    lapse_risk_flag: false,
    holdings: [
      holding('david-lin', 'usd', { category: 'Endowment', product_name: 'USD Savings Plan', currency: 'USD', market_value_hkd: 6200000, cost_basis_hkd: 5900000, annual_fee_pct: 1.3, asset_class: 'Fixed Income', maturity_date: null }),
      holding('david-lin', 'cny', { category: 'Unit Trust', product_name: 'CNY Bond & Equity Funds', currency: 'CNY', market_value_hkd: 2900000, cost_basis_hkd: 3100000, annual_fee_pct: 1.25, asset_class: 'HK/China Equity', maturity_date: null }),
      holding('david-lin', 'cash', { category: 'Endowment', pillar: 'life', product_name: 'LifeCo Accumulated Policy Dividends', source_system: 'LifeCo Policy Admin', currency: 'USD', market_value_hkd: 2500000, cost_basis_hkd: 2500000, annual_fee_pct: 0, asset_class: 'Fixed Income', maturity_date: null }),
    ],
    policies: [
      policy('david-lin', 'term', { policy_type: 'Term Life', plan_name: 'Estate Liquidity Term', sum_assured_hkd: 8000000, annual_premium_hkd: 28000, status: 'Active', tax_deductible: false, covered_person: 'Self' }),
    ],
    goals: [goal('david-lin', 'estate', { title: 'Estate liquidity in HKD', target_amount_hkd: 8000000, current_allocated_hkd: 8000000, target_year: 2032, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('david-lin', 'last', { channel: 'Face-to-Face', summary: 'David wants the 360° view in HKD, USD and CNY before any switch.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'chloe-tam',
    full_name: 'Chloe Tam',
    age: 28,
    cohort: 'long_tail',
    occupation: 'Marketing executive',
    household_summary: 'Orphaned long-tail client. Three MPF fragments plus SHK125 over-allocation; Phase One MPF Full Portability (21 Dec 2026 · eMPF) is the consolidation window. VHIS relationship is cold.',
    annual_income_hkd: 360000,
    risk_profile: 'Moderate',
    preferred_currency: hkd,
    days_since_last_contact: 120,
    digital_intent_score: 96,
    lapse_risk_flag: false,
    holdings: [
      holding('chloe-tam', 'mpf1', { category: 'MPF', product_name: 'Current Employer MPF', currency: hkd, market_value_hkd: 110000, cost_basis_hkd: 100000, annual_fee_pct: 1.45, asset_class: 'Global Equity', maturity_date: null }),
      holding('chloe-tam', 'mpf2', { category: 'MPF', product_name: 'Preserved MPF — previous employer', currency: hkd, market_value_hkd: 80000, cost_basis_hkd: 76000, annual_fee_pct: 1.6, asset_class: 'HK/China Equity', maturity_date: null }),
      holding('chloe-tam', 'mpf3', { category: 'MPF', product_name: 'Preserved MPF — internship', currency: hkd, market_value_hkd: 50000, cost_basis_hkd: 48000, annual_fee_pct: 1.55, asset_class: 'Global Equity', maturity_date: null }),
      holding('chloe-tam', 'cash', { category: 'MPF', pillar: 'mpf', product_name: 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)', source_system: 'HK Retirement / eMPF', currency: hkd, market_value_hkd: 420000, cost_basis_hkd: 420000, annual_fee_pct: 0.72, asset_class: 'Money Market', maturity_date: null }),
    ],
    policies: [
      policy('chloe-tam', 'vhis', { policy_type: 'VHIS', plan_name: 'Orphaned VHIS Standard', sum_assured_hkd: 300000, annual_premium_hkd: 2400, status: 'Active', tax_deductible: true, covered_person: 'Self' }),
    ],
    goals: [goal('chloe-tam', 'mpf', { title: 'Consolidate MPF and start TVC', target_amount_hkd: 60000, current_allocated_hkd: 0, target_year: 2027, monthly_contribution_hkd: 2000 })],
    proposals: [
      {
        id: prid('chloe-tam', 'draft'),
        client_id: deterministicUuid('client:chloe-tam'),
        title: 'MPF health-check draft',
        initiated_by: 'Client',
        status: 'Draft',
        recommended_actions: [
          { actionType: 'MPF', description: 'Consolidate three MPF accounts and review the default fund overlap.', amountHkd: 240000 },
          { actionType: 'TVC', description: 'Start a modest TVC so the salaries-tax cap is not left unused.', amountHkd: 24000 },
        ],
        projected_impact: { annualFeeDeltaPct: -0.3, estimatedTaxSavingHkd: 4080, monthlyIncomeBoostHkd: 0 },
        advisor_suitability_rationale: 'Client-initiated draft from the MPF health-check nudge. Advisor suitability sign-off is still required. No execution has been requested.',
        pdf_email_draft: 'Dear Chloe,\n\nThank you for sharing your MPF draft. I will review the three accounts with you before anything is changed.\n\nBest,\nAlex Cheung',
        is_seed_data: true,
      } satisfies Proposal,
    ],
    crm_notes: [note('chloe-tam', 'signal', { channel: 'Digital Signal', summary: 'Chloe submitted an MPF health-check draft from the long-tail nudge and asked for a phone call.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'jason-sarah-lam',
    full_name: 'Jason & Sarah Lam',
    age: 34,
    cohort: 'long_tail',
    occupation: 'Dual-income household, new TKO mortgage',
    household_summary: 'Joint household ages 34 / 33. New HK$6.8M TKO mortgage and a growing family.',
    annual_income_hkd: 1100000,
    risk_profile: 'Balanced',
    preferred_currency: hkd,
    days_since_last_contact: 15,
    digital_intent_score: 64,
    lapse_risk_flag: false,
    holdings: [
      holding('jason-sarah-lam', 'mpf', { category: 'MPF', product_name: 'Household MPF', currency: hkd, market_value_hkd: 620000, cost_basis_hkd: 540000, annual_fee_pct: 1.3, asset_class: 'Global Equity', maturity_date: null }),
      holding('jason-sarah-lam', 'cash', { category: 'MPF', pillar: 'mpf', product_name: 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)', source_system: 'HK Retirement / eMPF', currency: hkd, market_value_hkd: 380000, cost_basis_hkd: 380000, annual_fee_pct: 0.72, asset_class: 'Money Market', maturity_date: null }),
    ],
    policies: [
      policy('jason-sarah-lam', 'term', { policy_type: 'Term Life', plan_name: 'HK$1M Term Life', sum_assured_hkd: 1000000, annual_premium_hkd: 2800, status: 'Active', tax_deductible: false, covered_person: 'Self' }),
      policy('jason-sarah-lam', 'vhis', { policy_type: 'VHIS', plan_name: 'Basic VHIS', sum_assured_hkd: 250000, annual_premium_hkd: 3200, status: 'Active', tax_deductible: true, covered_person: 'Self' }),
    ],
    goals: [goal('jason-sarah-lam', 'mortgage', { title: 'Protect the mortgage and new child', target_amount_hkd: 6800000, current_allocated_hkd: 1000000, target_year: 2046, monthly_contribution_hkd: 3000 })],
    proposals: [],
    crm_notes: [note('jason-sarah-lam', 'life', { channel: 'Digital Signal', summary: 'Life-event nudge opened after the TKO completion date was logged.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'marcus-yeung',
    full_name: 'Marcus Yeung',
    age: 40,
    cohort: 'long_tail',
    occupation: 'Sales manager',
    household_summary: 'Critical illness policy is inside a 14-day grace period. SIP remains small.',
    annual_income_hkd: 720000,
    risk_profile: 'Moderate',
    preferred_currency: hkd,
    days_since_last_contact: 9,
    digital_intent_score: 48,
    lapse_risk_flag: true,
    holdings: [
      holding('marcus-yeung', 'sip', { category: 'Unit Trust', product_name: 'Monthly SIP Global Equity', currency: hkd, market_value_hkd: 310000, cost_basis_hkd: 300000, annual_fee_pct: 1.5, asset_class: 'Global Equity', maturity_date: null }),
      holding('marcus-yeung', 'mpf', { category: 'MPF', product_name: 'MPF Balanced', currency: hkd, market_value_hkd: 280000, cost_basis_hkd: 260000, annual_fee_pct: 1.35, asset_class: 'Multi-Asset Income', maturity_date: null }),
    ],
    policies: [
      policy('marcus-yeung', 'ci', { policy_type: 'Critical Illness', plan_name: 'CI Cover — grace period', sum_assured_hkd: 1200000, annual_premium_hkd: 18000, status: 'Grace Period', tax_deductible: false, covered_person: 'Self' }),
    ],
    goals: [goal('marcus-yeung', 'keep', { title: 'Keep CI in force', target_amount_hkd: 18000, current_allocated_hkd: 0, target_year: 2026, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('marcus-yeung', 'grace', { channel: 'Telephone', summary: 'Premium bounced. Marcus has 14 days before the CI policy lapses.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'priya-nair',
    full_name: 'Dr. Priya Nair',
    age: 39,
    cohort: 'hnw_nextgen',
    occupation: 'Specialist physician',
    household_summary: 'Global ETF book and no personal CI or medical plan.',
    annual_income_hkd: 2800000,
    risk_profile: 'Growth',
    preferred_currency: hkd,
    days_since_last_contact: 25,
    digital_intent_score: 30,
    lapse_risk_flag: false,
    holdings: [
      holding('priya-nair', 'etf', { category: 'ETF', product_name: 'Global Equity ETFs', currency: hkd, market_value_hkd: 7800000, cost_basis_hkd: 7200000, annual_fee_pct: 0.22, asset_class: 'Global Equity', maturity_date: null }),
    ],
    policies: [],
    goals: [goal('priya-nair', 'income', { title: 'Replace specialist income for 5 years', target_amount_hkd: 14000000, current_allocated_hkd: 0, target_year: 2034, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('priya-nair', 'gap', { channel: 'Face-to-Face', summary: 'Priya self-insures medical costs today and has no critical illness contract.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'sophia-lau',
    full_name: 'Sophia Lau',
    age: 26,
    cohort: 'hnw_nextgen',
    occupation: 'Next-generation beneficiary',
    household_summary: 'Inherited legacy bond and whole-life book. She wants an ESG tilt without surrendering the policies.',
    annual_income_hkd: 480000,
    risk_profile: 'Moderate',
    preferred_currency: hkd,
    days_since_last_contact: 70,
    digital_intent_score: 70,
    lapse_risk_flag: false,
    holdings: [
      holding('sophia-lau', 'bond', { category: 'Endowment', product_name: 'Inherited legacy bond / whole-life book', currency: hkd, market_value_hkd: 4800000, cost_basis_hkd: 4500000, annual_fee_pct: 1.1, asset_class: 'Fixed Income', maturity_date: null }),
    ],
    policies: [
      policy('sophia-lau', 'wl', { policy_type: 'Whole Life', plan_name: 'Inherited Whole Life', sum_assured_hkd: 3000000, annual_premium_hkd: 0, status: 'Active', tax_deductible: false, covered_person: 'Self' }),
    ],
    goals: [goal('sophia-lau', 'esg', { title: 'Shift new money toward ESG', target_amount_hkd: 1000000, current_allocated_hkd: 0, target_year: 2030, monthly_contribution_hkd: 8000 })],
    proposals: [],
    crm_notes: [note('sophia-lau', 'esg', { channel: 'Digital Signal', summary: 'Sophia opened the ESG sandbox and saved a draft mix.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'arjun-mehta',
    full_name: 'Arjun Mehta',
    age: 46,
    cohort: 'hnw_nextgen',
    occupation: 'Family office principal',
    household_summary: 'Offshore UCITS, MPF, and a family VHIS Flexi. Several goals run in parallel.',
    annual_income_hkd: 2200000,
    risk_profile: 'Balanced',
    preferred_currency: hkd,
    days_since_last_contact: 33,
    digital_intent_score: 44,
    lapse_risk_flag: false,
    holdings: [
      holding('arjun-mehta', 'ucits', { category: 'Unit Trust', product_name: 'Offshore UCITS blend', currency: 'USD', market_value_hkd: 6400000, cost_basis_hkd: 6100000, annual_fee_pct: 0.9, asset_class: 'Global Equity', maturity_date: null }),
      holding('arjun-mehta', 'mpf', { category: 'MPF', product_name: 'MPF', currency: hkd, market_value_hkd: 1650000, cost_basis_hkd: 1500000, annual_fee_pct: 1.15, asset_class: 'Multi-Asset Income', maturity_date: null }),
    ],
    policies: [
      policy('arjun-mehta', 'vhis', { policy_type: 'VHIS', plan_name: 'Family VHIS Flexi', sum_assured_hkd: 1500000, annual_premium_hkd: 18000, status: 'Active', tax_deductible: true, covered_person: 'Family' }),
    ],
    goals: [
      goal('arjun-mehta', 'edu', { title: 'Education fund', target_amount_hkd: 4000000, current_allocated_hkd: 1600000, target_year: 2034, monthly_contribution_hkd: 15000 }),
      goal('arjun-mehta', 'retire', { title: 'Retirement', target_amount_hkd: 20000000, current_allocated_hkd: 6400000, target_year: 2042, monthly_contribution_hkd: 20000 }),
    ],
    proposals: [],
    crm_notes: [note('arjun-mehta', 'bot', { channel: 'Digital Signal', summary: 'Arjun asked the knowledge guide about VHIS tax treatment for a family plan.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'catherine-kwok',
    full_name: 'Catherine Kwok',
    age: 51,
    cohort: 'specialized',
    occupation: 'Hospital administrator',
    household_summary: 'Planning a longevity floor past age 95. MPF includes a TVC top-up.',
    annual_income_hkd: 1600000,
    risk_profile: 'Balanced',
    preferred_currency: hkd,
    days_since_last_contact: 20,
    digital_intent_score: 26,
    lapse_risk_flag: false,
    holdings: [
      holding('catherine-kwok', 'bal', { category: 'Unit Trust', product_name: 'Balanced multi-asset', currency: hkd, market_value_hkd: 5200000, cost_basis_hkd: 4900000, annual_fee_pct: 1.05, asset_class: 'Multi-Asset Income', maturity_date: null }),
      holding('catherine-kwok', 'mpf', { category: 'MPF', product_name: 'MPF + TVC balance', currency: hkd, market_value_hkd: 2300000, cost_basis_hkd: 2100000, annual_fee_pct: 1.0, asset_class: 'Multi-Asset Income', maturity_date: null }),
    ],
    policies: [
      policy('catherine-kwok', 'vhis', { policy_type: 'VHIS', plan_name: 'Wellness Platinum VHIS', sum_assured_hkd: 2000000, annual_premium_hkd: 15000, status: 'Active', tax_deductible: true, covered_person: 'Self' }),
    ],
    goals: [goal('catherine-kwok', 'tvc', { title: 'TVC top-up', target_amount_hkd: 60000, current_allocated_hkd: 30000, target_year: 2027, monthly_contribution_hkd: 2500 })],
    proposals: [],
    crm_notes: [note('catherine-kwok', 'long', { channel: 'Face-to-Face', summary: 'Catherine wants income that still exists if she lives past 95.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'peter-chan',
    full_name: 'Uncle Peter Chan',
    age: 68,
    cohort: 'specialized',
    occupation: 'Retired',
    household_summary: 'Over-allocated MPF Conservative Fund (SHK125) and a basic ward hospital plan. Medical inflation is the erosion risk.',
    annual_income_hkd: 180000,
    risk_profile: 'Conservative',
    preferred_currency: hkd,
    days_since_last_contact: 100,
    digital_intent_score: 12,
    lapse_risk_flag: false,
    holdings: [
      holding('peter-chan', 'td', { category: 'MPF', pillar: 'mpf', product_name: 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)', source_system: 'HK Retirement / eMPF', currency: hkd, market_value_hkd: 9500000, cost_basis_hkd: 9500000, annual_fee_pct: 0.72, asset_class: 'Money Market', maturity_date: null }),
    ],
    policies: [
      policy('peter-chan', 'ward', { policy_type: 'VHIS', plan_name: 'Basic Ward Hospital Plan', sum_assured_hkd: 300000, annual_premium_hkd: 5000, status: 'Active', tax_deductible: true, covered_person: 'Self' }),
    ],
    goals: [goal('peter-chan', 'income', { title: 'Three-bucket safe income', target_amount_hkd: 30000, current_allocated_hkd: 0, target_year: 2027, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('peter-chan', 'ward', { channel: 'Telephone', summary: 'Peter will not discuss equity. He will discuss whether a ward plan still covers a private hospital.', suitability_audit_log: null })],
  }),
  persona({
    slug: 'daniel-wu',
    full_name: 'Daniel Wu',
    age: 37,
    cohort: 'specialized',
    occupation: 'Pre-IPO technology lead',
    household_summary: 'Wealth is mostly illiquid pre-IPO / ESOP. Basic term life only.',
    annual_income_hkd: 2000000,
    risk_profile: 'Aggressive',
    preferred_currency: hkd,
    days_since_last_contact: 14,
    digital_intent_score: 55,
    lapse_risk_flag: false,
    holdings: [
      holding('daniel-wu', 'esop', { category: 'ETF', product_name: 'Pre-IPO / ESOP (illiquid)', currency: hkd, market_value_hkd: 8500000, cost_basis_hkd: 8500000, annual_fee_pct: 0, asset_class: 'Global Equity', maturity_date: null }),
      holding('daniel-wu', 'cash', { category: 'MPF', pillar: 'mpf', product_name: 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)', source_system: 'HK Retirement / eMPF', currency: hkd, market_value_hkd: 400000, cost_basis_hkd: 400000, annual_fee_pct: 0.72, asset_class: 'Money Market', maturity_date: null }),
    ],
    policies: [
      policy('daniel-wu', 'term', { policy_type: 'Term Life', plan_name: 'Basic Term Life', sum_assured_hkd: 1000000, annual_premium_hkd: 4000, status: 'Active', tax_deductible: false, covered_person: 'Self' }),
    ],
    goals: [goal('daniel-wu', 'liquidity', { title: 'Pre-liquidity architecture', target_amount_hkd: 8500000, current_allocated_hkd: 400000, target_year: 2028, monthly_contribution_hkd: 0 })],
    proposals: [],
    crm_notes: [note('daniel-wu', 'ipo', { channel: 'Face-to-Face', summary: 'Daniel cannot sell the ESOP. The conversation is about what to arrange before a liquidity event.', suitability_audit_log: null })],
  }),
]

export function personaByName(fullName: string): CanonicalSeedPersona | undefined {
  return SEED_PERSONAS.find((person) => person.full_name === fullName)
}

/**
 * Structural persona shape used by the One Manulife hero seed.
 * The 15 HK personas keep the canonical SeedPersona in lib/types.
 */
export type SeedPersona = {
  id: string
  slug?: string
  full_name: string
  age: number
  cohort: string
  occupation?: string
  household_summary?: string
  annual_income_hkd: number
  risk_profile: string
  preferred_currency?: string
  days_since_last_contact: number
  digital_intent_score: number
  lapse_risk_flag: boolean
  is_seed_data?: boolean
  holdings: Array<{
    id?: string
    client_id?: string
    category: string
    product_name: string
    currency?: string
    market_value_hkd: number
    cost_basis_hkd: number
    annual_fee_pct: number
    asset_class: string
    maturity_date?: string | null
  }>
  policies: Array<{
    id?: string
    client_id?: string
    policy_type: string
    plan_name: string
    sum_assured_hkd: number
    annual_premium_hkd: number
    status?: string
    tax_deductible?: boolean
    covered_person?: string
  }>
  goals: Array<{
    id?: string
    client_id?: string
    title: string
    target_amount_hkd: number
    current_allocated_hkd: number
    target_year: number
    monthly_contribution_hkd?: number
  }>
  crm_notes: Array<{
    id?: string
    client_id?: string
    channel: string
    summary: string
    created_at?: string
    suitability_audit_log?: Record<string, string> | null
  }>
  proposals?: unknown[]
  initial_proposals?: Array<{
    id: string
    title: string
    initiated_by: string
    status: string
    recommended_actions: Array<{ actionType: string; description: string; amountHkd: number }>
    projected_impact: {
      annualFeeDeltaPct: number
      estimatedTaxSavingHkd: number
      monthlyIncomeBoostHkd: number
      protectionGapClosedHkd?: number
    }
    advisor_suitability_rationale?: string | null
    pdf_email_draft?: string | null
    is_seed_data?: boolean
  }>
}

export function isCohort(value: string): value is Cohort {
  return ['difficult_conversation', 'cross_sell', 'long_tail', 'hnw_nextgen', 'specialized'].includes(value)
}

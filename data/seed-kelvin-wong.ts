import type { SeedPersona } from './seed-hk-personas';

export const KELVIN_WONG_ID = '11111111-1111-4111-8111-000000000000';
export const KELVIN_CASE_ID = '44444444-4444-4444-8444-000000000001';
export const KELVIN_PROPOSAL_ID = '22222222-2222-4222-8222-000000000000';

export interface FederatedHoldingMeta {
  pillar: 'ilp' | 'mpf' | 'investment' | 'life';
  source_system: string;
  future_premium_allocation_pct?: number | null;
}

export interface FederatedPolicyMeta {
  pillar: 'life' | 'health' | 'ilp';
  source_system: string;
  payment_mode: 'Autopay' | 'Annual Cheque' | 'Credit Card';
}

export const KELVIN_WONG_PERSONA: SeedPersona & {
  holding_meta: FederatedHoldingMeta[];
  policy_meta: FederatedPolicyMeta[];
} = {
  id: KELVIN_WONG_ID,
  slug: 'kelvin-wong',
  full_name: 'Kelvin Wong',
  age: 45,
  cohort: 'cross_sell',
  occupation: 'Regional Commercial Director (Recently Promoted)',
  household_summary: 'Married to Mandy (43), son aged 8; Mid-Levels / Quarry Bay',
  annual_income_hkd: 1680000,
  risk_profile: 'Balanced',
  preferred_currency: 'HKD',
  days_since_last_contact: 365,
  digital_intent_score: 91,
  lapse_risk_flag: false,
  is_seed_data: true,
  holdings: [
    // ILP (since 2018): HK$1,450,000 total — 70% in two Asia equity funds (concentration flag)
    // Future premium allocation unchanged since 2018 (100% into the 2 Asia equity funds)
    {
      category: 'ILAS',
      product_name: 'Manulife InvestReady ILP - Asia Pacific Equity Fund',
      currency: 'HKD',
      market_value_hkd: 580000,
      cost_basis_hkd: 640000,
      annual_fee_pct: 2.15,
      asset_class: 'HK/China Equity',
    },
    {
      category: 'ILAS',
      product_name: 'Manulife InvestReady ILP - Greater China Growth Fund',
      currency: 'HKD',
      market_value_hkd: 435000,
      cost_basis_hkd: 510000,
      annual_fee_pct: 2.25,
      asset_class: 'HK/China Equity',
    },
    {
      category: 'ILAS',
      product_name: 'Manulife InvestReady ILP - Asia Investment Grade Bond',
      currency: 'USD',
      market_value_hkd: 435000,
      cost_basis_hkd: 420000,
      annual_fee_pct: 1.65,
      asset_class: 'Fixed Income',
    },
    // Retirement: 2 unconsolidated MPF accounts (HK$1,220,000 total), zero TVC
    {
      category: 'MPF',
      product_name: 'Manulife GS MPF - Core Accumulation (Current Employer)',
      currency: 'HKD',
      market_value_hkd: 780000,
      cost_basis_hkd: 690000,
      annual_fee_pct: 0.75,
      asset_class: 'Global Equity',
    },
    {
      category: 'MPF',
      product_name: 'Previous Employer MPF Personal Account (External Trustee)',
      currency: 'HKD',
      market_value_hkd: 440000,
      cost_basis_hkd: 455000,
      annual_fee_pct: 1.78,
      asset_class: 'HK/China Equity',
    },
    // Investment: small InvestChoice holding (HK$320,000), no Regular Savings Plan
    {
      category: 'Unit Trust',
      product_name: 'InvestChoice / iFUNDS - Global Multi-Asset Balanced',
      currency: 'HKD',
      market_value_hkd: 320000,
      cost_basis_hkd: 302000,
      annual_fee_pct: 1.45,
      asset_class: 'Multi-Asset Income',
    },
  ],
  holding_meta: [
    { pillar: 'ilp', source_system: 'LifeCo ILAS Policy Admin', future_premium_allocation_pct: 55 },
    { pillar: 'ilp', source_system: 'LifeCo ILAS Policy Admin', future_premium_allocation_pct: 45 },
    { pillar: 'ilp', source_system: 'LifeCo ILAS Policy Admin', future_premium_allocation_pct: 0 },
    { pillar: 'mpf', source_system: 'HK Retirement / eMPF', future_premium_allocation_pct: null },
    { pillar: 'mpf', source_system: 'HK Retirement / eMPF (External)', future_premium_allocation_pct: null },
    { pillar: 'investment', source_system: 'GWAM iFUNDS / InvestChoice', future_premium_allocation_pct: null },
  ],
  policies: [
    {
      policy_type: 'Whole Life',
      plan_name: 'Manulife Whole Life Guard (2014)',
      sum_assured_hkd: 2000000,
      annual_premium_hkd: 32000,
      status: 'Active',
      tax_deductible: false,
      covered_person: 'Self',
    },
    {
      policy_type: 'Critical Illness',
      plan_name: 'Manulife Critical Illness Rider (2014)',
      sum_assured_hkd: 1000000,
      annual_premium_hkd: 14500,
      status: 'Active',
      tax_deductible: false,
      covered_person: 'Self',
    },
    {
      policy_type: 'VHIS',
      plan_name: 'Manulife VHIS Flexi Plan (Family - 3 Members)',
      sum_assured_hkd: 6000000,
      annual_premium_hkd: 22800,
      status: 'Active',
      tax_deductible: true,
      covered_person: 'Self, Spouse (Mandy) & Son (8)',
    },
  ],
  policy_meta: [
    { pillar: 'life', source_system: 'LifeCo Policy Admin', payment_mode: 'Annual Cheque' },
    { pillar: 'life', source_system: 'LifeCo Policy Admin', payment_mode: 'Annual Cheque' },
    { pillar: 'health', source_system: 'LifeCo Health & Claims', payment_mode: 'Annual Cheque' },
  ],
  goals: [
    {
      title: 'Son Overseas University Fund (2036)',
      target_amount_hkd: 3200000,
      current_allocated_hkd: 320000,
      target_year: 2036,
      monthly_contribution_hkd: 0, // Triggers RSP Nudge
    },
    {
      title: 'Age 62 Retirement Income (HK$45k/mo)',
      target_amount_hkd: 9500000,
      current_allocated_hkd: 2670000,
      target_year: 2043,
      monthly_contribution_hkd: 18000,
    },
  ],
  crm_notes: [
    {
      channel: 'Digital Signal',
      summary:
        'Annual policy anniversary triggered Holistic Review (CASE-2026-HK-0045). Risk profile expired 14 months ago; 3 facts queued for client confirmation.',
      created_at: '2026-12-03T09:00:00Z',
    },
    {
      channel: 'Telephone',
      summary:
        'Kelvin shared news of recent promotion and wants to start saving specifically for his 8-year-old son overseas university in 2036.',
      created_at: '2026-11-20T10:30:00Z',
    },
  ],
  initial_proposals: [
    {
      id: KELVIN_PROPOSAL_ID,
      title: 'Annual Review Plan v1: ILP Diversification, CI Top-Up & 2036 Education RSP',
      initiated_by: 'Advisor',
      status: 'Draft',
      recommended_actions: [
        {
          actionType: 'Switch',
          description:
            'ILP Existing Holdings: Rebalance 70% Asia equity concentration into Approved Balanced Core Model (55% Global Equity / 35% Global Bonds / 10% Asia)',
          amountHkd: 1015000,
        },
        {
          actionType: 'Switch',
          description:
            'ILP Future Premium Allocation: Update from 100% legacy Asia equity to Balanced Core Model (separate instruction)',
          amountHkd: 60000,
        },
        {
          actionType: 'New Policy',
          description:
            'Investment RSP: Start HK$8,000/mo Regular Savings Plan in iFUNDS Global Balanced Growth for 2036 University Goal',
          amountHkd: 96000,
        },
        {
          actionType: 'Top-Up',
          description:
            'Protection: Layer HK$2,000,000 Multi-Stage CI Top-Up & Term Income Shield following recent promotion',
          amountHkd: 21500,
        },
      ],
      projected_impact: {
        annualFeeDeltaPct: -0.48,
        estimatedTaxSavingHkd: 10200,
        monthlyIncomeBoostHkd: 0,
        protectionGapClosedHkd: 2000000,
      },
      advisor_suitability_rationale:
        'Blocked until Kelvin renews his expired risk profile. Addresses 70% ILP single-region concentration, aligns future premiums, starts systematic funding for 2036 university tuition, and closes post-promotion protection gap. MPF consolidation and HK$60k TVC referred cleanly via eMPF.',
      is_seed_data: true,
    },
  ],
};

export const KELVIN_INITIAL_CASE = {
  id: KELVIN_CASE_ID,
  case_number: 'CASE-2026-HK-0045',
  client_id: KELVIN_WONG_ID,
  plan_version: 1,
  status: 'Review Due',
  annual_review_acknowledged: false,
  fact_find_confirmed_at: null,
  fact_find_snapshot: {
    annualIncomeHkd: { value: 1680000, label: 'Annual Income (post-promotion)', verified: false },
    dependants: { value: 'Spouse (Mandy) + Son (Age 8)', label: 'Household Dependants', verified: false },
    primaryNewGoal: { value: 'Son Overseas University (2036, HK$3.2M)', label: '2036 Education Goal', verified: false },
  },
  // Expired 14 months prior to Dec 2026 -> triggers hard governance block
  risk_profile_expires_at: '2025-10-01T00:00:00Z',
  is_seed_data: true,
};

export const KELVIN_PRIVATE_HEALTH_CLAIM = {
  id: '55555555-5555-4555-8555-000000000001',
  client_id: KELVIN_WONG_ID,
  claim_ref: 'CLM-2026-88412',
  diagnosis_or_treatment_private:
    'Outpatient Orthopaedic Specialist & Lumbar MRI Scan (L4-L5 disc protrusion follow-up) — Strictly Private to Client',
  provider_name: 'Gleneagles Hospital Hong Kong',
  amount_hkd: 4850,
  status: 'In Review',
  allow_status_flag_for_advisor: true,
  is_seed_data: true,
  submitted_at: '2026-12-02T07:15:00Z',
};

export const KELVIN_INITIAL_TIMELINE = [
  {
    id: '66666666-6666-4666-8666-000000000001',
    case_id: KELVIN_CASE_ID,
    client_id: KELVIN_WONG_ID,
    pillar: 'all',
    actor_role: 'System',
    event_type: 'annual_review_triggered',
    title: 'Annual Protection & Financial Review due (Policy Anniversary)',
    status_badge: 'Fact',
    source_system: 'One Manulife Case Orchestrator',
    next_actor: 'Client: Confirm 3 pre-filled facts',
    payload: { caseNumber: 'CASE-2026-HK-0045', planVersion: 1 },
    is_seed_data: true,
    created_at: '2026-12-03T01:00:00Z',
  },
  {
    id: '66666666-6666-4666-8666-000000000002',
    case_id: KELVIN_CASE_ID,
    client_id: KELVIN_WONG_ID,
    pillar: 'investment',
    actor_role: 'System',
    event_type: 'risk_profile_expired',
    title: 'Risk Profile Questionnaire expired 14 months ago — blocks new fund recommendations',
    status_badge: 'Fact',
    source_system: 'GWAM Suitability Registry',
    next_actor: 'Client: Renew risk profile (2 mins)',
    payload: { expiredAt: '2025-10-01' },
    is_seed_data: true,
    created_at: '2026-12-03T01:05:00Z',
  },
  {
    id: '66666666-6666-4666-8666-000000000003',
    case_id: KELVIN_CASE_ID,
    client_id: KELVIN_WONG_ID,
    pillar: 'health',
    actor_role: 'Client',
    event_type: 'health_claim_submitted',
    title: 'Health service request open (details private to client)',
    status_badge: 'Awaiting confirmation',
    source_system: 'LifeCo Health & Claims',
    next_actor: 'LifeCo Health Claims Team',
    payload: { private: true },
    is_seed_data: true,
    created_at: '2026-12-02T07:15:00Z',
  },
];

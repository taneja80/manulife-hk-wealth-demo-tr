import type { SeedPersona } from './seed-hk-personas';
import type { FederatedHoldingMeta, FederatedPolicyMeta } from './seed-kelvin-wong';

export const CATHERINE_LEUNG_ID = '11111111-1111-4111-8111-000000000016';
export const PATRICK_CHEUNG_ID = '11111111-1111-4111-8111-000000000017';
export const MARCUS_HO_ID = '11111111-1111-4111-8111-000000000018';
export const VIVIAN_KWOK_ID = '11111111-1111-4111-8111-000000000019';

export interface VelocityPersonaBundle {
  persona: SeedPersona & {
    holding_meta: FederatedHoldingMeta[];
    policy_meta: FederatedPolicyMeta[];
  };
  caseRecord: {
    id: string;
    case_number: string;
    client_id: string;
    plan_version: number;
    status: string;
    annual_review_acknowledged: boolean;
    fact_find_confirmed_at: string | null;
    fact_find_snapshot: Record<string, { value: string | number; label: string; verified: boolean }>;
    risk_profile_expires_at: string;
    is_seed_data: boolean;
  };
  timelineEvents: Array<{
    id: string;
    case_id: string;
    client_id: string;
    pillar: string;
    actor_role: string;
    event_type: string;
    title: string;
    status_badge: string;
    source_system: string;
    next_actor: string;
    payload: Record<string, unknown>;
    is_seed_data: boolean;
    created_at: string;
  }>;
  externalPolicyScan?: {
    id: string;
    client_id: string;
    insurer_name_internal: string;
    policy_category: string;
    plan_name: string;
    sum_assured_hkd: number;
    annual_premium_hkd: number;
    key_gaps: string[];
    is_seed_data: boolean;
  };
}

export const VELOCITY_PERSONA_BUNDLES: VelocityPersonaBundle[] = [
  // ===========================================================================
  // 1. CATHERINE LEUNG (54) — Post-Insurance Maturity Lump Sum (28 Days)
  // ===========================================================================
  {
    persona: {
      id: CATHERINE_LEUNG_ID,
      slug: 'catherine-leung',
      full_name: 'Catherine Leung',
      age: 54,
      cohort: 'cross_sell',
      occupation: 'Regional Financial Controller',
      household_summary: 'Married, daughter completing university; Taikoo Shing',
      annual_income_hkd: 1450000,
      risk_profile: 'Conservative',
      preferred_currency: 'HKD',
      days_since_last_contact: 42,
      digital_intent_score: 94,
      lapse_risk_flag: false,
      is_seed_data: true,
      holdings: [
        {
          category: 'Endowment',
          product_name: 'Manulife 15-Year Guaranteed Savings Endowment (Matures in 28 Days — Jan 2027)',
          currency: 'HKD',
          market_value_hkd: 1850000,
          cost_basis_hkd: 1380000,
          annual_fee_pct: 0.0,
          asset_class: 'Fixed Income',
        },
        {
          category: 'MPF',
          product_name: 'Manulife GS MPF - Stable Fund & Hong Kong Bond Fund',
          currency: 'HKD',
          market_value_hkd: 1120000,
          cost_basis_hkd: 980000,
          annual_fee_pct: 1.28,
          asset_class: 'Fixed Income',
        },
        {
          category: 'Unit Trust',
          product_name: 'Manulife Global Fund - Sustainable Asia Bond Fund',
          currency: 'USD',
          market_value_hkd: 480000,
          cost_basis_hkd: 465000,
          annual_fee_pct: 1.0,
          asset_class: 'Fixed Income',
        },
      ],
      holding_meta: [
        { pillar: 'life', source_system: 'LifeCo Policy Admin (Maturity Desk)', future_premium_allocation_pct: null },
        { pillar: 'mpf', source_system: 'HK Retirement / eMPF', future_premium_allocation_pct: null },
        { pillar: 'investment', source_system: 'GWAM iFUNDS / InvestChoice', future_premium_allocation_pct: null },
      ],
      policies: [
        {
          policy_type: 'Whole Life',
          plan_name: 'Manulife 15-Year Savings Endowment (Maturity Payout HK$1.85M in 28 Days)',
          sum_assured_hkd: 1850000,
          annual_premium_hkd: 0,
          status: 'Active',
          tax_deductible: false,
          covered_person: 'Self',
        },
        {
          policy_type: 'VHIS',
          plan_name: 'Manulife VHIS Flexi Plan (Self)',
          sum_assured_hkd: 6000000,
          annual_premium_hkd: 11200,
          status: 'Active',
          tax_deductible: true,
          covered_person: 'Self',
        },
      ],
      policy_meta: [
        { pillar: 'life', source_system: 'LifeCo Policy Admin (Maturity Desk)', payment_mode: 'Autopay' },
        { pillar: 'health', source_system: 'LifeCo Health & Claims', payment_mode: 'Autopay' },
      ],
      goals: [
        {
          title: 'Maturity Proceeds Capital Preservation & Income (HK$1.85M)',
          target_amount_hkd: 1850000,
          current_allocated_hkd: 1850000,
          target_year: 2027,
          monthly_contribution_hkd: 0,
        },
      ],
      crm_notes: [
        {
          channel: 'Digital Signal',
          summary:
            'LifeCo Maturity Desk alert: 15-year Savings Endowment matures in 28 days (HK$1,850,000 guaranteed + reversionary bonus). Client viewed payout notice twice in app; wants safe monthly income without equity shock.',
          created_at: '2026-12-04T08:30:00Z',
        },
      ],
      initial_proposals: [
        {
          id: '22222222-2222-4222-8222-000000000016',
          title: 'Maturity Proceeds Reinvestment: Capital Preservation & Monthly Income (MNL-CI-01)',
          initiated_by: 'Advisor',
          status: 'Draft',
          recommended_actions: [
            {
              actionType: 'Reinvestment',
              description:
                'Deploy HK$1,850,000 maturing endowment proceeds into Approved Conservative Income Model (MNL-CI-01: USD Income + Sustainable Asia Bond + Preferred Securities)',
              amountHkd: 1850000,
            },
          ],
          projected_impact: {
            annualFeeDeltaPct: 0,
            estimatedTaxSavingHkd: 0,
            monthlyIncomeBoostHkd: 6400,
            protectionGapClosedHkd: 0,
          },
          advisor_suitability_rationale:
            'Client risk profile is Conservative (Current). Retains maturing HK$1.85M inside Manulife with capital-preservation focus and illustrative ~4.2% p.a. monthly income stream vs. idle non-invested payout.',
          is_seed_data: true,
        },
      ],
    },
    caseRecord: {
      id: '44444444-4444-4444-8444-000000000016',
      case_number: 'CASE-2026-HK-0061',
      client_id: CATHERINE_LEUNG_ID,
      plan_version: 1,
      status: 'Maturity in 28 Days',
      annual_review_acknowledged: false,
      fact_find_confirmed_at: '2026-11-28T09:00:00Z',
      fact_find_snapshot: {
        maturityProceeds: { value: 1850000, label: 'Confirmed Endowment Maturity Payout (Jan 2027)', verified: true },
        objective: { value: 'Capital Preservation & Monthly Income', label: 'Primary Reinvestment Goal', verified: true },
        suitability: { value: 'Conservative (Valid to Nov 2027)', label: 'Risk Profile Currency', verified: true },
      },
      risk_profile_expires_at: '2027-11-15T00:00:00Z',
      is_seed_data: true,
    },
    timelineEvents: [
      {
        id: '66666666-6666-4666-8666-000000000016',
        case_id: '44444444-4444-4444-8444-000000000016',
        client_id: CATHERINE_LEUNG_ID,
        pillar: 'life',
        actor_role: 'System',
        event_type: 'policy_maturity_imminent',
        title: 'Policy Maturity Countdown: HK$1,850,000 Endowment payout in 28 days (Ready to close)',
        status_badge: 'Fact',
        source_system: 'LifeCo Policy Admin (Maturity Desk)',
        next_actor: 'Advisor: Send MNL-CI-01 reinvestment proposal before payout date',
        payload: { daysToMaturity: 28, payoutHkd: 1850000 },
        is_seed_data: true,
        created_at: '2026-12-04T08:30:00Z',
      },
    ],
  },

  // ===========================================================================
  // 2. PATRICK CHEUNG (61) — Pre-Retirement MPF & ILP De-Risking (18 Months)
  // ===========================================================================
  {
    persona: {
      id: PATRICK_CHEUNG_ID,
      slug: 'patrick-cheung',
      full_name: 'Patrick Cheung',
      age: 61,
      cohort: 'difficult_conversation',
      occupation: 'Principal Civil Infrastructure Engineer (Retiring in 18 Months)',
      household_summary: 'Married to Grace (59), adult children financially independent; Sha Tin',
      annual_income_hkd: 1820000,
      risk_profile: 'Conservative',
      preferred_currency: 'HKD',
      days_since_last_contact: 65,
      digital_intent_score: 89,
      lapse_risk_flag: false,
      is_seed_data: true,
      holdings: [
        {
          category: 'MPF',
          product_name: 'Manulife MPF Hong Kong Equity Fund (SHK126 — High Pre-Retirement Volatility)',
          currency: 'HKD',
          market_value_hkd: 1240000,
          cost_basis_hkd: 1380000,
          annual_fee_pct: 1.48,
          asset_class: 'HK/China Equity',
        },
        {
          category: 'MPF',
          product_name: 'Manulife MPF China Value Fund (SHK136 — Legacy Employer Account)',
          currency: 'HKD',
          market_value_hkd: 700000,
          cost_basis_hkd: 790000,
          annual_fee_pct: 1.58,
          asset_class: 'HK/China Equity',
        },
        {
          category: 'MPF',
          product_name: 'Manulife MPF International Bond Fund (SHK133)',
          currency: 'HKD',
          market_value_hkd: 910000,
          cost_basis_hkd: 890000,
          annual_fee_pct: 1.08,
          asset_class: 'Fixed Income',
        },
        {
          category: 'ILAS',
          product_name: 'Manulife Investment Plus 2 - Dragon Growth & Asia Equity',
          currency: 'HKD',
          market_value_hkd: 1400000,
          cost_basis_hkd: 1520000,
          annual_fee_pct: 1.95,
          asset_class: 'HK/China Equity',
        },
      ],
      holding_meta: [
        { pillar: 'mpf', source_system: 'HK Retirement / eMPF', future_premium_allocation_pct: null },
        { pillar: 'mpf', source_system: 'HK Retirement / eMPF (Personal Account)', future_premium_allocation_pct: null },
        { pillar: 'mpf', source_system: 'HK Retirement / eMPF', future_premium_allocation_pct: null },
        { pillar: 'ilp', source_system: 'LifeCo ILAS Policy Admin', future_premium_allocation_pct: 100 },
      ],
      policies: [
        {
          policy_type: 'VHIS',
          plan_name: 'Manulife VHIS Flexi Plan (Self & Spouse)',
          sum_assured_hkd: 6000000,
          annual_premium_hkd: 26400,
          status: 'Active',
          tax_deductible: true,
          covered_person: 'Self & Spouse (Grace)',
        },
        {
          policy_type: 'Whole Life',
          plan_name: 'Manulife Legacy Whole Life (Paid-Up)',
          sum_assured_hkd: 1500000,
          annual_premium_hkd: 0,
          status: 'Active',
          tax_deductible: false,
          covered_person: 'Self',
        },
      ],
      policy_meta: [
        { pillar: 'health', source_system: 'LifeCo Health & Claims', payment_mode: 'Autopay' },
        { pillar: 'life', source_system: 'LifeCo Policy Admin', payment_mode: 'Autopay' },
      ],
      goals: [
        {
          title: 'Safe Retirement Decumulation Runway (Age 63 — 2028)',
          target_amount_hkd: 6800000,
          current_allocated_hkd: 4250000,
          target_year: 2028,
          monthly_contribution_hkd: 24000,
        },
      ],
      crm_notes: [
        {
          channel: 'Digital Signal',
          summary:
            'Pre-retirement glidepath alert: Retiring in 18 months while 68% of HK$2.85M MPF and 100% of HK$1.4M ILP remain in high-volatility HK/China equities. Needs urgent sequence-of-returns protection.',
          created_at: '2026-12-03T14:20:00Z',
        },
      ],
      initial_proposals: [
        {
          id: '22222222-2222-4222-8222-000000000017',
          title: 'Pre-Retirement De-Risking: ILP Defensive Income Switch + eMPF Glidepath Checklist',
          initiated_by: 'Advisor',
          status: 'Draft',
          recommended_actions: [
            {
              actionType: 'Switch',
              description:
                'ILP Existing Holdings: De-risk HK$1,400,000 from HK/China equity into MNL-CI-01 (Capital Preservation & Monthly Income)',
              amountHkd: 1400000,
            },
            {
              actionType: 'eMPF Handoff',
              description:
                'MPF Glidepath Checklist (via eMPF): Reallocate HK$1,940,000 equity MPF into Manulife MPF Age 65 Plus (DIS149, 0.59% fee cap) & Retirement Income Fund (MGRI)',
              amountHkd: 1940000,
            },
          ],
          projected_impact: {
            annualFeeDeltaPct: -0.9,
            estimatedTaxSavingHkd: 10200,
            monthlyIncomeBoostHkd: 11800,
            protectionGapClosedHkd: 0,
          },
          advisor_suitability_rationale:
            'Client is 18 months from retirement with a current Conservative risk profile. Eliminates severe sequence-of-returns exposure across ILP (in-app e-sign) and MPF (honest eMPF handoff).',
          is_seed_data: true,
        },
      ],
    },
    caseRecord: {
      id: '44444444-4444-4444-8444-000000000017',
      case_number: 'CASE-2026-HK-0062',
      client_id: PATRICK_CHEUNG_ID,
      plan_version: 1,
      status: 'Pre-Retirement Urgent',
      annual_review_acknowledged: false,
      fact_find_confirmed_at: '2026-11-30T11:00:00Z',
      fact_find_snapshot: {
        retirementDate: { value: 'June 2028 (18 months away)', label: 'Confirmed Retirement Horizon', verified: true },
        mpfEquityExposure: { value: '68% HK/China Equities (HK$1.94M)', label: 'Pre-Retirement Sequence Risk', verified: true },
        suitability: { value: 'Conservative (Current)', label: 'Risk Profile Currency', verified: true },
      },
      risk_profile_expires_at: '2027-10-20T00:00:00Z',
      is_seed_data: true,
    },
    timelineEvents: [
      {
        id: '66666666-6666-4666-8666-000000000017',
        case_id: '44444444-4444-4444-8444-000000000017',
        client_id: PATRICK_CHEUNG_ID,
        pillar: 'mpf',
        actor_role: 'System',
        event_type: 'pre_retirement_derisk_alert',
        title: 'Pre-Retirement Alert: 18 months to retirement with HK$3.34M in HK/China equities across MPF & ILP',
        status_badge: 'Illustration',
        source_system: 'One Manulife Retirement Readiness Engine',
        next_actor: 'Advisor: Propose MNL-CI-01 ILP switch + eMPF DIS149/MGRI glidepath',
        payload: { monthsToRetirement: 18, equityAtRiskHkd: 3340000 },
        is_seed_data: true,
        created_at: '2026-12-03T14:20:00Z',
      },
    ],
  },

  // ===========================================================================
  // 3. MARCUS HO (49) — Age-50 Life Insurance Premium Step-Up (24 Days)
  // ===========================================================================
  {
    persona: {
      id: MARCUS_HO_ID,
      slug: 'marcus-ho',
      full_name: 'Marcus Ho',
      age: 49,
      cohort: 'cross_sell',
      occupation: 'Architectural Partner',
      household_summary: 'Married, two children (ages 11 & 14); Happy Valley',
      annual_income_hkd: 1950000,
      risk_profile: 'Balanced',
      preferred_currency: 'HKD',
      days_since_last_contact: 88,
      digital_intent_score: 87,
      lapse_risk_flag: true,
      is_seed_data: true,
      holdings: [
        {
          category: 'MPF',
          product_name: 'Manulife MPF Core Accumulation Fund (DIS148)',
          currency: 'HKD',
          market_value_hkd: 940000,
          cost_basis_hkd: 810000,
          annual_fee_pct: 0.59,
          asset_class: 'Global Equity',
        },
        {
          category: 'Unit Trust',
          product_name: 'Manulife Global Fund - Global Multi-Asset Diversified Income',
          currency: 'HKD',
          market_value_hkd: 520000,
          cost_basis_hkd: 495000,
          annual_fee_pct: 1.5,
          asset_class: 'Multi-Asset Income',
        },
      ],
      holding_meta: [
        { pillar: 'mpf', source_system: 'HK Retirement / eMPF', future_premium_allocation_pct: null },
        { pillar: 'investment', source_system: 'GWAM iFUNDS / InvestChoice', future_premium_allocation_pct: null },
      ],
      policies: [
        {
          policy_type: 'Term Life',
          plan_name: 'Manulife 10-Yr Renewable Term Life (Age-50 Premium Jumps 2.35x in 24 Days: HK$9,600 -> HK$22,560/yr)',
          sum_assured_hkd: 4000000,
          annual_premium_hkd: 9600,
          status: 'Active',
          tax_deductible: false,
          covered_person: 'Self',
        },
        {
          policy_type: 'VHIS',
          plan_name: 'Manulife VHIS Flexi Plan (Age-50 Band Step-Up Next Month)',
          sum_assured_hkd: 6000000,
          annual_premium_hkd: 10800,
          status: 'Active',
          tax_deductible: true,
          covered_person: 'Self',
        },
      ],
      policy_meta: [
        { pillar: 'life', source_system: 'LifeCo Policy Admin (Renewal Engine)', payment_mode: 'Autopay' },
        { pillar: 'health', source_system: 'LifeCo Health & Claims', payment_mode: 'Autopay' },
      ],
      goals: [
        {
          title: 'Lock Level Family Protection & CI Before Age 50 Cutoff',
          target_amount_hkd: 6000000,
          current_allocated_hkd: 4000000,
          target_year: 2027,
          monthly_contribution_hkd: 0,
        },
      ],
      crm_notes: [
        {
          channel: 'Digital Signal',
          summary:
            'Age-band step-up trigger: Marcus turns 50 in 24 days. His 10-year renewable term life premium jumps 2.35x (HK$9,600 -> HK$22,560/yr) upon renewal. Policy includes a contractual Conversion Privilege (no medical re-underwriting; exempt from GL27 policy replacement). Also carries HK$0 Critical Illness cover.',
          created_at: '2026-12-04T10:15:00Z',
        },
      ],
      initial_proposals: [
        {
          id: '22222222-2222-4222-8222-000000000018',
          title: 'Pre-Age-50 Lock-In: Contractual Term Conversion + Multi-Stage CI Layer',
          initiated_by: 'Advisor',
          status: 'Draft',
          recommended_actions: [
            {
              actionType: 'Conversion',
              description:
                'Exercise contractual Term-to-Permanent Conversion Privilege on HK$2M (no medical re-underwriting, GL27 exempt) + retain HK$2M term to manage age-50 step-up',
              amountHkd: 2000000,
            },
            {
              actionType: 'Top-Up',
              description:
                'Add HK$2,000,000 Multi-Stage Critical Illness Shield before Age-50 issue-age pricing band takes effect',
              amountHkd: 2000000,
            },
          ],
          projected_impact: {
            annualFeeDeltaPct: 0,
            estimatedTaxSavingHkd: 0,
            monthlyIncomeBoostHkd: 0,
            protectionGapClosedHkd: 2000000,
          },
          advisor_suitability_rationale:
            'Urgent 24-day window before Age-50 renewal jump (2.35x term hike) and permanent issue-age step-up. Contractual conversion requires zero medical re-underwriting and avoids GL27 replacement penalties.',
          is_seed_data: true,
        },
      ],
    },
    caseRecord: {
      id: '44444444-4444-4444-8444-000000000018',
      case_number: 'CASE-2026-HK-0063',
      client_id: MARCUS_HO_ID,
      plan_version: 1,
      status: 'Age-50 Cutoff (24d)',
      annual_review_acknowledged: false,
      fact_find_confirmed_at: '2026-11-25T16:00:00Z',
      fact_find_snapshot: {
        renewalJump: { value: 'HK$9,600 -> HK$22,560/yr (+135%) in 24 days', label: '10-Yr Term Life Age-50 Step-Up', verified: true },
        conversionPrivilege: { value: 'Eligible without medical underwriting (GL27 exempt)', label: 'Contractual Conversion Option', verified: true },
        ciGap: { value: 'HK$0 Critical Illness Cover', label: 'Protection 360° Gap', verified: true },
      },
      risk_profile_expires_at: '2027-09-30T00:00:00Z',
      is_seed_data: true,
    },
    timelineEvents: [
      {
        id: '66666666-6666-4666-8666-000000000018',
        case_id: '44444444-4444-4444-8444-000000000018',
        client_id: MARCUS_HO_ID,
        pillar: 'life',
        actor_role: 'System',
        event_type: 'premium_step_up_countdown',
        title: 'Age-50 Premium Step-Up in 24 Days: Term Life jumps 2.35x — Contractual Conversion window open',
        status_badge: 'Fact',
        source_system: 'LifeCo Policy Admin (Renewal Engine)',
        next_actor: 'Advisor: Present Pre-Age-50 Conversion + CI Lock-in before renewal date',
        payload: { daysToCutoff: 24, multiplier: 2.35, currentPremiumHkd: 9600, renewalPremiumHkd: 22560 },
        is_seed_data: true,
        created_at: '2026-12-04T10:15:00Z',
      },
    ],
  },

  // ===========================================================================
  // 4. VIVIAN KWOK (38) — Investment & MPF Client With ZERO Manulife Insurance
  // ===========================================================================
  {
    persona: {
      id: VIVIAN_KWOK_ID,
      slug: 'vivian-kwok',
      full_name: 'Vivian Kwok',
      age: 38,
      cohort: 'cross_sell',
      occupation: 'Fintech Product Director',
      household_summary: 'Married, toddler aged 2; Tseung Kwan O',
      annual_income_hkd: 1380000,
      risk_profile: 'Growth',
      preferred_currency: 'HKD',
      days_since_last_contact: 50,
      digital_intent_score: 92,
      lapse_risk_flag: false,
      is_seed_data: true,
      holdings: [
        {
          category: 'Unit Trust',
          product_name: 'Manulife Global Fund - Global Equity Fund (iFUNDS)',
          currency: 'USD',
          market_value_hkd: 1050000,
          cost_basis_hkd: 890000,
          annual_fee_pct: 1.5,
          asset_class: 'Global Equity',
        },
        {
          category: 'Unit Trust',
          product_name: 'Manulife Global Fund - Dynamic Leaders Fund (iFUNDS)',
          currency: 'USD',
          market_value_hkd: 600000,
          cost_basis_hkd: 540000,
          annual_fee_pct: 1.5,
          asset_class: 'Global Equity',
        },
        {
          category: 'MPF',
          product_name: 'Manulife MPF Core Accumulation Fund (DIS148)',
          currency: 'HKD',
          market_value_hkd: 540000,
          cost_basis_hkd: 465000,
          annual_fee_pct: 0.59,
          asset_class: 'Global Equity',
        },
      ],
      holding_meta: [
        { pillar: 'investment', source_system: 'GWAM iFUNDS / InvestChoice', future_premium_allocation_pct: null },
        { pillar: 'investment', source_system: 'GWAM iFUNDS / InvestChoice', future_premium_allocation_pct: null },
        { pillar: 'mpf', source_system: 'HK Retirement / eMPF', future_premium_allocation_pct: null },
      ],
      // ZERO Manulife insurance policies — prime Investment-to-Protection cross-sell + External Policy X-Ray hero
      policies: [],
      policy_meta: [],
      goals: [
        {
          title: 'Young Family Protection Shield (New Toddler & Mortgage)',
          target_amount_hkd: 5000000,
          current_allocated_hkd: 0,
          target_year: 2027,
          monthly_contribution_hkd: 0,
        },
      ],
      crm_notes: [
        {
          channel: 'Digital Signal',
          summary:
            'Investment-only client with HK$2.19M in Manulife iFUNDS + MPF and HK$0 Manulife protection. Recently had a child; uploaded an external competitor single-claim CI & basic hospital policy for side-by-side gap comparison.',
          created_at: '2026-12-04T11:45:00Z',
        },
      ],
      initial_proposals: [
        {
          id: '22222222-2222-4222-8222-000000000019',
          title: 'Investment-to-Protection Shield: Additive VHIS Flexi + Multi-Stage CI Top-Up (Keep Existing Base)',
          initiated_by: 'Advisor',
          status: 'Draft',
          recommended_actions: [
            {
              actionType: 'New Policy',
              description:
                'Additive Layer (Zero GL27 Replacement Penalty): Manulife VHIS Flexi Plan (HK$6M/yr limit, HK$8,000 tax deduction) + HK$2.5M Multi-Stage CI Top-Up covering recurrence & early stage',
              amountHkd: 2500000,
            },
            {
              actionType: 'New Policy',
              description:
                'Affordable 20-Yr Level Term Life (HK$5,000,000) to protect toddler & household income without disturbing iFUNDS compounding',
              amountHkd: 5000000,
            },
          ],
          projected_impact: {
            annualFeeDeltaPct: 0,
            estimatedTaxSavingHkd: 2720,
            monthlyIncomeBoostHkd: 0,
            protectionGapClosedHkd: 7500000,
          },
          advisor_suitability_rationale:
            'Vivian holds HK$2.19M in Manulife investments/MPF with HK$0 Manulife insurance. External Policy X-Ray identified sub-limit medical caps and single-claim CI on her external plan. Recommending additive layering rather than cancellation to preserve existing incontestability and avoid GL27 surrender loss.',
          is_seed_data: true,
        },
      ],
    },
    caseRecord: {
      id: '44444444-4444-4444-8444-000000000019',
      case_number: 'CASE-2026-HK-0064',
      client_id: VIVIAN_KWOK_ID,
      plan_version: 1,
      status: 'Zero Protection Cross-Sell',
      annual_review_acknowledged: false,
      fact_find_confirmed_at: '2026-12-01T15:00:00Z',
      fact_find_snapshot: {
        manulifeWealth: { value: 2190000, label: 'Manulife iFUNDS + MPF Balance', verified: true },
        manulifeProtection: { value: 'HK$0 (No Life / CI / VHIS with Manulife)', label: 'Manulife Protection Holdings', verified: true },
        externalPolicyUploaded: { value: 'External Basic Hospital & Single-Claim CI (HK$800k)', label: 'Uploaded External Policy X-Ray', verified: true },
      },
      risk_profile_expires_at: '2027-11-30T00:00:00Z',
      is_seed_data: true,
    },
    timelineEvents: [
      {
        id: '66666666-6666-4666-8666-000000000019',
        case_id: '44444444-4444-4444-8444-000000000019',
        client_id: VIVIAN_KWOK_ID,
        pillar: 'life',
        actor_role: 'Client',
        event_type: 'external_policy_uploaded',
        title: 'External Policy X-Ray Uploaded: Basic Hospital & Single-Claim CI scanned for side-by-side gap check',
        status_badge: 'Fact',
        source_system: 'One Manulife Policy X-Ray',
        next_actor: 'Advisor: Review side-by-side gaps & propose additive VHIS + Multi-Stage CI layer',
        payload: { manulifeProtectionHkd: 0, externalSumAssuredHkd: 800000 },
        is_seed_data: true,
        created_at: '2026-12-04T11:45:00Z',
      },
    ],
    externalPolicyScan: {
      id: '77777777-7777-4777-8777-000000000019',
      client_id: VIVIAN_KWOK_ID,
      insurer_name_internal: 'AIA Hong Kong (Competitor)',
      policy_category: 'Critical Illness & Basic Medical',
      plan_name: 'Legacy Single-Claim CI + Basic Ward Hospital Plan (2017)',
      sum_assured_hkd: 800000,
      annual_premium_hkd: 18400,
      key_gaps: [
        'Single-claim CI only (no cancer recurrence or multi-stage protection)',
        'Ward-level sub-limits on surgery & non-surgical cancer drugs (no VHIS Flexi major-medical cushion)',
        'HK$800k CI covers < 7 months of HK$1.38M annual income (vs. 3x guideline)',
      ],
      is_seed_data: true,
    },
  },
];

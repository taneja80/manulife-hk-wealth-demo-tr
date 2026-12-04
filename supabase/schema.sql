CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Core Clients & Household Metadata
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  age INT NOT NULL,
  cohort TEXT NOT NULL, -- 'difficult_conversation' | 'cross_sell' | 'long_tail' | 'hnw_nextgen' | 'specialized'
  occupation TEXT,
  household_summary TEXT,
  annual_income_hkd NUMERIC NOT NULL,
  risk_profile TEXT NOT NULL, -- 'Conservative' | 'Moderate' | 'Balanced' | 'Growth' | 'Aggressive'
  preferred_currency TEXT DEFAULT 'HKD',
  days_since_last_contact INT DEFAULT 30,
  digital_intent_score INT DEFAULT 0,
  lapse_risk_flag BOOLEAN DEFAULT FALSE,
  is_seed_data BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Non-Banking Financial Holdings
CREATE TABLE IF NOT EXISTS holdings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  category TEXT NOT NULL, -- 'Unit Trust' | 'MPF' | 'ILAS' | 'Endowment' | 'ETF' | 'Cash/Time Deposit'
  product_name TEXT NOT NULL,
  currency TEXT DEFAULT 'HKD',
  market_value_hkd NUMERIC NOT NULL,
  cost_basis_hkd NUMERIC NOT NULL,
  annual_fee_pct NUMERIC DEFAULT 1.2,
  asset_class TEXT NOT NULL, -- 'HK/China Equity' | 'Global Equity' | 'Fixed Income' | 'Multi-Asset Income' | 'Cash'
  maturity_date DATE
);

-- 3. Insurance & Health Policies
CREATE TABLE IF NOT EXISTS policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  policy_type TEXT NOT NULL, -- 'VHIS' | 'Critical Illness' | 'Term Life' | 'Whole Life' | 'QDAP Annuity'
  plan_name TEXT NOT NULL,
  sum_assured_hkd NUMERIC NOT NULL,
  annual_premium_hkd NUMERIC NOT NULL,
  status TEXT DEFAULT 'Active', -- 'Active' | 'Grace Period' | 'Lapsed' | 'Maturing'
  tax_deductible BOOLEAN DEFAULT FALSE,
  covered_person TEXT DEFAULT 'Self'
);

-- 4. Client Goals
CREATE TABLE IF NOT EXISTS goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_amount_hkd NUMERIC NOT NULL,
  current_allocated_hkd NUMERIC NOT NULL,
  target_year INT NOT NULL,
  monthly_contribution_hkd NUMERIC DEFAULT 0
);

-- 5. Two-Way Proposals (Shared between Advisor & Client)
CREATE TABLE IF NOT EXISTS proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  initiated_by TEXT NOT NULL, -- 'Advisor' | 'Client'
  status TEXT NOT NULL, -- 'Draft' | 'Shared with Client' | 'Client Revision Requested' | 'Advisor Signed-Off' | 'Approved for Execution'
  recommended_actions JSONB NOT NULL,
  projected_impact JSONB NOT NULL,
  advisor_suitability_rationale TEXT,
  pdf_email_draft TEXT,
  is_seed_data BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Proposal Comments
CREATE TABLE IF NOT EXISTS proposal_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID REFERENCES proposals(id) ON DELETE CASCADE,
  author_role TEXT NOT NULL, -- 'Advisor' | 'Client'
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. CRM Notes & Suitability Audit Logs
CREATE TABLE IF NOT EXISTS crm_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  channel TEXT NOT NULL, -- 'Face-to-Face' | 'Telephone' | 'Email/PDF' | 'Digital Signal'
  summary TEXT NOT NULL,
  suitability_audit_log JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. External Policy X-Ray Scans (Client-Provided Competitor PDFs)
CREATE TABLE IF NOT EXISTS external_policy_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  insurer_name TEXT NOT NULL,
  policy_category TEXT NOT NULL,
  extracted_terms JSONB NOT NULL,
  deterministic_gaps JSONB NOT NULL,
  source_confidence TEXT DEFAULT 'High',
  is_seed_data BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Advisor-Only Competitor Battlecards
CREATE TABLE IF NOT EXISTS competitor_battlecards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  competitor_archetype TEXT NOT NULL,
  last_verified_quarter TEXT NOT NULL,
  where_they_win TEXT[] NOT NULL,
  where_manulife_wins TEXT[] NOT NULL,
  compliance_guardrail TEXT NOT NULL,
  pivot_questions TEXT[] NOT NULL,
  is_active BOOLEAN DEFAULT TRUE
);

-- Service-role routes bypass RLS. With no policies, the anon key cannot read these tables.
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposal_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE external_policy_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE competitor_battlecards ENABLE ROW LEVEL SECURITY;

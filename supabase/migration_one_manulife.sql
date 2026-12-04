-- One Manulife Unified Client & Advisor Platform - PR 1 Migration
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Enrich existing tables with federated source lineage & ILP dual-view fields
-- ============================================================================
ALTER TABLE public.holdings
  ADD COLUMN IF NOT EXISTS pillar TEXT DEFAULT 'investment', -- 'ilp' | 'mpf' | 'investment' | 'life'
  ADD COLUMN IF NOT EXISTS source_system TEXT DEFAULT 'GWAM iFUNDS',
  ADD COLUMN IF NOT EXISTS as_of_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS future_premium_allocation_pct NUMERIC; -- ILP future premium split vs current holdings

ALTER TABLE public.policies
  ADD COLUMN IF NOT EXISTS pillar TEXT DEFAULT 'life', -- 'life' | 'health' | 'ilp'
  ADD COLUMN IF NOT EXISTS source_system TEXT DEFAULT 'LifeCo Policy Admin',
  ADD COLUMN IF NOT EXISTS as_of_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS payment_mode TEXT DEFAULT 'Autopay'; -- 'Autopay' | 'Annual Cheque' | 'Credit Card'

ALTER TABLE public.proposals
  ADD COLUMN IF NOT EXISTS case_id UUID,
  ADD COLUMN IF NOT EXISTS plan_version INT DEFAULT 1,
  ADD COLUMN IF NOT EXISTS pillar TEXT DEFAULT 'ilp',
  ADD COLUMN IF NOT EXISTS no_change_baseline JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS rail_status TEXT DEFAULT 'Draft', -- 'Draft' | 'Sent' | 'Client Approved' | 'Supervisor Approved' | 'With Provider: Awaiting confirmation' | 'Confirmed' | 'Ops Exception' | 'Continue with provider'
  ADD COLUMN IF NOT EXISTS external_rail_name TEXT,
  ADD COLUMN IF NOT EXISTS external_rail_ref TEXT;

-- ============================================================================
-- 2. Shared Cases (Principle 1: One client, one plan, one case)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_number TEXT UNIQUE NOT NULL, -- e.g. CASE-2026-HK-0045
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  plan_version INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Review Due', -- 'Review Due' | 'In Progress' | 'Plan Published' | 'In Execution' | 'Completed'
  annual_review_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  annual_review_acknowledged_at TIMESTAMPTZ,
  fact_find_confirmed_at TIMESTAMPTZ,
  fact_find_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  risk_profile_expires_at TIMESTAMPTZ,
  is_seed_data BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 3. Granular Consent Ledger (Principle 8 & Journey J9)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  pillar TEXT NOT NULL CHECK (pillar IN ('life', 'health', 'ilp', 'mpf', 'investment')),
  shared_with_advisor BOOLEAN NOT NULL DEFAULT TRUE,
  purpose TEXT NOT NULL DEFAULT 'Holistic Annual Review & Portfolio Advisory',
  version INT NOT NULL DEFAULT 1,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '365 days'),
  access_requested_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (client_id, pillar)
);

CREATE TABLE IF NOT EXISTS public.consent_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  pillar TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('granted', 'withdrawn', 'requested_by_advisor')),
  actor_role TEXT NOT NULL CHECK (actor_role IN ('Client', 'Advisor', 'System')),
  purpose TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 4. Private Health Claims (Principle 9 & Journey J7 - NEVER exposed to Advisor/AI)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.health_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  claim_ref TEXT NOT NULL,
  diagnosis_or_treatment_private TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  amount_hkd NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT 'In Review', -- 'In Review' | 'Additional Info Needed' | 'Approved' | 'Paid'
  allow_status_flag_for_advisor BOOLEAN NOT NULL DEFAULT TRUE,
  is_seed_data BOOLEAN DEFAULT TRUE,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 5. Unified Case Timeline (Principle 7: Honest status across all pillars)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.case_timeline_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  pillar TEXT NOT NULL, -- 'all' | 'life' | 'health' | 'ilp' | 'mpf' | 'investment' | 'consent'
  actor_role TEXT NOT NULL, -- 'Client' | 'Advisor' | 'Supervisor' | 'Ops' | 'Provider Rail' | 'System'
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  status_badge TEXT NOT NULL, -- 'Fact' | 'Illustration' | 'Recommendation' | 'Instruction' | 'Awaiting confirmation' | 'Confirmed' | 'Continue with provider' | 'Ops Exception'
  source_system TEXT NOT NULL,
  next_actor TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_seed_data BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 6. Demo Instrumentation Telemetry (Principle 14 & Scene 12)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.demo_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  client_id UUID,
  event_name TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 7. Explicit PostgreSQL Grants for service_role + Strict RLS on ALL 15 Tables
--    (Required for Supabase projects created/updated after Oct 30, 2026)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.clients,
  public.holdings,
  public.policies,
  public.goals,
  public.proposals,
  public.proposal_comments,
  public.crm_notes,
  public.external_policy_scans,
  public.competitor_battlecards,
  public.cases,
  public.consents,
  public.consent_events,
  public.health_claims,
  public.case_timeline_events,
  public.demo_events
TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposal_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_policy_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitor_battlecards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_events ENABLE ROW LEVEL SECURITY;

-- Quick verification query
SELECT
  (SELECT count(*) FROM public.clients) AS clients,
  (SELECT count(*) FROM public.cases) AS cases,
  (SELECT count(*) FROM public.consents) AS consents,
  (SELECT count(*) FROM public.health_claims) AS health_claims;

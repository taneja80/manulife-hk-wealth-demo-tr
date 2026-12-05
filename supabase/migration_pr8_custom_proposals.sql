-- One Manulife Unified Platform - PR 8 Migration
-- Adds personalized advisor cover note & multi-channel delivery tracking to proposals.
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.

ALTER TABLE public.proposals
  ADD COLUMN IF NOT EXISTS custom_cover_note TEXT,
  ADD COLUMN IF NOT EXISTS delivery_channels JSONB DEFAULT '["client_app"]'::jsonb,
  ADD COLUMN IF NOT EXISTS gl27_mode TEXT DEFAULT 'none'; -- 'none' | 'additive_layer' | 'contractual_conversion' | 'policy_replacement'

-- Ensure service_role retains explicit privileges on external_policy_scans & proposals
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.proposals,
  public.external_policy_scans,
  public.competitor_battlecards
TO service_role;

SELECT
  column_name,
  data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'proposals'
  AND column_name IN ('custom_cover_note', 'delivery_channels', 'gl27_mode');

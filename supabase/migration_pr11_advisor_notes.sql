-- One Manulife Unified Platform - PR 11 Migration
-- Upgrades public.crm_notes for Persistent Advisor Discussion Notes & Guardrailed AI Memory.
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.

ALTER TABLE public.crm_notes
  ADD COLUMN IF NOT EXISTS note_category TEXT NOT NULL DEFAULT 'Meeting Summary',
  ADD COLUMN IF NOT EXISTS pillar_tag TEXT NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS include_in_ai_memory BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS contains_health_redaction_flag BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS structured_bullets JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_seed_data BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Mark pre-existing seeded notes as is_seed_data = TRUE so Reset Demo preserves baseline notes
UPDATE public.crm_notes
SET is_seed_data = TRUE
WHERE created_at < NOW() - INTERVAL '5 minutes'
  AND is_seed_data = FALSE;

-- Enforce valid pillar tags (Health is deliberately excluded from AI-eligible note tags)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'crm_notes_pillar_tag_check'
  ) THEN
    ALTER TABLE public.crm_notes
      ADD CONSTRAINT crm_notes_pillar_tag_check
      CHECK (pillar_tag IN ('all', 'life', 'ilp', 'mpf', 'investment'));
  END IF;
END $$;

-- Ensure service_role retains explicit CRUD privileges and RLS stays enabled
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_notes TO service_role;
ALTER TABLE public.crm_notes ENABLE ROW LEVEL SECURITY;

-- Verification query
SELECT
  column_name,
  data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'crm_notes'
  AND column_name IN (
    'note_category',
    'pillar_tag',
    'include_in_ai_memory',
    'contains_health_redaction_flag',
    'structured_bullets',
    'is_seed_data'
  )
ORDER BY column_name;

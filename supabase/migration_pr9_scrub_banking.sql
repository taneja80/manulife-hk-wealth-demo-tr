-- One Manulife Unified Platform - PR 9 Zero-Banking Cleanup Migration
-- Replaces legacy retail-banking / time-deposit strings from the original 15 v0 personas
-- with authentic Manulife-observable HK holdings (MPF Conservative SHK125, iFUNDS Dividend Sweep,
-- LifeCo Accumulated Policy Dividends). Safe to run multiple times (idempotent).

-- 1. Scrub holdings table (e.g. Chloe Tam cash/time deposit -> MPF Conservative SHK125 + iFUNDS sweep)
UPDATE public.holdings
SET
  category = 'MPF',
  pillar = 'mpf',
  product_name = 'Manulife MPF Conservative Fund (SHK125 — Over-Allocated for Age)',
  source_system = 'HK Retirement / eMPF',
  annual_fee_pct = 0.72,
  asset_class = 'Money Market'
WHERE
  product_name ILIKE '%time deposit%'
  OR product_name ILIKE '%fixed deposit%'
  OR product_name ILIKE '%bank%'
  OR product_name ILIKE '%savings account%'
  OR category ILIKE '%cash%';

-- 2. Scrub CRM notes mentioning banking / time deposits
UPDATE public.crm_notes
SET summary = regexp_replace(
  regexp_replace(
    regexp_replace(summary, '(rolling )?time deposits?', 'Manulife MPF Conservative Fund (SHK125) & uninvested policy dividends', 'gi'),
    'fixed deposits?', 'Manulife MPF Conservative Fund (SHK125)', 'gi'
  ),
  'bank (savings )?accounts?', 'uninvested LifeCo policy dividend balance', 'gi'
)
WHERE
  summary ILIKE '%time deposit%'
  OR summary ILIKE '%fixed deposit%'
  OR summary ILIKE '%bank%account%'
  OR summary ILIKE '%savings account%';

-- 3. Scrub proposal titles & suitability rationales mentioning banking / time deposits
UPDATE public.proposals
SET
  title = regexp_replace(
    regexp_replace(title, '(rolling )?time deposits?', 'MPF Conservative & Dividend Reinvestment', 'gi'),
    'fixed deposits?', 'MPF Conservative Rebalancing', 'gi'
  ),
  advisor_suitability_rationale = regexp_replace(
    regexp_replace(
      COALESCE(advisor_suitability_rationale, ''),
      '(rolling )?time deposits?',
      'over-allocated MPF Conservative Fund (SHK125) & accumulated policy dividends',
      'gi'
    ),
    'fixed deposits?',
    'MPF Conservative Fund (SHK125)',
    'gi'
  )
WHERE
  title ILIKE '%time deposit%'
  OR title ILIKE '%fixed deposit%'
  OR advisor_suitability_rationale ILIKE '%time deposit%'
  OR advisor_suitability_rationale ILIKE '%fixed deposit%';

-- 4. Verify ZERO banking/time-deposit mentions remain across holdings, crm_notes & proposals
SELECT
  (SELECT count(*) FROM public.holdings WHERE product_name ILIKE '%time deposit%' OR product_name ILIKE '%fixed deposit%' OR product_name ILIKE '%bank%' OR category ILIKE '%cash%') AS remaining_bank_holdings,
  (SELECT count(*) FROM public.crm_notes WHERE summary ILIKE '%time deposit%' OR summary ILIKE '%fixed deposit%' OR summary ILIKE '%savings account%') AS remaining_bank_notes,
  (SELECT count(*) FROM public.proposals WHERE title ILIKE '%time deposit%' OR title ILIKE '%fixed deposit%' OR advisor_suitability_rationale ILIKE '%time deposit%') AS remaining_bank_proposals;

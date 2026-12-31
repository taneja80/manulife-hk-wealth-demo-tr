import type { SharedCaseRecord } from '@/components/one-manulife/EpistemicPrimitives'
import { isConsentActive, type ConsentRecord, type PillarKey } from '@/lib/quant/holisticSummary'
import type { EnrichedClient } from '@/lib/types'

export function getActiveCase(person: EnrichedClient | null | undefined): SharedCaseRecord | null {
  const rows = person?.cases
  if (!rows || rows.length === 0) return null
  const row = rows[0]
  return {
    id: String(row.id),
    case_number: String(row.case_number || 'CASE-PENDING'),
    client_id: String(row.client_id || person?.id || ''),
    plan_version: Number(row.plan_version || 1),
    status: String(row.status || 'Review Due'),
    annual_review_acknowledged: Boolean(row.annual_review_acknowledged),
    annual_review_acknowledged_at: (row.annual_review_acknowledged_at as string | null | undefined) ?? null,
    fact_find_confirmed_at: (row.fact_find_confirmed_at as string | null | undefined) ?? null,
    fact_find_snapshot: (row.fact_find_snapshot as SharedCaseRecord['fact_find_snapshot']) || undefined,
    risk_profile_expires_at: (row.risk_profile_expires_at as string | null | undefined) ?? null,
  }
}

export function mpfSharedFromConsents(
  consents:
    | Array<{ pillar: string; shared_with_advisor: boolean; expires_at?: string | null }>
    | undefined,
  surface: 'client' | 'advisor' | 'co_browse',
  nowMs?: number,
) {
  const normalized: ConsentRecord[] = (consents || []).map((consent) => ({
    pillar: consent.pillar as PillarKey,
    shared_with_advisor: consent.shared_with_advisor,
    expires_at: consent.expires_at ?? undefined,
  }))
  return isConsentActive(normalized, 'mpf', surface, nowMs)
}

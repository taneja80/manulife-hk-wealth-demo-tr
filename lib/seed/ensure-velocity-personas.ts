import { VELOCITY_PERSONA_BUNDLES } from '@/data/seed-velocity-personas'
import type { SupabaseClient } from '@supabase/supabase-js'

const PILLARS = ['life', 'health', 'ilp', 'mpf', 'investment'] as const

/**
 * Idempotent upsert of the 4 PR7 velocity personas (and related seed rows).
 * Preserves is_seed_data = true rows; safe to call from reset and seed scripts.
 */
export async function ensureVelocityPersonas(supabase: SupabaseClient) {
  for (const bundle of VELOCITY_PERSONA_BUNDLES) {
    const {
      holdings,
      policies,
      goals,
      crm_notes,
      initial_proposals,
      holding_meta,
      policy_meta,
      slug: _slug,
      ...clientRow
    } = bundle.persona

    const { error: clientErr } = await supabase.from('clients').upsert(clientRow, { onConflict: 'id' })
    if (clientErr) throw new Error(clientErr.message)

    await Promise.all([
      supabase.from('holdings').delete().eq('client_id', clientRow.id),
      supabase.from('policies').delete().eq('client_id', clientRow.id),
      supabase.from('goals').delete().eq('client_id', clientRow.id),
      supabase.from('crm_notes').delete().eq('client_id', clientRow.id),
    ])

    if (holdings.length > 0) {
      const { error: hErr } = await supabase.from('holdings').insert(
        holdings.map((h, i) => ({
          ...h,
          ...holding_meta[i],
          client_id: clientRow.id,
          as_of_at: new Date().toISOString(),
        })),
      )
      if (hErr) throw new Error(hErr.message)
    }

    if (policies.length > 0) {
      const { error: pErr } = await supabase.from('policies').insert(
        policies.map((p, i) => ({
          ...p,
          ...policy_meta[i],
          client_id: clientRow.id,
          as_of_at: new Date().toISOString(),
        })),
      )
      if (pErr) throw new Error(pErr.message)
    }

    if (goals.length > 0) {
      const { error: gErr } = await supabase.from('goals').insert(goals.map((g) => ({ ...g, client_id: clientRow.id })))
      if (gErr) throw new Error(gErr.message)
    }
    if (crm_notes.length > 0) {
      const { error: nErr } = await supabase
        .from('crm_notes')
        .insert(crm_notes.map((n) => ({ ...n, client_id: clientRow.id })))
      if (nErr) throw new Error(nErr.message)
    }

    const { error: caseErr } = await supabase.from('cases').upsert(bundle.caseRecord, { onConflict: 'id' })
    if (caseErr) throw new Error(caseErr.message)

    const consentRows = PILLARS.map((pillar) => ({
      client_id: clientRow.id,
      pillar,
      shared_with_advisor: true,
      purpose: 'Holistic Annual Review & Cross-Line Advisory',
      version: 1,
    }))
    const { error: cnsErr } = await supabase.from('consents').upsert(consentRows, { onConflict: 'client_id,pillar' })
    if (cnsErr) throw new Error(cnsErr.message)

    if (initial_proposals?.length) {
      const { error: prErr } = await supabase.from('proposals').upsert(
        initial_proposals.map((pr) => ({
          ...pr,
          client_id: clientRow.id,
          case_id: bundle.caseRecord.id,
          plan_version: 1,
          pillar: clientRow.cohort === 'protection_gap' ? 'life' : 'ilp',
          rail_status: 'Draft',
          external_rail_name:
            clientRow.cohort === 'protection_gap' ? 'LifeCo Policy Admin' : 'GWAM iFUNDS / LifeCo ILAS',
        })),
        { onConflict: 'id' },
      )
      if (prErr) throw new Error(prErr.message)
    }

    if (bundle.timelineEvents.length > 0) {
      const { error: tlErr } = await supabase
        .from('case_timeline_events')
        .upsert(bundle.timelineEvents, { onConflict: 'id' })
      if (tlErr) throw new Error(tlErr.message)
    }

    if (bundle.externalPolicyScan) {
      const scan = bundle.externalPolicyScan
      // Match supabase/schema.sql column names used by the live demo DB.
      const { error: scanErr } = await supabase.from('external_policy_scans').upsert(
        {
          id: scan.id,
          client_id: scan.client_id,
          file_name: `${scan.plan_name.replace(/\s+/g, '-')}.pdf`,
          insurer_name: scan.insurer_name_internal,
          policy_category: scan.policy_category,
          extracted_terms: {
            insurerName: scan.insurer_name_internal,
            planName: scan.plan_name,
            sumAssuredHkd: scan.sum_assured_hkd,
            annualPremiumHkd: scan.annual_premium_hkd,
            keyGaps: scan.key_gaps,
          },
          deterministic_gaps: {
            hkBenchmarkLabel: 'Manulife illustrative Protection 360° benchmark',
            hkBenchmarkAmountHkd: Math.round(scan.sum_assured_hkd * 1.35),
            existingEffectiveCoverHkd: scan.sum_assured_hkd,
            estimatedOutOfPocketGapHkd: Math.max(0, Math.round(scan.sum_assured_hkd * 0.35)),
            severity: 'Moderate',
            recommendedManulifeSolution: 'Additive CI + Term layering after Policy X-Ray',
            keyFindings: scan.key_gaps,
          },
          source_confidence: 'High',
          is_seed_data: true,
        },
        { onConflict: 'id' },
      )
      if (scanErr) {
        // Fallback for alternate column shapes — never fail the whole reset.
        await supabase.from('external_policy_scans').upsert(
          {
            id: scan.id,
            client_id: scan.client_id,
            provider_name: scan.insurer_name_internal,
            policy_type: scan.policy_category,
            plan_name: scan.plan_name,
            sum_assured_hkd: scan.sum_assured_hkd,
            annual_premium_hkd: scan.annual_premium_hkd,
            extracted_payload: {
              insurer_name_internal: scan.insurer_name_internal,
              key_gaps: scan.key_gaps,
            },
            is_seed_data: true,
          },
          { onConflict: 'id' },
        )
      }
    }
  }
}

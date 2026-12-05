import { createClient } from '@supabase/supabase-js';
import { VELOCITY_PERSONA_BUNDLES } from '../data/seed-velocity-personas';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
}

const supabase = createClient(supabaseUrl, supabaseSecretKey);
const PILLARS = ['life', 'health', 'ilp', 'mpf', 'investment'] as const;

async function seedVelocityPersonas() {
  console.log(`Seeding ${VELOCITY_PERSONA_BUNDLES.length} high-velocity Hong Kong personas (zero banking data)...`);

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
    } = bundle.persona;

    const { error: clientErr } = await supabase.from('clients').upsert(clientRow, { onConflict: 'id' });
    if (clientErr) throw clientErr;

    await Promise.all([
      supabase.from('holdings').delete().eq('client_id', clientRow.id),
      supabase.from('policies').delete().eq('client_id', clientRow.id),
      supabase.from('goals').delete().eq('client_id', clientRow.id),
      supabase.from('crm_notes').delete().eq('client_id', clientRow.id),
    ]);

    if (holdings.length > 0) {
      const { error: hErr } = await supabase.from('holdings').insert(
        holdings.map((h, i) => ({
          ...h,
          ...holding_meta[i],
          client_id: clientRow.id,
          as_of_at: new Date().toISOString(),
        }))
      );
      if (hErr) throw hErr;
    }

    if (policies.length > 0) {
      const { error: pErr } = await supabase.from('policies').insert(
        policies.map((p, i) => ({
          ...p,
          ...policy_meta[i],
          client_id: clientRow.id,
          as_of_at: new Date().toISOString(),
        }))
      );
      if (pErr) throw pErr;
    }

    if (goals.length > 0) {
      await supabase.from('goals').insert(goals.map((g) => ({ ...g, client_id: clientRow.id })));
    }
    if (crm_notes.length > 0) {
      await supabase.from('crm_notes').insert(crm_notes.map((n) => ({ ...n, client_id: clientRow.id })));
    }

    const { error: caseErr } = await supabase
      .from('cases')
      .upsert(bundle.caseRecord, { onConflict: 'id' });
    if (caseErr) throw caseErr;

    const consentRows = PILLARS.map((pillar) => ({
      client_id: clientRow.id,
      pillar,
      shared_with_advisor: true,
      purpose: 'Holistic Annual Review & Cross-Line Advisory',
      version: 1,
    }));
    const { error: cnsErr } = await supabase
      .from('consents')
      .upsert(consentRows, { onConflict: 'client_id,pillar' });
    if (cnsErr) throw cnsErr;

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
        { onConflict: 'id' }
      );
      if (prErr) throw prErr;
    }

    if (bundle.timelineEvents.length > 0) {
      const { error: tlErr } = await supabase
        .from('case_timeline_events')
        .upsert(bundle.timelineEvents, { onConflict: 'id' });
      if (tlErr) throw tlErr;
    }

    // Seed initial External Policy Scan for Vivian Kwok if table schema accepts it
    if (bundle.externalPolicyScan) {
      const scan = bundle.externalPolicyScan;
      const { error: scanErr } = await supabase.from('external_policy_scans').upsert(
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
        { onConflict: 'id' }
      );
      if (scanErr) {
        console.warn('Note: external_policy_scans column shape differed; skipping optional seed scan:', scanErr.message);
      }
    }

    console.log(`  ✓ Upserted ${clientRow.full_name} (${bundle.caseRecord.case_number})`);
  }

  const { count } = await supabase.from('clients').select('*', { count: 'exact', head: true });
  console.log(`Done! Total clients in Supabase: ${count}`);
}

seedVelocityPersonas().catch((err) => {
  console.error('Velocity persona seed failed:', err);
  process.exit(1);
});

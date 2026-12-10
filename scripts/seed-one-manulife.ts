import { createClient } from '@supabase/supabase-js';
import {
  KELVIN_WONG_PERSONA,
  KELVIN_WONG_ID,
  KELVIN_CASE_ID,
  KELVIN_INITIAL_CASE,
  KELVIN_PRIVATE_HEALTH_CLAIM,
  KELVIN_INITIAL_TIMELINE,
} from '../data/seed-kelvin-wong';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
}

const supabase = createClient(supabaseUrl, supabaseSecretKey);

async function seedOneManulife() {
  console.log('1. Upserting Hero Persona #1: Kelvin Wong (45)...');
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
  } = KELVIN_WONG_PERSONA;

  const { error: clientErr } = await supabase.from('clients').upsert(clientRow, { onConflict: 'id' });
  if (clientErr) throw clientErr;

  await Promise.all([
    supabase.from('holdings').delete().eq('client_id', KELVIN_WONG_ID),
    supabase.from('policies').delete().eq('client_id', KELVIN_WONG_ID),
    supabase.from('goals').delete().eq('client_id', KELVIN_WONG_ID),
    supabase.from('crm_notes').delete().eq('client_id', KELVIN_WONG_ID),
  ]);

  const enrichedHoldings = holdings.map((h, i) => ({
    ...h,
    ...holding_meta[i],
    client_id: KELVIN_WONG_ID,
    as_of_at: new Date().toISOString(),
  }));
  const { error: hErr } = await supabase.from('holdings').insert(enrichedHoldings);
  if (hErr) throw hErr;

  const enrichedPolicies = policies.map((p, i) => ({
    ...p,
    ...policy_meta[i],
    client_id: KELVIN_WONG_ID,
    as_of_at: new Date().toISOString(),
  }));
  const { error: pErr } = await supabase.from('policies').insert(enrichedPolicies);
  if (pErr) throw pErr;

  await supabase.from('goals').insert(goals.map((g) => ({ ...g, client_id: KELVIN_WONG_ID })));
  await supabase.from('crm_notes').insert(crm_notes.map((n) => ({ ...n, client_id: KELVIN_WONG_ID })));

  console.log('2. Upserting Kelvin shared case, proposal, private health claim & timeline...');
  const { error: caseErr } = await supabase.from('cases').upsert(KELVIN_INITIAL_CASE, { onConflict: 'id' });
  if (caseErr) throw caseErr;

  if (initial_proposals?.length) {
    const { error: prErr } = await supabase.from('proposals').upsert(
      initial_proposals.map((pr) => ({
        ...pr,
        client_id: KELVIN_WONG_ID,
        case_id: KELVIN_CASE_ID,
        plan_version: 1,
        pillar: 'ilp',
        rail_status: 'Draft',
        external_rail_name: 'LifeCo ILAS Policy Admin',
      })),
      { onConflict: 'id' }
    );
    if (prErr) throw prErr;
  }

  const { error: hcErr } = await supabase
    .from('health_claims')
    .upsert(KELVIN_PRIVATE_HEALTH_CLAIM, { onConflict: 'id' });
  if (hcErr) throw hcErr;

  const { error: tlErr } = await supabase
    .from('case_timeline_events')
    .upsert(KELVIN_INITIAL_TIMELINE, { onConflict: 'id' });
  if (tlErr) throw tlErr;

  console.log('3. Backfilling holding pillars from category (MPF/ILAS/Endowment)...');
  await supabase.from('holdings').update({ pillar: 'mpf', source_system: 'HK Retirement / eMPF' }).eq('category', 'MPF');
  await supabase.from('holdings').update({ pillar: 'ilp', source_system: 'LifeCo ILAS Policy Admin' }).eq('category', 'ILAS');
  await supabase.from('holdings').update({ pillar: 'life', source_system: 'LifeCo Policy Admin' }).eq('category', 'Endowment');
  await supabase
    .from('holdings')
    .update({ pillar: 'investment', source_system: 'GWAM iFUNDS / InvestChoice' })
    .not('category', 'in', '(MPF,ILAS,Endowment)')
    .is('pillar', null);
  await supabase.from('policies').update({ pillar: 'health', source_system: 'LifeCo Health & Claims' }).eq('policy_type', 'VHIS');

  console.log('4. Backfilling default Cases & Consents for all 16 clients...');
  const { data: allClients, error: allErr } = await supabase
    .from('clients')
    .select('id, full_name, days_since_last_contact')
    .order('created_at', { ascending: true });
  if (allErr) throw allErr;

  const pillars = ['life', 'health', 'ilp', 'mpf', 'investment'] as const;
  let seq = 46;

  for (const c of allClients || []) {
    if (c.id !== KELVIN_WONG_ID) {
      const { data: existingCase } = await supabase
        .from('cases')
        .select('id')
        .eq('client_id', c.id)
        .maybeSingle();

      if (!existingCase) {
        const isStaleRisk = c.days_since_last_contact > 180;
        await supabase.from('cases').insert({
          case_number: `CASE-2026-HK-00${seq++}`,
          client_id: c.id,
          plan_version: 1,
          status: 'Review Due',
          risk_profile_expires_at: isStaleRisk ? '2026-06-01T00:00:00Z' : '2027-08-01T00:00:00Z',
          is_seed_data: true,
        });
      }
    }

    // Seed per-pillar consents: Patrick Cheung, Chloe Tam, and Raymond & Michelle Chan
    // start with MPF unshared (HK PDPO / MPFA cross-entity consent demo); Kelvin keeps all 5 shared.
    const isMpfUnsharedPersona =
      c.full_name.includes('Patrick Cheung') ||
      c.full_name.includes('Chloe Tam') ||
      c.full_name.includes('Raymond') ||
      c.full_name.includes('Michelle Chan');
    const consentRows = pillars.map((pillar) => ({
      client_id: c.id,
      pillar,
      shared_with_advisor: isMpfUnsharedPersona && pillar === 'mpf' ? false : true,
      purpose: 'Holistic Annual Review & Cross-Line Advisory',
      version: 1,
    }));

    const { error: cnsErr } = await supabase
      .from('consents')
      .upsert(consentRows, { onConflict: 'client_id,pillar' });
    if (cnsErr) throw cnsErr;
  }

  console.log(`One Manulife seed complete across ${(allClients || []).length} clients.`);
}

seedOneManulife().catch((err) => {
  console.error('One Manulife seed failed:', err);
  process.exit(1);
});

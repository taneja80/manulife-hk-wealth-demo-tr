import { NextRequest, NextResponse } from 'next/server';
import { apiErrorResponse, readJsonBody, verifyCaseBelongsToClient } from '@/lib/api-helpers';
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;

    const parsed = await readJsonBody<{
      action?: string;
      client_id?: string;
      case_id?: string | null;
      proposal_id?: string;
      external_rail_name?: string;
      title?: string;
    }>(request);
    if (!parsed.ok) return parsed.response;
    const { action, client_id: rawClientId, case_id, proposal_id, external_rail_name, title } = parsed.data;

    if (!rawClientId || !action) {
      return NextResponse.json({ error: 'client_id and action are required' }, { status: 400 });
    }
    const client_id = resolveClientUuid(rawClientId);

    const session = await getDemoSession(request);
    const localBypass = localPinBypassEnabled(request);
    if (!isClientAuthorizedForId(session, String(client_id), localBypass)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-client rail submission denied' },
        { status: 403 },
      );
    }

    const surface = await resolveDemoSurface(request);
    const clientActions = new Set(['client_esign', 'service_autopay', 'empf_handoff']);
    const advisorActions = new Set(['supervisor_approve', 'submit_to_rail']);
    if (clientActions.has(action) && surface === 'advisor') {
      // Advisors may simulate client rail actions in the demo workbench.
    } else if (clientActions.has(action) && surface !== 'client' && surface !== 'co_browse') {
      return NextResponse.json({ error: 'Forbidden for this surface' }, { status: 403 });
    } else if (advisorActions.has(action) && surface !== 'advisor') {
      return NextResponse.json({ error: 'Forbidden: advisor rail actions only' }, { status: 403 });
    }

    const supabase = getSupabaseAdmin();
    const normalizedCaseId = typeof case_id === 'string' ? case_id.trim() : '';
    if (normalizedCaseId) {
      const caseBlock = await verifyCaseBelongsToClient(supabase, normalizedCaseId, client_id);
      if (caseBlock) return caseBlock;
    }
    const railName = external_rail_name || 'LifeCo ILAS Policy Admin';
    const inferPillar = (propPillar?: string | null) =>
      propPillar || (railName.includes('iFUNDS') ? 'investment' : 'ilp');

    if (action === 'client_esign' && proposal_id) {
      const { data: proposal, error: lookupError } = await supabase
        .from('proposals')
        .select('id, status, rail_status, pillar')
        .eq('id', proposal_id)
        .eq('client_id', client_id)
        .maybeSingle();
      if (lookupError) throw lookupError;
      if (!proposal) {
        return NextResponse.json({ error: 'Proposal not found for client' }, { status: 404 });
      }
      const railState = String(proposal.rail_status || proposal.status || 'Draft');
      if (railState !== 'Sent') {
        return NextResponse.json(
          { error: 'Only a proposal sent to the client can be e-signed' },
          { status: 409 },
        );
      }

      const { data: updated, error } = await supabase
        .from('proposals')
        .update({ status: 'Approved', rail_status: 'Client Approved' })
        .eq('id', proposal_id)
        .eq('client_id', client_id)
        .select('id');
      if (error) throw error;
      if (!updated || updated.length === 0) {
        return NextResponse.json({ error: 'Proposal not found for client' }, { status: 404 });
      }

      const { error: tlErr } = await supabase.from('case_timeline_events').insert({
        case_id: normalizedCaseId || null,
        client_id,
        pillar: inferPillar(proposal.pillar),
        actor_role: 'Client',
        event_type: 'proposal_esigned',
        title: `Client e-signed proposal for ${railName}`,
        status_badge: 'Instruction',
        source_system: 'One Manulife Client App',
        next_actor: 'Supervisor: Suitability review or Advisor rail dispatch',
        payload: { proposal_id },
        is_seed_data: false,
      });
      if (tlErr) throw tlErr;

      return NextResponse.json({ ok: true, rail_status: 'Client Approved' });
    }

    if (action === 'supervisor_approve' && proposal_id) {
      const { data: proposal, error: lookupError } = await supabase
        .from('proposals')
        .select('id, status, rail_status, pillar')
        .eq('id', proposal_id)
        .eq('client_id', client_id)
        .maybeSingle();
      if (lookupError) throw lookupError;
      if (!proposal) {
        return NextResponse.json({ error: 'Proposal not found for client' }, { status: 404 });
      }
      const railState = String(proposal.rail_status || proposal.status || 'Draft');
      if (railState !== 'Client Approved') {
        return NextResponse.json(
          { error: 'Proposal must be client-approved before supervisor sign-off' },
          { status: 409 },
        );
      }

      const { data: updated, error } = await supabase
        .from('proposals')
        .update({ rail_status: 'Supervisor Approved' })
        .eq('id', proposal_id)
        .eq('client_id', client_id)
        .select('id');
      if (error) throw error;
      if (!updated || updated.length === 0) {
        return NextResponse.json({ error: 'Proposal not found for client' }, { status: 404 });
      }

      const { error: tlErr } = await supabase.from('case_timeline_events').insert({
        case_id: normalizedCaseId || null,
        client_id,
        pillar: inferPillar(proposal.pillar),
        actor_role: 'Supervisor',
        event_type: 'supervisor_approved',
        title: 'Supervisor verified suitability evidence and approved instruction',
        status_badge: 'Instruction',
        source_system: 'Manulife Supervisory Workbench',
        next_actor: `Advisor: Submit to ${railName}`,
        payload: { proposal_id },
        is_seed_data: false,
      });
      if (tlErr) throw tlErr;

      return NextResponse.json({ ok: true, rail_status: 'Supervisor Approved' });
    }

    if (action === 'submit_to_rail' && proposal_id) {
      const { data: proposal, error: lookupError } = await supabase
        .from('proposals')
        .select('id, status, rail_status, pillar')
        .eq('id', proposal_id)
        .eq('client_id', client_id)
        .maybeSingle();
      if (lookupError) throw lookupError;
      if (!proposal) {
        return NextResponse.json({ error: 'Proposal not found for client' }, { status: 404 });
      }
      const railState = String(proposal.rail_status || proposal.status || 'Draft');
      if (railState !== 'Supervisor Approved') {
        return NextResponse.json(
          { error: 'Proposal must be supervisor-approved before submitting to provider' },
          { status: 409 },
        );
      }

      const refCode = `MNL-${Math.floor(100000 + Math.random() * 900000)}`;
      const { data: updated, error } = await supabase
        .from('proposals')
        .update({
          rail_status: 'With Provider: Awaiting confirmation',
          external_rail_name: railName,
          external_rail_ref: refCode,
        })
        .eq('id', proposal_id)
        .eq('client_id', client_id)
        .select('id');
      if (error) throw error;
      if (!updated || updated.length === 0) {
        return NextResponse.json({ error: 'Proposal not found for client' }, { status: 404 });
      }

      const { error: tlErr } = await supabase.from('case_timeline_events').insert({
        case_id: normalizedCaseId || null,
        client_id,
        pillar: inferPillar(proposal.pillar),
        actor_role: 'Advisor',
        event_type: 'rail_dispatched',
        title: `Instruction sent to ${railName} (${refCode}) — awaiting authoritative callback`,
        status_badge: 'Awaiting confirmation',
        source_system: railName,
        next_actor: `${railName}: Authoritative execution callback`,
        payload: { proposal_id, refCode },
        is_seed_data: false,
      });
      if (tlErr) throw tlErr;

      return NextResponse.json({
        ok: true,
        rail_status: 'With Provider: Awaiting confirmation',
        external_rail_ref: refCode,
      });
    }

    if (action === 'service_autopay') {
      const { error: polErr } = await supabase
        .from('policies')
        .update({ payment_mode: 'Autopay (Pending Bank Confirmation)' })
        .eq('client_id', client_id)
        .eq('payment_mode', 'Annual Cheque');
      if (polErr) throw polErr;

      const { error: tlErr } = await supabase.from('case_timeline_events').insert({
        case_id: normalizedCaseId || null,
        client_id,
        pillar: 'life',
        actor_role: 'Client',
        event_type: 'service_payment_mode_change',
        title: 'Policy service request: Change premium payment mode from Annual Cheque to Autopay',
        status_badge: 'Awaiting confirmation',
        source_system: 'LifeCo Policy Admin',
        next_actor: 'LifeCo Policy Admin & Direct Debit Bank Mandate',
        payload: { from: 'Annual Cheque', to: 'Autopay' },
        is_seed_data: false,
      });
      if (tlErr) throw tlErr;

      return NextResponse.json({ ok: true, status: 'Awaiting confirmation' });
    }

    if (action === 'empf_handoff') {
      const { error: tlErr } = await supabase.from('case_timeline_events').insert({
        case_id: normalizedCaseId || null,
        client_id,
        pillar: 'mpf',
        actor_role: 'Client',
        event_type: 'empf_handoff',
        title: title || 'MPF action handed off cleanly to Hong Kong eMPF Platform',
        status_badge: 'Continue with provider',
        source_system: 'HK Retirement / eMPF',
        next_actor: 'Client: Complete instruction on eMPF Platform',
        payload: { assumedCallback: false },
        is_seed_data: false,
      });
      if (tlErr) throw tlErr;

      return NextResponse.json({ ok: true, status: 'Continue with provider' });
    }

    return NextResponse.json({ error: `Unsupported rail action: ${action}` }, { status: 400 });
  } catch (err) {
    return apiErrorResponse(err, 'Rail submission error');
  }
}

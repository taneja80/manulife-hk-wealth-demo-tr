import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { proposal_id, client_id, case_id, outcome, external_rail_name } = body;

    if (!proposal_id || !client_id || !outcome) {
      return NextResponse.json(
        { error: 'proposal_id, client_id, and outcome ("confirmed" | "exception") are required' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const railName = external_rail_name || 'LifeCo ILAS Policy Admin';

    if (outcome === 'confirmed') {
      const { error } = await supabase
        .from('proposals')
        .update({ rail_status: 'Confirmed', status: 'Approved' })
        .eq('id', proposal_id);
      if (error) throw error;

      await supabase.from('case_timeline_events').insert({
        case_id: case_id || null,
        client_id,
        pillar: 'ilp',
        actor_role: 'Provider Rail',
        event_type: 'rail_confirmed',
        title: `Confirmed by ${railName}: Instruction settled and policy records updated`,
        status_badge: 'Confirmed',
        source_system: railName,
        next_actor: 'None — Completed (Documents archived in vault)',
        payload: { proposal_id, outcome: 'confirmed' },
        is_seed_data: false,
      });

      return NextResponse.json({ ok: true, rail_status: 'Confirmed' });
    }

    if (outcome === 'exception') {
      const { error } = await supabase
        .from('proposals')
        .update({ rail_status: 'Ops Exception' })
        .eq('id', proposal_id);
      if (error) throw error;

      await supabase.from('case_timeline_events').insert({
        case_id: case_id || null,
        client_id,
        pillar: 'ilp',
        actor_role: 'Ops',
        event_type: 'rail_ops_exception',
        title: `Exception from ${railName}: Unit cut-off / mandate verification required — routed to Ops queue (no blind retry)`,
        status_badge: 'Ops Exception',
        source_system: `${railName} · Service & Ops`,
        next_actor: 'Ops Team: Execute recovery runbook & notify advisor',
        payload: { proposal_id, outcome: 'exception', blindRetryAllowed: false },
        is_seed_data: false,
      });

      return NextResponse.json({ ok: true, rail_status: 'Ops Exception' });
    }

    return NextResponse.json({ error: 'Invalid outcome' }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Callback processing error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

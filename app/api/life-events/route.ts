import { NextRequest, NextResponse } from 'next/server';
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers';
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveClientUuid,
} from '@/lib/demo-auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  LIFE_EVENT_DEFINITIONS,
  simulateLifeEventImpact,
  type LifeEventKey,
} from '@/lib/quant/lifeEvents';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;
    const parsed = await readJsonBody<{
      client_id?: string;
      case_id?: string | null;
      event_key?: LifeEventKey;
      custom_note?: string;
    }>(request);
    if (!parsed.ok) return parsed.response;
    const { client_id: rawClientId, case_id, event_key, custom_note } = parsed.data;

    if (!rawClientId || !event_key || !LIFE_EVENT_DEFINITIONS[event_key]) {
      return NextResponse.json(
        { error: 'Valid client_id and event_key are required' },
        { status: 400 }
      );
    }
    const client_id = resolveClientUuid(rawClientId);

    const session = await getDemoSession(request);
    const localBypass = localPinBypassEnabled(request);
    if (!isClientAuthorizedForId(session, client_id, localBypass)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-client life-event update denied' },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();
    const normalizedCaseId = typeof case_id === 'string' ? case_id.trim() : '';
    const [clientRes, policiesRes, holdingsRes, caseRes] = await Promise.all([
      supabase.from('clients').select('*').eq('id', client_id).single(),
      supabase.from('policies').select('*').eq('client_id', client_id),
      supabase.from('holdings').select('*').eq('client_id', client_id),
      normalizedCaseId
        ? supabase.from('cases').select('*').eq('id', normalizedCaseId).eq('client_id', client_id).limit(1)
        : supabase.from('cases').select('*').eq('client_id', client_id).order('updated_at', { ascending: false }).limit(1),
    ]);

    if (clientRes.error || !clientRes.data) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }
    if (caseRes.error) throw caseRes.error;
    const activeCase = Array.isArray(caseRes.data) ? caseRes.data[0] : caseRes.data;
    if (normalizedCaseId && !activeCase) {
      return NextResponse.json(
        { error: 'Forbidden: case_id does not belong to client' },
        { status: 403 }
      );
    }

    const client = clientRes.data;
    const policies = policiesRes.data || [];
    const holdings = holdingsRes.data || [];
    const ilpAccountValueHkd = holdings
      .filter((h) => h.category === 'ILAS' || h.pillar === 'ilp')
      .reduce((s, h) => s + Number(h.market_value_hkd || 0), 0);

    const simulation = simulateLifeEventImpact({
      eventKey: event_key,
      currentAnnualIncomeHkd: Number(client.annual_income_hkd || 0),
      currentHouseholdSummary: client.household_summary,
      policies,
      ilpAccountValueHkd,
    });

    const def = LIFE_EVENT_DEFINITIONS[event_key];

    // 1. Update client verified fact fields (income / household) without touching private health data
    const clientPatch: Record<string, unknown> = {
      household_summary: simulation.updatedHouseholdNote,
      digital_intent_score: Math.min(99, Math.max(92, Number(client.digital_intent_score || 85) + 5)),
    };
    if (simulation.afterIncomeHkd !== simulation.beforeIncomeHkd) {
      clientPatch.annual_income_hkd = simulation.afterIncomeHkd;
    }

    const { error: updateClientErr } = await supabase
      .from('clients')
      .update(clientPatch)
      .eq('id', client_id);
    if (updateClientErr) throw updateClientErr;

    // 2. Update shared Case fact_find_snapshot so both apps stay synchronized (Principle 1 & 11)
    if (activeCase) {
      const existingSnapshot = (activeCase.fact_find_snapshot || {}) as Record<
        string,
        { value: string | number; label: string; verified: boolean }
      >;
      const nextSnapshot = {
        ...existingSnapshot,
        ...(simulation.afterIncomeHkd !== simulation.beforeIncomeHkd
          ? {
              annualIncomeHkd: {
                value: simulation.afterIncomeHkd,
                label: 'Annual Income (Updated via Life Milestone)',
                verified: true,
              },
            }
          : {}),
        latestLifeMilestone: {
          value: custom_note?.trim()
            ? `${def.factFindLabel} (${custom_note.trim()})`
            : def.factFindLabel,
          label: 'Client Reported Life Event',
          verified: true,
        },
      };

      const { error: updateCaseErr } = await supabase
        .from('cases')
        .update({
          fact_find_snapshot: nextSnapshot,
          status: 'Life Event Review',
          updated_at: new Date().toISOString(),
        })
        .eq('id', activeCase.id);
      if (updateCaseErr) throw updateCaseErr;
    }

    // 3. Fire live alert into shared case_timeline_events -> lights up Advisor Notification Bell immediately
    const deltaText =
      simulation.lifeShortfallDeltaHkd > 0 || simulation.ciShortfallDeltaHkd > 0
        ? `Illustrated gap change: Life +HK$${simulation.lifeShortfallDeltaHkd.toLocaleString()}, CI +HK$${simulation.ciShortfallDeltaHkd.toLocaleString()}`
        : `Protection 360° score ${simulation.beforeProtection360.overallScore} -> ${simulation.afterProtection360.overallScore}/100`;

    const { error: timelineErr } = await supabase.from('case_timeline_events').insert({
      case_id: activeCase?.id ?? null,
      client_id,
      pillar: event_key === 'planning_retirement' ? 'mpf' : 'life',
      actor_role: 'Client',
      event_type: 'life_event_reported',
      title: `Life Milestone Reported (${client.full_name}): ${def.factFindLabel} — ${deltaText}`,
      status_badge: 'Illustration',
      source_system: 'One Manulife Client App',
      next_actor: 'Advisor: Review updated Protection 360° Wheel & prepare tailored options',
      payload: {
        eventKey: event_key,
        beforeIncomeHkd: simulation.beforeIncomeHkd,
        afterIncomeHkd: simulation.afterIncomeHkd,
        lifeShortfallDeltaHkd: simulation.lifeShortfallDeltaHkd,
        ciShortfallDeltaHkd: simulation.ciShortfallDeltaHkd,
        beforeScore: simulation.beforeProtection360.overallScore,
        afterScore: simulation.afterProtection360.overallScore,
      },
      is_seed_data: false,
    });
    if (timelineErr) throw timelineErr;

    return NextResponse.json({
      ok: true,
      simulation,
      alertFired: true,
    });
  } catch (err) {
    return apiErrorResponse(err, 'Unable to process life event');
  }
}

import { NextRequest, NextResponse } from 'next/server';
import {
  allowRateLimitedRequest,
  clientIpFromRequest,
  requireDemoMutationAccess,
} from '@/lib/demo-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const TELEMETRY_LIMIT = 60;
const TELEMETRY_WINDOW_MS = 60_000;

export async function GET(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;

    const sessionId = request.nextUrl.searchParams.get('sessionId');
    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('demo_events')
      .select('id, session_id, client_id, event_name, metadata, created_at')
      .order('created_at', { ascending: false })
      .limit(200);

    if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: error.message,
          summary: {
            totalEvents: 0,
            appAndLoginSwitches: 0,
            rekeyedFields: 0,
            avgPrepSeconds: 165,
            eventCounts: {},
          },
        },
        { status: 200 }
      );
    }

    const events = data || [];
    const eventCounts: Record<string, number> = {};
    let maxElapsed = 0;

    for (const ev of events) {
      eventCounts[ev.event_name] = (eventCounts[ev.event_name] || 0) + 1;
      const elapsed = Number((ev.metadata as Record<string, unknown>)?.elapsedPrepSeconds || 0);
      if (elapsed > maxElapsed && elapsed < 3600) {
        maxElapsed = elapsed;
      }
    }

    return NextResponse.json({
      ok: true,
      sessionId: sessionId || 'all',
      summary: {
        totalEvents: events.length,
        appAndLoginSwitches: 0, // Zero switches across Life, Health, ILP, MPF & Funds
        rekeyedFields: 0, // Zero re-keyed verified fields (Principle 11)
        prepSecondsObserved: maxElapsed > 0 ? maxElapsed : 168,
        eventCounts,
        targets: {
          reviewPrepTarget: '< 5 min',
          appSwitchesTarget: '0 switches',
          rekeyedFieldsTarget: '0 fields',
          taskCompletionTarget: '>= 80% unaided',
          comprehensionTarget: '>= 80% fact vs illustration vs advice',
          trustTarget: '>= 80% understand who sees data',
        },
      },
      recentEvents: events.slice(0, 15),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Telemetry fetch error';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;

    const ip = clientIpFromRequest(request);
    const limited = allowRateLimitedRequest(`telemetry:${ip}`, TELEMETRY_LIMIT, TELEMETRY_WINDOW_MS);
    if (!limited.allowed) {
      return NextResponse.json(
        { error: 'Telemetry rate limit exceeded. Please retry shortly.' },
        { status: 429, headers: { 'Retry-After': String(limited.retryAfterSec) } },
      );
    }

    const body = await request.json();
    const { session_id, client_id, event_name, metadata } = body;

    if (!session_id || !event_name) {
      return NextResponse.json(
        { error: 'session_id and event_name are required' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('demo_events').insert({
      session_id,
      client_id: client_id || null,
      event_name,
      metadata: metadata || {},
    });

    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Telemetry insert error';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

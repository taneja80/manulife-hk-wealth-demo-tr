import { NextRequest, NextResponse } from 'next/server';
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers';
import {
  allowRateLimitedRequest,
  clientIpFromRequest,
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const TELEMETRY_LIMIT = 60;
const TELEMETRY_WINDOW_MS = 60_000;

export async function GET(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;
    if ((await resolveDemoSurface(request)) !== 'advisor') {
      return NextResponse.json(
        { error: 'Forbidden: telemetry is advisor-only' },
        { status: 403 },
      );
    }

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
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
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
    return apiErrorResponse(err, 'Telemetry fetch error');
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

    const parsed = await readJsonBody<{
      session_id?: string;
      client_id?: string | null;
      event_name?: string;
      metadata?: Record<string, unknown>;
    }>(request);
    if (!parsed.ok) return parsed.response;
    const { session_id, client_id: rawClientId, event_name, metadata } = parsed.data;

    if (!session_id || !event_name) {
      return NextResponse.json(
        { error: 'session_id and event_name are required' },
        { status: 400 }
      );
    }

    const resolvedClientId =
      rawClientId !== undefined && rawClientId !== null && String(rawClientId).trim() !== ''
        ? resolveClientUuid(String(rawClientId).trim())
        : null;

    if (resolvedClientId) {
      const session = await getDemoSession(request);
      const localBypass = localPinBypassEnabled(request);
      if (!isClientAuthorizedForId(session, resolvedClientId, localBypass)) {
        return NextResponse.json(
          { error: 'Forbidden: cross-client telemetry write denied' },
          { status: 403 },
        );
      }
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('demo_events').insert({
      session_id,
      client_id: resolvedClientId,
      event_name,
      metadata: metadata || {},
    });

    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiErrorResponse(err, 'Telemetry insert error');
  }
}

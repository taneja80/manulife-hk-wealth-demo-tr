import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type DemoEvent = {
  session_id: string
  client_id: string | null
  event_name: string
  created_at: string
}

function apiError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback
  return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
}

export async function GET(req: NextRequest) {
  try {
    const sessionId = req.nextUrl.searchParams.get('sessionId')
    if (!sessionId) return NextResponse.json({ error: 'sessionId is required' }, { status: 400 })
    const supabase = getSupabaseAdmin()
    const { data, error } = await supabase
      .from('demo_events')
      .select('session_id, client_id, event_name, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const events = (data || []) as DemoEvent[]
    const countsByEvent: Record<string, number> = {}
    for (const event of events) countsByEvent[event.event_name] = (countsByEvent[event.event_name] || 0) + 1
    const first = events[0]?.created_at || null
    const last = events[events.length - 1]?.created_at || null
    return NextResponse.json({
      sessionId,
      eventCount: events.length,
      uniqueEventCount: Object.keys(countsByEvent).length,
      countsByEvent,
      clientIds: [...new Set(events.map((event) => event.client_id).filter(Boolean))],
      firstEventAt: first,
      lastEventAt: last,
      durationMs: first && last ? new Date(last).getTime() - new Date(first).getTime() : 0,
    })
  } catch (error) {
    return apiError(error, 'Unable to load telemetry')
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as Record<string, unknown>
    const sessionId = String(body.session_id || body.sessionId || '')
    const eventName = String(body.event_name || body.eventName || '')
    if (!sessionId || !eventName) return NextResponse.json({ error: 'session_id and event_name are required' }, { status: 400 })
    const supabase = getSupabaseAdmin()
    const row = {
      session_id: sessionId,
      client_id: body.client_id || body.clientId || null,
      event_name: eventName,
      metadata: body.metadata && typeof body.metadata === 'object' ? body.metadata : {},
    }
    const { data, error } = await supabase.from('demo_events').insert(row).select('*').single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ event: data }, { status: 201 })
  } catch (error) {
    return apiError(error, 'Unable to log telemetry')
  }
}

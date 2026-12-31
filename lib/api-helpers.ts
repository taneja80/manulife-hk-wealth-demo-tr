import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'

export async function readJsonBody<T = Record<string, unknown>>(
  req: NextRequest,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const parsed = await req.json()
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 }),
      }
    }
    return { ok: true, data: parsed as T }
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 }),
    }
  }
}

export async function verifyCaseBelongsToClient(
  supabase: SupabaseClient,
  caseId: string,
  clientId: string,
): Promise<NextResponse | null> {
  const { data, error } = await supabase
    .from('cases')
    .select('id')
    .eq('id', caseId)
    .eq('client_id', clientId)
    .maybeSingle()
  if (error) throw error
  if (!data) {
    return NextResponse.json(
      { error: 'Forbidden: case_id does not belong to client' },
      { status: 403 },
    )
  }
  return null
}

export function apiErrorResponse(error: unknown, fallback: string): NextResponse {
  const message = error instanceof Error ? error.message : fallback
  return NextResponse.json(
    { error: message },
    { status: message.startsWith('Missing runtime secret') ? 503 : 500 },
  )
}

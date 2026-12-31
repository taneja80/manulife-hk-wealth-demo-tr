import { NextRequest, NextResponse } from 'next/server'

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

export function apiErrorResponse(error: unknown, fallback: string): NextResponse {
  const message = error instanceof Error ? error.message : fallback
  return NextResponse.json(
    { error: message },
    { status: message.startsWith('Missing runtime secret') ? 503 : 500 },
  )
}

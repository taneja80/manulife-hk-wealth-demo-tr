import { NextRequest, NextResponse } from 'next/server'
import { KELVIN_WONG_ID } from '@/data/seed-kelvin-wong'
import {
  DEMO_AUTH_COOKIE,
  createDemoAuthCookieValue,
  demoRoleFromNextPath,
  extractClientIdFromNextPath,
  safeInternalNextPath,
  type DemoAuthRole,
} from '@/lib/demo-auth'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const pin = String((body as { pin?: unknown }).pin || '')
  const nextPath = safeInternalNextPath(String((body as { next?: unknown }).next || '/advisor'))
  const requestedRole = (body as { role?: unknown }).role
  const role: DemoAuthRole =
    requestedRole === 'client' || requestedRole === 'advisor'
      ? requestedRole
      : demoRoleFromNextPath(nextPath)

  const expectedPin = process.env.DEMO_ACCESS_PIN
  if (!expectedPin) {
    return NextResponse.json({ error: 'Demo access PIN not configured' }, { status: 503 })
  }

  if (pin.trim() !== expectedPin.trim()) {
    return NextResponse.json({ error: 'Invalid executive demo PIN.' }, { status: 401 })
  }

  const rawClientId = (body as { clientId?: unknown }).clientId
  const boundClientId =
    role === 'client'
      ? (typeof rawClientId === 'string' && rawClientId.trim()) ||
        extractClientIdFromNextPath(nextPath) ||
        KELVIN_WONG_ID
      : undefined

  const sessionValue = await createDemoAuthCookieValue(expectedPin, role, boundClientId)
  const res = NextResponse.json({
    ok: true,
    role,
    ...(boundClientId ? { clientId: boundClientId } : {}),
  })
  res.cookies.set(DEMO_AUTH_COOKIE, sessionValue, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  })
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.delete(DEMO_AUTH_COOKIE)
  return res
}

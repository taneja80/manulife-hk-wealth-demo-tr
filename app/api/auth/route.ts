import { NextRequest, NextResponse } from 'next/server'
import { KELVIN_WONG_ID } from '@/data/seed-kelvin-wong'
import {
  DEMO_AUTH_COOKIE,
  DEMO_PRESENTER_COOKIE,
  constantTimeEqual,
  createDemoAuthCookieValue,
  createPresenterCookieValue,
  demoRoleFromNextPath,
  enforceAuthRateLimit,
  extractClientIdFromNextPath,
  getDemoSession,
  hasValidPresenterSession,
  localPinBypassEnabled,
  safeInternalNextPath,
  type DemoAuthRole,
} from '@/lib/demo-auth'

const DEMO_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 60 * 24 * 7, // 7 days
}

export async function GET(req: NextRequest) {
  const localBypass = localPinBypassEnabled(req)
  if (localBypass) {
    return NextResponse.json(
      {
        authenticated: true,
        role: 'advisor' as DemoAuthRole,
        clientId: null,
        canSwitchSurface: true,
        localBypass: true,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const session = await getDemoSession(req)
  const canSwitchSurface = session ? await hasValidPresenterSession(req) : false
  return NextResponse.json(
    {
      authenticated: Boolean(session),
      role: session?.role ?? null,
      clientId: session?.clientId ?? null,
      canSwitchSurface,
      localBypass: false,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function POST(req: NextRequest) {
  const rateLimited = enforceAuthRateLimit(req)
  if (rateLimited) return rateLimited

  const raw = await req.json().catch(() => null)
  const body =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {}
  const pin = String(body.pin || '')
  const nextPath = safeInternalNextPath(String(body.next || '/advisor'))
  const requestedRole = body.role
  const role: DemoAuthRole =
    requestedRole === 'client' || requestedRole === 'advisor'
      ? requestedRole
      : demoRoleFromNextPath(nextPath)

  const expectedPin = process.env.DEMO_ACCESS_PIN
  if (!expectedPin) {
    return NextResponse.json({ error: 'Demo access PIN not configured' }, { status: 503 })
  }

  if (!constantTimeEqual(pin.trim(), expectedPin.trim())) {
    return NextResponse.json({ error: 'Invalid executive demo PIN.' }, { status: 401 })
  }

  const rawClientId = body.clientId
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
  res.cookies.set(DEMO_AUTH_COOKIE, sessionValue, DEMO_COOKIE_OPTIONS)
  if (role === 'advisor') {
    const presenterValue = await createPresenterCookieValue(expectedPin)
    res.cookies.set(DEMO_PRESENTER_COOKIE, presenterValue, DEMO_COOKIE_OPTIONS)
  } else {
    res.cookies.delete(DEMO_PRESENTER_COOKIE)
  }
  return res
}

export async function PATCH(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const body =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {}
  const rawRole = body.role
  const rawClientId = body.clientId

  if (localPinBypassEnabled(req)) {
    if (rawRole !== 'advisor' && rawRole !== 'client') {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    }
    const boundClientId =
      rawRole === 'client'
        ? (typeof rawClientId === 'string' && rawClientId.trim()) || KELVIN_WONG_ID
        : undefined
    return NextResponse.json({
      ok: true,
      role: rawRole,
      ...(boundClientId ? { clientId: boundClientId } : {}),
      localBypass: true,
    })
  }

  const expectedPin = process.env.DEMO_ACCESS_PIN
  if (!expectedPin) {
    return NextResponse.json({ error: 'Demo access PIN not configured' }, { status: 503 })
  }

  if (!(await hasValidPresenterSession(req))) {
    return NextResponse.json(
      { error: 'Forbidden: presenter session required to switch role or persona' },
      { status: 403 },
    )
  }

  if (rawRole !== 'advisor' && rawRole !== 'client') {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
  }

  const role: DemoAuthRole = rawRole
  const boundClientId =
    role === 'client'
      ? (typeof rawClientId === 'string' && rawClientId.trim()) || KELVIN_WONG_ID
      : undefined

  const sessionValue = await createDemoAuthCookieValue(expectedPin, role, boundClientId)
  const res = NextResponse.json({
    ok: true,
    role,
    ...(boundClientId ? { clientId: boundClientId } : {}),
  })
  res.cookies.set(DEMO_AUTH_COOKIE, sessionValue, DEMO_COOKIE_OPTIONS)
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.delete(DEMO_AUTH_COOKIE)
  res.cookies.delete(DEMO_PRESENTER_COOKIE)
  return res
}

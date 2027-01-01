import { NextRequest, NextResponse } from 'next/server'
import {
  DEMO_AUTH_COOKIE,
  localPinBypassEnabled,
  parseDemoAuthCookie,
  safeInternalNextPath,
} from '@/lib/demo-auth'

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/api/auth') ||
    // Exact health liveness only — do not skip the gate for /api/health-claims etc.
    pathname === '/api/health' ||
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico' ||
    pathname === '/icon.svg' ||
    pathname === '/icon-light-32x32.png' ||
    pathname === '/icon-dark-32x32.png' ||
    pathname === '/apple-icon.png'
  ) {
    return NextResponse.next()
  }

  // Local bypass only when DEMO_ACCESS_PIN is unset (never on published / PIN-gated demos).
  if (localPinBypassEnabled(req)) {
    return NextResponse.next()
  }

  // Preserve query string (e.g. /client?clientId=patrick-cheung) across the PIN gate.
  const nextTarget = `${pathname}${req.nextUrl.search}`

  const pin = process.env.DEMO_ACCESS_PIN
  // Fail closed outside local bypass when PIN is not configured
  if (!pin) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Demo access PIN not configured' }, { status: 503 })
    }
    const loginUrl = req.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.searchParams.set('next', safeInternalNextPath(nextTarget))
    return NextResponse.redirect(loginUrl)
  }

  const session = await parseDemoAuthCookie(req.cookies.get(DEMO_AUTH_COOKIE)?.value, pin)
  if (session) {
    return NextResponse.next()
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const loginUrl = req.nextUrl.clone()
  loginUrl.pathname = '/login'
  loginUrl.searchParams.set('next', safeInternalNextPath(nextTarget))
  return NextResponse.redirect(loginUrl)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon\\.svg|icon-light-32x32\\.png|icon-dark-32x32\\.png|apple-icon\\.png).*)'],
}

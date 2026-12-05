import { NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'manulife_demo_auth';

export function middleware(req: NextRequest) {
  const pin = process.env.DEMO_ACCESS_PIN;
  if (!pin) return NextResponse.next();

  // Bypass locally & in Grok Build sandbox unless FORCE_LOCAL_PIN=true
  const host = req.headers.get('host') || '';
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  if (isLocal && process.env.FORCE_LOCAL_PIN !== 'true') {
    return NextResponse.next();
  }

  const { pathname } = req.nextUrl;
  // /demo-stage, /advisor, /client and APIs (except auth/health) all require DEMO_ACCESS_PIN
  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/health') ||
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  const authCookie = req.cookies.get(COOKIE_NAME)?.value;
  if (authCookie === pin) {
    return NextResponse.next();
  }

  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = '/login';
  loginUrl.searchParams.set('next', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

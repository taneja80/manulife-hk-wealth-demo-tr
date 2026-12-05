import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import {
  demoRoleFromNextPath,
  safeInternalNextPath,
  type DemoAuthRole,
} from '@/lib/demo-auth-shared'
import type { DemoSurface } from '@/lib/demo-surface'

export const DEMO_AUTH_COOKIE = 'manulife_demo_auth'
export type { DemoAuthRole }
export { demoRoleFromNextPath, safeInternalNextPath }

const SESSION_MESSAGE = 'one-manulife-demo-session-v1'

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return toHex(sig)
}

/** Opaque role-bound session token — never store the raw PIN in the cookie. */
export async function createDemoAuthCookieValue(pin: string, role: DemoAuthRole): Promise<string> {
  const token = await hmacHex(pin.trim(), `${SESSION_MESSAGE}:${role}`)
  return `${role}.${token}`
}

export async function parseDemoAuthCookie(
  cookieValue: string | undefined,
  pin: string | undefined,
): Promise<{ role: DemoAuthRole } | null> {
  if (!cookieValue || !pin) return null
  const [role, token] = cookieValue.split('.')
  if (role !== 'advisor' && role !== 'client') return null
  if (!token) return null
  const expected = await hmacHex(pin.trim(), `${SESSION_MESSAGE}:${role}`)
  if (token !== expected) return null
  return { role }
}

export function isLocalDemoHost(req: NextRequest): boolean {
  const host = req.headers.get('host') || ''
  return host.startsWith('localhost') || host.startsWith('127.0.0.1')
}

/**
 * Dev convenience only when no PIN is configured.
 * If DEMO_ACCESS_PIN is set (published / demo environments), never skip the gate —
 * including localhost Host headers.
 */
export function localPinBypassEnabled(req: NextRequest): boolean {
  if (process.env.DEMO_ACCESS_PIN) return false
  if (process.env.NODE_ENV === 'production') return false
  return isLocalDemoHost(req)
}

/** Shared Vertex / AI call limiter (per isolate). */
export function enforceAiRateLimit(req: NextRequest): NextResponse | null {
  const ip = clientIpFromRequest(req)
  const limited = allowRateLimitedRequest(`ai:${ip}`, 20, 60_000)
  if (limited.allowed) return null
  return NextResponse.json(
    { error: 'AI rate limit exceeded. Please retry shortly.' },
    { status: 429, headers: { 'Retry-After': String(limited.retryAfterSec) } },
  )
}

export async function hasValidDemoSession(req: NextRequest): Promise<boolean> {
  const pin = process.env.DEMO_ACCESS_PIN
  const parsed = await parseDemoAuthCookie(req.cookies.get(DEMO_AUTH_COOKIE)?.value, pin)
  return Boolean(parsed)
}

/**
 * Advisor surface privilege requires an advisor-role demo session (or local bypass).
 * Missing/unknown headers default to the strictest surface (`client`).
 */
export async function resolveDemoSurface(req: NextRequest): Promise<DemoSurface> {
  const claimed = (req.headers.get('x-demo-surface') || '').toLowerCase()
  const pin = process.env.DEMO_ACCESS_PIN
  const session = await parseDemoAuthCookie(req.cookies.get(DEMO_AUTH_COOKIE)?.value, pin)
  const localBypass = localPinBypassEnabled(req)

  if (claimed === 'advisor') {
    // Local bypass only applies when no PIN is configured (see localPinBypassEnabled).
    if (localBypass || session?.role === 'advisor') return 'advisor'
    return 'client'
  }
  if (claimed === 'co_browse') return 'co_browse'
  if (claimed === 'client') return 'client'
  // No header: bind to the authenticated role instead of defaulting to client
  // (which would leak client-only payloads to advisor sessions).
  if (localBypass || session?.role === 'advisor') return 'advisor'
  return 'client'
}

/** True when the caller may read client-private vault fields (not just claim client surface). */
export async function hasClientPrivateAccess(req: NextRequest): Promise<boolean> {
  if (localPinBypassEnabled(req)) return true
  const pin = process.env.DEMO_ACCESS_PIN
  const session = await parseDemoAuthCookie(req.cookies.get(DEMO_AUTH_COOKIE)?.value, pin)
  return session?.role === 'client'
}

/** Block mutating demo APIs when the PIN gate is active and the caller is unauthenticated. */
export async function requireDemoMutationAccess(req: NextRequest): Promise<NextResponse | null> {
  if (localPinBypassEnabled(req)) return null
  const pin = process.env.DEMO_ACCESS_PIN
  if (!pin) {
    return NextResponse.json({ error: 'Demo access PIN not configured' }, { status: 503 })
  }
  if (!(await hasValidDemoSession(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return null
}

type RateBucket = { count: number; resetAt: number }
const rateBuckets = new Map<string, RateBucket>()

/** Simple in-memory fixed-window limiter (per serverless isolate). */
export function allowRateLimitedRequest(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now()
  const entry = rateBuckets.get(key)
  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs })
    return { allowed: true, retryAfterSec: 0 }
  }
  if (entry.count >= limit) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) }
  }
  entry.count += 1
  return { allowed: true, retryAfterSec: 0 }
}

export function clientIpFromRequest(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown'
  return req.headers.get('x-real-ip') || 'unknown'
}

import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { deterministicUuid } from '@/data/ids'
import {
  demoRoleFromNextPath,
  extractClientIdFromNextPath,
  safeInternalNextPath,
  type DemoAuthRole,
} from '@/lib/demo-auth-shared'
import type { DemoSurface } from '@/lib/demo-surface'

export const DEMO_AUTH_COOKIE = 'manulife_demo_auth'
export const DEMO_PRESENTER_COOKIE = 'manulife_demo_presenter'
export type { DemoAuthRole }
export type DemoSession = { role: DemoAuthRole; clientId?: string }
export { demoRoleFromNextPath, extractClientIdFromNextPath, safeInternalNextPath }

const SESSION_MESSAGE = 'one-manulife-demo-session-v1'
const PRESENTER_MESSAGE = 'one-manulife-demo-presenter-v1'

const EXPLICIT_SLUG_UUID_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['kelvin-wong', '11111111-1111-4111-8111-000000000000'],
  ['catherine-leung', '11111111-1111-4111-8111-000000000016'],
  ['patrick-cheung', '11111111-1111-4111-8111-000000000017'],
  ['marcus-ho', '11111111-1111-4111-8111-000000000018'],
  ['vivian-kwok', '11111111-1111-4111-8111-000000000019'],
]

const SEED_SLUGS = [
  'kenneth-wong',
  'grace-cheung',
  'victor-leung',
  'raymond-michelle-chan',
  'mei-ling-ho',
  'david-lin',
  'chloe-tam',
  'jason-sarah-lam',
  'marcus-yeung',
  'priya-nair',
  'sophia-lau',
  'arjun-mehta',
  'catherine-kwok',
  'peter-chan',
  'daniel-wu',
] as const

const UUID_TO_SLUG = new Map<string, string>()
const SLUG_TO_UUID = new Map<string, string>()

for (const [slug, id] of EXPLICIT_SLUG_UUID_PAIRS) {
  UUID_TO_SLUG.set(id.toLowerCase(), slug)
  SLUG_TO_UUID.set(slug.toLowerCase(), id.toLowerCase())
}
for (const slug of SEED_SLUGS) {
  const id = deterministicUuid(`client:${slug}`).toLowerCase()
  UUID_TO_SLUG.set(id, slug)
  SLUG_TO_UUID.set(slug, id)
}

export function resolveCanonicalClientIdentifiers(
  idOrSlug: string,
  knownSlug?: string | null,
): Set<string> {
  const ids = new Set<string>()
  const normalized = idOrSlug.trim().toLowerCase()
  if (!normalized) return ids

  ids.add(normalized)
  const slugFromUuid = UUID_TO_SLUG.get(normalized)
  if (slugFromUuid) ids.add(slugFromUuid)

  const uuidFromSlug = SLUG_TO_UUID.get(normalized)
  if (uuidFromSlug) ids.add(uuidFromSlug)

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalized)) {
    ids.add(deterministicUuid(`client:${normalized}`).toLowerCase())
  }

  if (knownSlug && knownSlug.trim()) {
    const cleanSlug = knownSlug.trim().toLowerCase()
    ids.add(cleanSlug)
    const mapped = SLUG_TO_UUID.get(cleanSlug)
    if (mapped) ids.add(mapped)
    ids.add(deterministicUuid(`client:${cleanSlug}`).toLowerCase())
  }

  return ids
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Resolve a known client slug to its canonical UUID; pass UUIDs through unchanged. */
export function resolveClientUuid(idOrSlug: string): string {
  const trimmed = idOrSlug.trim()
  if (!trimmed) return ''
  if (UUID_REGEX.test(trimmed)) return trimmed
  const lower = trimmed.toLowerCase()
  const mapped = SLUG_TO_UUID.get(lower)
  if (mapped) return mapped
  return deterministicUuid(`client:${lower}`)
}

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

/** Edge-safe constant-time byte XOR comparison (no early return on length mismatch). */
export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder()
  const ab = enc.encode(a)
  const bb = enc.encode(b)
  const maxLen = Math.max(ab.length, bb.length)
  let diff = ab.length ^ bb.length
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0)
  }
  return diff === 0
}

/** Opaque role-bound (and optionally client-subject-bound) session token — never store the raw PIN in the cookie. */
export async function createDemoAuthCookieValue(
  pin: string,
  role: DemoAuthRole,
  clientId?: string,
): Promise<string> {
  const cleanClientId = role === 'client' ? clientId?.trim() : undefined
  if (cleanClientId) {
    const token = await hmacHex(pin.trim(), `${SESSION_MESSAGE}:client:${cleanClientId}`)
    return `client.${encodeURIComponent(cleanClientId)}.${token}`
  }
  const token = await hmacHex(pin.trim(), `${SESSION_MESSAGE}:${role}`)
  return `${role}.${token}`
}

/** Opaque HMAC-SHA256 presenter capability token — never embeds the raw PIN and uses a distinct domain message. */
export async function createPresenterCookieValue(pin: string): Promise<string> {
  return hmacHex(pin.trim(), PRESENTER_MESSAGE)
}

export async function parsePresenterCookie(
  cookieValue: string | undefined,
  pin: string | undefined,
): Promise<boolean> {
  if (!cookieValue || !pin) return false
  const expected = await hmacHex(pin.trim(), PRESENTER_MESSAGE)
  return constantTimeEqual(cookieValue, expected)
}

export async function hasValidPresenterSession(req: NextRequest): Promise<boolean> {
  const pin = process.env.DEMO_ACCESS_PIN
  return parsePresenterCookie(req.cookies.get(DEMO_PRESENTER_COOKIE)?.value, pin)
}

export async function parseDemoAuthCookie(
  cookieValue: string | undefined,
  pin: string | undefined,
): Promise<DemoSession | null> {
  if (!cookieValue || !pin) return null
  const parts = cookieValue.split('.')
  if (parts.length === 2) {
    const [role, token] = parts
    if (role !== 'advisor' && role !== 'client') return null
    if (!token) return null
    const expected = await hmacHex(pin.trim(), `${SESSION_MESSAGE}:${role}`)
    if (!constantTimeEqual(token, expected)) return null
    return { role }
  }
  if (parts.length === 3) {
    const [role, encodedClientId, token] = parts
    if (role !== 'client' || !encodedClientId || !token) return null
    let clientId = ''
    try {
      clientId = decodeURIComponent(encodedClientId).trim()
    } catch {
      return null
    }
    if (!clientId) return null
    const expected = await hmacHex(pin.trim(), `${SESSION_MESSAGE}:client:${clientId}`)
    if (!constantTimeEqual(token, expected)) return null
    return { role: 'client', clientId }
  }
  return null
}

export async function getDemoSession(req: NextRequest): Promise<DemoSession | null> {
  const pin = process.env.DEMO_ACCESS_PIN
  return parseDemoAuthCookie(req.cookies.get(DEMO_AUTH_COOKIE)?.value, pin)
}

export function isClientAuthorizedForId(
  session: DemoSession | null,
  requestedClientId: string,
  localBypass: boolean,
  knownSlug?: string | null,
): boolean {
  if (localBypass) return true
  if (!session) return false
  if (session.role === 'advisor') return true
  if (!session.clientId) return false
  const allowed = resolveCanonicalClientIdentifiers(session.clientId)
  const target = resolveCanonicalClientIdentifiers(requestedClientId, knownSlug)
  for (const id of target) {
    if (allowed.has(id)) return true
  }
  return false
}

export function isLocalDemoHost(req: NextRequest): boolean {
  const host = (req.headers.get('host') || '').trim().toLowerCase()
  return (
    host === 'localhost' ||
    host.startsWith('localhost:') ||
    host === '127.0.0.1' ||
    host.startsWith('127.0.0.1:')
  )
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

/** Auth PIN attempt limiter (10 attempts per 5 minutes per IP, per isolate). */
export function enforceAuthRateLimit(req: NextRequest): NextResponse | null {
  const ip = clientIpFromRequest(req)
  const limited = allowRateLimitedRequest(`auth:${ip}`, 10, 300_000)
  if (limited.allowed) return null
  return NextResponse.json(
    { error: 'Too many authentication attempts. Please retry later.' },
    { status: 429, headers: { 'Retry-After': String(limited.retryAfterSec) } },
  )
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
  if (claimed === 'co_browse') {
    if (localBypass || session?.role === 'advisor') return 'co_browse'
    return 'client'
  }
  if (claimed === 'client') return 'client'
  // No header: bind to the authenticated role instead of defaulting to client
  // (which would leak client-only payloads to advisor sessions).
  if (localBypass || session?.role === 'advisor') return 'advisor'
  return 'client'
}

/** True when the caller may read/write client-private vault fields for the target client. */
export async function hasClientPrivateAccess(
  req: NextRequest,
  requestedClientId?: string,
  knownSlug?: string | null,
): Promise<boolean> {
  if (localPinBypassEnabled(req)) return true
  const session = await getDemoSession(req)
  if (session?.role !== 'client') return false
  if (requestedClientId !== undefined) {
    if (!session.clientId) return false
    const allowed = resolveCanonicalClientIdentifiers(session.clientId)
    const target = resolveCanonicalClientIdentifiers(requestedClientId, knownSlug)
    for (const id of target) {
      if (allowed.has(id)) return true
    }
    return false
  }
  return true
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

const RATE_BUCKET_PRUNE_THRESHOLD = 500
const RATE_BUCKET_PRUNE_COOLDOWN_MS = 30_000
const RATE_BUCKET_MAX_SIZE = 2000

type RateBucket = { count: number; resetAt: number }
const rateBuckets = new Map<string, RateBucket>()
let lastPruneAt = 0

/** Simple in-memory fixed-window limiter (per serverless isolate) with cooldown pruning and a hard cap. */
export function allowRateLimitedRequest(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now()
  if (
    rateBuckets.size > RATE_BUCKET_PRUNE_THRESHOLD &&
    (now - lastPruneAt >= RATE_BUCKET_PRUNE_COOLDOWN_MS || now < lastPruneAt)
  ) {
    lastPruneAt = now
    for (const [k, v] of rateBuckets) {
      if (now >= v.resetAt) {
        rateBuckets.delete(k)
      }
    }
  }
  const entry = rateBuckets.get(key)
  if (!entry || now >= entry.resetAt) {
    if (!entry && rateBuckets.size >= RATE_BUCKET_MAX_SIZE) {
      const oldestKey = rateBuckets.keys().next().value
      if (oldestKey !== undefined) {
        rateBuckets.delete(oldestKey)
      }
    }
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
  const vercelForwarded = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
  if (vercelForwarded) return vercelForwarded
  const realIp = req.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwarded) return forwarded
  return 'unknown'
}

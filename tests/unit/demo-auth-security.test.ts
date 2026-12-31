import { afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import {
  DEMO_AUTH_COOKIE,
  DEMO_PRESENTER_COOKIE,
  allowRateLimitedRequest,
  clientIpFromRequest,
  constantTimeEqual,
  createDemoAuthCookieValue,
  createPresenterCookieValue,
  enforceAiRateLimit,
  enforceAuthRateLimit,
  hasClientPrivateAccess,
  hasValidPresenterSession,
  localPinBypassEnabled,
  parseDemoAuthCookie,
  parsePresenterCookie,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import { demoRoleFromNextPath, safeInternalNextPath } from '@/lib/demo-auth-shared'
import { DELETE, GET, PATCH, POST } from '@/app/api/auth/route'
import { KELVIN_WONG_ID } from '@/data/seed-kelvin-wong'
import { PATRICK_CHEUNG_ID } from '@/data/seed-velocity-personas'

function req(url: string, headers?: Record<string, string>, cookie?: string) {
  const init: { headers: Record<string, string> } = {
    headers: { ...(headers || {}) },
  }
  if (cookie) init.headers.cookie = cookie
  return new NextRequest(url, init)
}

function makeJsonReq(
  method: string,
  url: string,
  body?: unknown,
  opts?: { headers?: Record<string, string>; cookies?: Record<string, string> },
) {
  const headers: Record<string, string> = { ...(opts?.headers || {}) }
  if (body !== undefined) {
    headers['content-type'] = 'application/json'
  }
  if (opts?.cookies && Object.keys(opts.cookies).length > 0) {
    headers.cookie = Object.entries(opts.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ')
  }
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

describe('Demo auth hardening', () => {
  const prevPin = process.env.DEMO_ACCESS_PIN

  afterEach(() => {
    if (prevPin === undefined) delete process.env.DEMO_ACCESS_PIN
    else process.env.DEMO_ACCESS_PIN = prevPin
  })

  it('issues role-bound opaque cookies that never embed the raw PIN', async () => {
    const pin = '246810'
    const cookie = await createDemoAuthCookieValue(pin, 'advisor')
    expect(cookie.startsWith('advisor.')).toBe(true)
    expect(cookie.toLowerCase()).not.toContain(pin)

    const parsed = await parseDemoAuthCookie(cookie, pin)
    expect(parsed).toEqual({ role: 'advisor' })
    expect(await parseDemoAuthCookie(cookie, 'wrong-pin')).toBeNull()
    expect(await parseDemoAuthCookie(`client.${cookie.slice(8)}`, pin)).toBeNull()
  })

  it('blocks open redirects and unsafe next targets', () => {
    expect(safeInternalNextPath('/advisor')).toBe('/advisor')
    expect(safeInternalNextPath('/client?clientId=kelvin-wong')).toBe('/client?clientId=kelvin-wong')
    expect(safeInternalNextPath('https://evil.example')).toBe('/advisor')
    expect(safeInternalNextPath('//evil.example')).toBe('/advisor')
    expect(safeInternalNextPath('javascript:alert(1)')).toBe('/advisor')
    expect(demoRoleFromNextPath('/client')).toBe('client')
    expect(demoRoleFromNextPath('/advisor/clients/kelvin-wong')).toBe('advisor')
  })

  it('rate-limits repeated live Policy X-Ray style keys', () => {
    const key = `test-xray-${Date.now()}`
    for (let i = 0; i < 5; i++) {
      expect(allowRateLimitedRequest(key, 5, 60_000).allowed).toBe(true)
    }
    expect(allowRateLimitedRequest(key, 5, 60_000).allowed).toBe(false)
  })

  it('never bypasses the PIN gate when DEMO_ACCESS_PIN is set, even on localhost', () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    expect(localPinBypassEnabled(req('http://localhost:3000/advisor'))).toBe(false)
    expect(localPinBypassEnabled(req('http://127.0.0.1:3000/client'))).toBe(false)
  })

  it('does not elevate advisor surface from a client-role session header alone', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    const clientCookie = await createDemoAuthCookieValue('246810', 'client')
    const surface = await resolveDemoSurface(
      req('http://localhost:3000/api/clients', { 'x-demo-surface': 'advisor' }, `${DEMO_AUTH_COOKIE}=${clientCookie}`),
    )
    expect(surface).toBe('client')
  })

  it('defaults missing surface headers to the authenticated role', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    const advisorCookie = await createDemoAuthCookieValue('246810', 'advisor')
    const surface = await resolveDemoSurface(
      req('http://localhost:3000/api/health-claims', {}, `${DEMO_AUTH_COOKIE}=${advisorCookie}`),
    )
    expect(surface).toBe('advisor')
  })

  it('rate-limits shared AI endpoints per IP', () => {
    const ipReq = req('http://localhost:3000/api/ai/brief', { 'x-forwarded-for': `203.0.113.${Date.now() % 200}` })
    for (let i = 0; i < 20; i++) {
      expect(enforceAiRateLimit(ipReq)).toBeNull()
    }
    expect(enforceAiRateLimit(ipReq)?.status).toBe(429)
  })
})

describe('demo-auth security primitives', () => {
  const prevPin = process.env.DEMO_ACCESS_PIN

  afterEach(() => {
    vi.useRealTimers()
    if (prevPin === undefined) delete process.env.DEMO_ACCESS_PIN
    else process.env.DEMO_ACCESS_PIN = prevPin
  })

  it('constantTimeEqual compares equal, same-length mismatch, and different-length strings accurately', () => {
    expect(constantTimeEqual('', '')).toBe(true)
    expect(constantTimeEqual('246810', '246810')).toBe(true)
    expect(constantTimeEqual('abcdef', 'abcdef')).toBe(true)
    expect(constantTimeEqual('246810', '246811')).toBe(false)
    expect(constantTimeEqual('abcdef', 'abcdeg')).toBe(false)
    expect(constantTimeEqual('246810', '24681')).toBe(false)
    expect(constantTimeEqual('24681', '246810')).toBe(false)
    expect(constantTimeEqual('short', 'a-much-longer-secret')).toBe(false)
    expect(constantTimeEqual('é', 'e')).toBe(false)
  })

  it('createPresenterCookieValue produces an opaque HMAC token without embedding the PIN and distinct from session tokens', async () => {
    const pin = '246810'
    const presenterToken = await createPresenterCookieValue(pin)
    const advisorSession = await createDemoAuthCookieValue(pin, 'advisor')

    expect(presenterToken).toBeTruthy()
    expect(presenterToken).not.toContain(pin)
    expect(presenterToken).not.toBe(advisorSession)
    expect(advisorSession).not.toContain(presenterToken)

    expect(await parsePresenterCookie(presenterToken, pin)).toBe(true)
    expect(await parsePresenterCookie(presenterToken, ` ${pin} `)).toBe(true)
    expect(await parsePresenterCookie(presenterToken, '999999')).toBe(false)
    expect(await parsePresenterCookie(advisorSession, pin)).toBe(false)
    expect(await parsePresenterCookie(undefined, pin)).toBe(false)
    expect(await parsePresenterCookie(presenterToken, undefined)).toBe(false)

    // Presenter cookie must never satisfy parseDemoAuthCookie
    expect(await parseDemoAuthCookie(presenterToken, pin)).toBeNull()
  })

  it('hasValidPresenterSession validates the presenter cookie against DEMO_ACCESS_PIN', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    const token = await createPresenterCookieValue('246810')
    const validReq = makeJsonReq('GET', 'http://localhost:3000/api/auth', undefined, {
      cookies: { [DEMO_PRESENTER_COOKIE]: token },
    })
    const invalidReq = makeJsonReq('GET', 'http://localhost:3000/api/auth', undefined, {
      cookies: { [DEMO_PRESENTER_COOKIE]: 'tampered-value' },
    })
    const missingReq = makeJsonReq('GET', 'http://localhost:3000/api/auth')

    expect(await hasValidPresenterSession(validReq)).toBe(true)
    expect(await hasValidPresenterSession(invalidReq)).toBe(false)
    expect(await hasValidPresenterSession(missingReq)).toBe(false)
  })

  it('enforceAuthRateLimit allows 10 attempts per 5 minutes per IP and returns 429 with Retry-After on the 11th', () => {
    const ip = '198.51.100.42'
    for (let i = 0; i < 10; i += 1) {
      const req = makeJsonReq('POST', 'http://localhost:3000/api/auth', undefined, {
        headers: { 'x-forwarded-for': ip },
      })
      expect(enforceAuthRateLimit(req)).toBeNull()
    }
    const blockedReq = makeJsonReq('POST', 'http://localhost:3000/api/auth', undefined, {
      headers: { 'x-forwarded-for': ip },
    })
    const res = enforceAuthRateLimit(blockedReq)
    expect(res).not.toBeNull()
    expect(res!.status).toBe(429)
    expect(Number(res!.headers.get('Retry-After'))).toBeGreaterThan(0)

    // Distinct IP is unaffected
    const otherIpReq = makeJsonReq('POST', 'http://localhost:3000/api/auth', undefined, {
      headers: { 'x-forwarded-for': '198.51.100.43' },
    })
    expect(enforceAuthRateLimit(otherIpReq)).toBeNull()
  })

  it('allowRateLimitedRequest prunes expired entries safely once the bucket map exceeds 500 entries', () => {
    vi.useFakeTimers()
    const start = new Date('2026-12-16T12:00:00.000Z').getTime()
    vi.setSystemTime(start)

    for (let i = 0; i < 510; i += 1) {
      expect(allowRateLimitedRequest(`prune-key-${i}`, 1, 1000).allowed).toBe(true)
    }
    // Advance past the 1-second window so all 510 entries expire and trigger pruning
    vi.setSystemTime(start + 2000)
    expect(allowRateLimitedRequest('prune-key-0', 1, 1000).allowed).toBe(true)
    // Immediate second request on the same key is still limited by the fresh window
    const limited = allowRateLimitedRequest('prune-key-0', 1, 1000)
    expect(limited.allowed).toBe(false)
    expect(limited.retryAfterSec).toBe(1)
  })
  it('allowRateLimitedRequest enforces hard max-size cap (2000) under unexpired bursts with cooldown pruning', () => {
    vi.useFakeTimers()
    const start = new Date('2026-12-31T12:00:00.000Z').getTime()
    vi.setSystemTime(start)

    // Seed an oldest unexpired entry with limit 1 (second hit would be blocked if not evicted)
    expect(allowRateLimitedRequest('burst-cap-oldest', 1, 300_000).allowed).toBe(true)
    expect(allowRateLimitedRequest('burst-cap-oldest', 1, 300_000).allowed).toBe(false)

    // Fill 2000 newer distinct unexpired keys within the same millisecond (exceeds cap of 2000)
    for (let i = 0; i < 2000; i += 1) {
      expect(allowRateLimitedRequest(`burst-cap-${i}`, 1, 300_000).allowed).toBe(true)
    }

    // Oldest unexpired key was evicted to bound memory at 2000 entries
    expect(allowRateLimitedRequest('burst-cap-oldest', 1, 300_000).allowed).toBe(true)
    // Newest key remains tracked and blocked inside its active window
    expect(allowRateLimitedRequest('burst-cap-1999', 1, 300_000).allowed).toBe(false)
  })

  it('clientIpFromRequest prefers x-vercel-forwarded-for, then x-real-ip, then x-forwarded-for', () => {
    const withVercel = makeJsonReq('POST', 'http://localhost:3000/api/auth', undefined, {
      headers: {
        'x-vercel-forwarded-for': '198.51.100.99',
        'x-real-ip': '198.51.100.88',
        'x-forwarded-for': '10.0.0.1, 198.51.100.99',
      },
    })
    expect(clientIpFromRequest(withVercel)).toBe('198.51.100.99')

    const withRealIp = makeJsonReq('POST', 'http://localhost:3000/api/auth', undefined, {
      headers: {
        'x-real-ip': '198.51.100.88',
        'x-forwarded-for': '10.0.0.2',
      },
    })
    expect(clientIpFromRequest(withRealIp)).toBe('198.51.100.88')

    const withForwardedOnly = makeJsonReq('POST', 'http://localhost:3000/api/auth', undefined, {
      headers: {
        'x-forwarded-for': '203.0.113.77, 10.0.0.3',
      },
    })
    expect(clientIpFromRequest(withForwardedOnly)).toBe('203.0.113.77')

    const withNone = makeJsonReq('POST', 'http://localhost:3000/api/auth')
    expect(clientIpFromRequest(withNone)).toBe('unknown')
  })

  it('POST auth rate limit keys on x-vercel-forwarded-for so spoofed x-forwarded-for cannot bypass it', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    for (let i = 0; i < 10; i += 1) {
      const failRes = await POST(
        makeJsonReq(
          'POST',
          'http://localhost:3000/api/auth',
          { pin: '000000', role: 'advisor' },
          {
            headers: {
              'x-vercel-forwarded-for': '198.51.100.200',
              'x-forwarded-for': `10.10.0.${i}`,
            },
          },
        ),
      )
      expect(failRes.status).toBe(401)
    }

    const blockedRes = await POST(
      makeJsonReq(
        'POST',
        'http://localhost:3000/api/auth',
        { pin: '246810', role: 'advisor' },
        {
          headers: {
            'x-vercel-forwarded-for': '198.51.100.200',
            'x-forwarded-for': '10.10.0.250',
          },
        },
      ),
    )
    expect(blockedRes.status).toBe(429)
    expect(Number(blockedRes.headers.get('Retry-After'))).toBeGreaterThan(0)
  })
})

describe('/api/auth route hardening & presenter session-switch', () => {
  const prevPin = process.env.DEMO_ACCESS_PIN

  afterEach(() => {
    if (prevPin === undefined) delete process.env.DEMO_ACCESS_PIN
    else process.env.DEMO_ACCESS_PIN = prevPin
  })

  it('POST sets manulife_demo_presenter for advisor login and omits/clears it for client login', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'

    const advisorRes = await POST(
      makeJsonReq(
        'POST',
        'http://localhost:3000/api/auth',
        { pin: '246810', role: 'advisor', next: '/advisor' },
        { headers: { 'x-forwarded-for': '203.0.113.10' } },
      ),
    )
    expect(advisorRes.status).toBe(200)
    const advisorBody = await advisorRes.json()
    expect(advisorBody).toEqual({ ok: true, role: 'advisor' })

    const authCookie = advisorRes.cookies.get(DEMO_AUTH_COOKIE)
    const presenterCookie = advisorRes.cookies.get(DEMO_PRESENTER_COOKIE)
    expect(authCookie?.value).toBeTruthy()
    expect(authCookie?.httpOnly).toBe(true)
    expect(presenterCookie?.value).toBeTruthy()
    expect(presenterCookie?.httpOnly).toBe(true)
    expect(presenterCookie?.value).not.toContain('246810')
    expect(await parsePresenterCookie(presenterCookie?.value, '246810')).toBe(true)

    // Direct client login (even if sending a stale presenter cookie) clears it
    const clientRes = await POST(
      makeJsonReq(
        'POST',
        'http://localhost:3000/api/auth',
        { pin: '246810', role: 'client', clientId: KELVIN_WONG_ID, next: '/client' },
        {
          headers: { 'x-forwarded-for': '203.0.113.11' },
          cookies: { [DEMO_PRESENTER_COOKIE]: presenterCookie!.value },
        },
      ),
    )
    expect(clientRes.status).toBe(200)
    const clientBody = await clientRes.json()
    expect(clientBody).toEqual({ ok: true, role: 'client', clientId: KELVIN_WONG_ID })

    const clientAuthCookie = clientRes.cookies.get(DEMO_AUTH_COOKIE)
    expect(clientAuthCookie?.value).toBeTruthy()
    expect(await parseDemoAuthCookie(clientAuthCookie?.value, '246810')).toEqual({
      role: 'client',
      clientId: KELVIN_WONG_ID,
    })

    const clearedPresenter = clientRes.cookies.get(DEMO_PRESENTER_COOKIE)
    expect(!clearedPresenter || clearedPresenter.value === '').toBe(true)
    if (clearedPresenter) {
      expect(await parsePresenterCookie(clearedPresenter.value, '246810')).toBe(false)
    }
  })

  it('POST returns 429 with Retry-After after 10 failed PIN attempts from the same IP', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    const ip = '203.0.113.55'

    for (let i = 0; i < 10; i += 1) {
      const failRes = await POST(
        makeJsonReq(
          'POST',
          'http://localhost:3000/api/auth',
          { pin: '000000', role: 'advisor' },
          { headers: { 'x-forwarded-for': ip } },
        ),
      )
      expect(failRes.status).toBe(401)
    }

    const throttledRes = await POST(
      makeJsonReq(
        'POST',
        'http://localhost:3000/api/auth',
        { pin: '246810', role: 'advisor' },
        { headers: { 'x-forwarded-for': ip } },
      ),
    )
    expect(throttledRes.status).toBe(429)
    expect(Number(throttledRes.headers.get('Retry-After'))).toBeGreaterThan(0)
    expect(throttledRes.headers.get('set-cookie')).toBeNull()
  })

  it('PATCH with a valid presenter cookie switches to client.<clientId> (passing hasClientPrivateAccess) and back to advisor', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    const advisorCookie = await createDemoAuthCookieValue('246810', 'advisor')
    const presenterCookie = await createPresenterCookieValue('246810')

    // Switch advisor -> client (Kelvin Wong)
    const toClientRes = await PATCH(
      makeJsonReq(
        'PATCH',
        'http://localhost:3000/api/auth',
        { role: 'client', clientId: KELVIN_WONG_ID },
        {
          cookies: {
            [DEMO_AUTH_COOKIE]: advisorCookie,
            [DEMO_PRESENTER_COOKIE]: presenterCookie,
          },
        },
      ),
    )
    expect(toClientRes.status).toBe(200)
    expect(await toClientRes.json()).toEqual({
      ok: true,
      role: 'client',
      clientId: KELVIN_WONG_ID,
    })

    const switchedClientCookie = toClientRes.cookies.get(DEMO_AUTH_COOKIE)?.value
    expect(switchedClientCookie).toBeTruthy()
    expect(await parseDemoAuthCookie(switchedClientCookie, '246810')).toEqual({
      role: 'client',
      clientId: KELVIN_WONG_ID,
    })

    // Returned cookie passes hasClientPrivateAccess for Kelvin and rejects Patrick
    const kelvinVaultReq = makeJsonReq(
      'GET',
      `http://localhost:3000/api/health-claims?clientId=${KELVIN_WONG_ID}`,
      undefined,
      {
        headers: { 'x-demo-surface': 'client' },
        cookies: { [DEMO_AUTH_COOKIE]: switchedClientCookie! },
      },
    )
    const patrickVaultReq = makeJsonReq(
      'GET',
      `http://localhost:3000/api/health-claims?clientId=${PATRICK_CHEUNG_ID}`,
      undefined,
      {
        headers: { 'x-demo-surface': 'client' },
        cookies: { [DEMO_AUTH_COOKIE]: switchedClientCookie! },
      },
    )
    expect(await hasClientPrivateAccess(kelvinVaultReq, KELVIN_WONG_ID)).toBe(true)
    expect(await hasClientPrivateAccess(patrickVaultReq, PATRICK_CHEUNG_ID)).toBe(false)

    // Presenter cookie must NOT be overwritten/cleared by PATCH
    expect(toClientRes.cookies.get(DEMO_PRESENTER_COOKIE)).toBeUndefined()

    // Switch back client -> advisor using the intact presenter cookie
    const toAdvisorRes = await PATCH(
      makeJsonReq(
        'PATCH',
        'http://localhost:3000/api/auth',
        { role: 'advisor' },
        {
          cookies: {
            [DEMO_AUTH_COOKIE]: switchedClientCookie!,
            [DEMO_PRESENTER_COOKIE]: presenterCookie,
          },
        },
      ),
    )
    expect(toAdvisorRes.status).toBe(200)
    expect(await toAdvisorRes.json()).toEqual({ ok: true, role: 'advisor' })

    const backToAdvisorCookie = toAdvisorRes.cookies.get(DEMO_AUTH_COOKIE)?.value
    expect(await parseDemoAuthCookie(backToAdvisorCookie, '246810')).toEqual({ role: 'advisor' })
  })

  it('PATCH rejects direct client cookie without presenter cookie (403, no Set-Cookie) for both advisor and cross-client switches', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    const directClientCookie = await createDemoAuthCookieValue('246810', 'client', KELVIN_WONG_ID)

    const toAdvisorRes = await PATCH(
      makeJsonReq(
        'PATCH',
        'http://localhost:3000/api/auth',
        { role: 'advisor' },
        { cookies: { [DEMO_AUTH_COOKIE]: directClientCookie } },
      ),
    )
    expect(toAdvisorRes.status).toBe(403)
    expect(toAdvisorRes.headers.get('set-cookie')).toBeNull()
    expect(await toAdvisorRes.json()).toEqual({
      error: 'Forbidden: presenter session required to switch role or persona',
    })

    const toPatrickRes = await PATCH(
      makeJsonReq(
        'PATCH',
        'http://localhost:3000/api/auth',
        { role: 'client', clientId: 'patrick-cheung' },
        { cookies: { [DEMO_AUTH_COOKIE]: directClientCookie } },
      ),
    )
    expect(toPatrickRes.status).toBe(403)
    expect(toPatrickRes.headers.get('set-cookie')).toBeNull()
  })

  it('GET returns accurate session metadata and never leaks PIN or raw cookie values', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    const advisorCookie = await createDemoAuthCookieValue('246810', 'advisor')
    const presenterCookie = await createPresenterCookieValue('246810')
    const directClientCookie = await createDemoAuthCookieValue('246810', 'client', KELVIN_WONG_ID)
    const switchedClientCookie = await createDemoAuthCookieValue('246810', 'client', 'patrick-cheung')

    // Unauthenticated
    const unauthRes = await GET(makeJsonReq('GET', 'http://localhost:3000/api/auth'))
    expect(unauthRes.status).toBe(200)
    expect(await unauthRes.json()).toEqual({
      authenticated: false,
      role: null,
      clientId: null,
      canSwitchSurface: false,
      localBypass: false,
    })

    // Advisor with presenter cookie
    const advisorRes = await GET(
      makeJsonReq('GET', 'http://localhost:3000/api/auth', undefined, {
        cookies: {
          [DEMO_AUTH_COOKIE]: advisorCookie,
          [DEMO_PRESENTER_COOKIE]: presenterCookie,
        },
      }),
    )
    const advisorText = await advisorRes.text()
    expect(advisorText).not.toContain('246810')
    expect(advisorText).not.toContain(advisorCookie)
    expect(advisorText).not.toContain(presenterCookie)
    expect(JSON.parse(advisorText)).toEqual({
      authenticated: true,
      role: 'advisor',
      clientId: null,
      canSwitchSurface: true,
      localBypass: false,
    })

    // Direct client login (no presenter cookie)
    const clientRes = await GET(
      makeJsonReq('GET', 'http://localhost:3000/api/auth', undefined, {
        cookies: { [DEMO_AUTH_COOKIE]: directClientCookie },
      }),
    )
    expect(await clientRes.json()).toEqual({
      authenticated: true,
      role: 'client',
      clientId: KELVIN_WONG_ID,
      canSwitchSurface: false,
      localBypass: false,
    })

    // Presenter switched to client view retains canSwitchSurface: true
    const switchedRes = await GET(
      makeJsonReq('GET', 'http://localhost:3000/api/auth', undefined, {
        cookies: {
          [DEMO_AUTH_COOKIE]: switchedClientCookie,
          [DEMO_PRESENTER_COOKIE]: presenterCookie,
        },
      }),
    )
    expect(await switchedRes.json()).toEqual({
      authenticated: true,
      role: 'client',
      clientId: 'patrick-cheung',
      canSwitchSurface: true,
      localBypass: false,
    })

    // Local bypass when DEMO_ACCESS_PIN is unset on localhost
    delete process.env.DEMO_ACCESS_PIN
    const localRes = await GET(
      makeJsonReq('GET', 'http://localhost:3000/api/auth', undefined, {
        headers: { host: 'localhost:3000' },
      }),
    )
    expect(await localRes.json()).toMatchObject({
      authenticated: true,
      canSwitchSurface: true,
      localBypass: true,
    })
  })

  it('PATCH allows local bypass switching when DEMO_ACCESS_PIN is unset on localhost and validates role/503 otherwise', async () => {
    delete process.env.DEMO_ACCESS_PIN
    const localSwitchRes = await PATCH(
      makeJsonReq(
        'PATCH',
        'http://localhost:3000/api/auth',
        { role: 'client', clientId: 'patrick-cheung' },
        { headers: { host: 'localhost:3000' } },
      ),
    )
    expect(localSwitchRes.status).toBe(200)
    expect(await localSwitchRes.json()).toEqual({
      ok: true,
      role: 'client',
      clientId: 'patrick-cheung',
      localBypass: true,
    })

    // Non-local host without DEMO_ACCESS_PIN returns 503
    const misconfiguredRes = await PATCH(
      makeJsonReq(
        'PATCH',
        'http://demo.example.com/api/auth',
        { role: 'advisor' },
        { headers: { host: 'demo.example.com' } },
      ),
    )
    expect(misconfiguredRes.status).toBe(503)

    // With presenter cookie, invalid role returns 400
    process.env.DEMO_ACCESS_PIN = '246810'
    const presenterCookie = await createPresenterCookieValue('246810')
    const invalidRoleRes = await PATCH(
      makeJsonReq(
        'PATCH',
        'http://localhost:3000/api/auth',
        { role: 'superadmin' },
        { cookies: { [DEMO_PRESENTER_COOKIE]: presenterCookie } },
      ),
    )
    expect(invalidRoleRes.status).toBe(400)
  })

  it('DELETE clears both manulife_demo_auth and manulife_demo_presenter cookies', async () => {
    const res = await DELETE()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    const authCleared = res.cookies.get(DEMO_AUTH_COOKIE)
    const presenterCleared = res.cookies.get(DEMO_PRESENTER_COOKIE)
    expect(authCleared?.value).toBe('')
    expect(presenterCleared?.value).toBe('')
  })

  it('POST and PATCH guard JSON null bodies without returning 500, and GET sends Cache-Control: no-store', async () => {
    process.env.DEMO_ACCESS_PIN = '246810'
    const presenterCookie = await createPresenterCookieValue('246810')

    const postNullRes = await POST(
      makeJsonReq('POST', 'http://localhost:3000/api/auth', null, {
        headers: { 'x-forwarded-for': '203.0.113.221' },
      }),
    )
    expect(postNullRes.status).toBe(401)

    const patchNullForbiddenRes = await PATCH(
      makeJsonReq('PATCH', 'http://localhost:3000/api/auth', null),
    )
    expect(patchNullForbiddenRes.status).toBe(403)

    const patchNullBadRoleRes = await PATCH(
      makeJsonReq('PATCH', 'http://localhost:3000/api/auth', null, {
        cookies: { [DEMO_PRESENTER_COOKIE]: presenterCookie },
      }),
    )
    expect(patchNullBadRoleRes.status).toBe(400)

    const getRes = await GET(makeJsonReq('GET', 'http://localhost:3000/api/auth'))
    expect(getRes.status).toBe(200)
    expect(getRes.headers.get('Cache-Control')).toBe('no-store')

    delete process.env.DEMO_ACCESS_PIN
    const getLocalBypassRes = await GET(
      makeJsonReq('GET', 'http://localhost:3000/api/auth', undefined, {
        headers: { host: 'localhost:3000' },
      }),
    )
    expect(getLocalBypassRes.status).toBe(200)
    expect(getLocalBypassRes.headers.get('Cache-Control')).toBe('no-store')
  })
})

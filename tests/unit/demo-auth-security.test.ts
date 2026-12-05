import { afterEach, describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import {
  DEMO_AUTH_COOKIE,
  allowRateLimitedRequest,
  createDemoAuthCookieValue,
  enforceAiRateLimit,
  localPinBypassEnabled,
  parseDemoAuthCookie,
  resolveDemoSurface,
} from '@/lib/demo-auth'
import { demoRoleFromNextPath, safeInternalNextPath } from '@/lib/demo-auth-shared'

function req(url: string, headers?: Record<string, string>, cookie?: string) {
  const init: { headers: Record<string, string> } = {
    headers: { ...(headers || {}) },
  }
  if (cookie) init.headers.cookie = cookie
  return new NextRequest(url, init)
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

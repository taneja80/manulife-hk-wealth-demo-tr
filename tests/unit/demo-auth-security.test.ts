import { describe, expect, it } from 'vitest'
import {
  allowRateLimitedRequest,
  createDemoAuthCookieValue,
  parseDemoAuthCookie,
} from '@/lib/demo-auth'
import { demoRoleFromNextPath, safeInternalNextPath } from '@/lib/demo-auth-shared'

describe('Demo auth hardening', () => {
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
})

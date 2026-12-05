export type DemoAuthRole = 'advisor' | 'client'

/** Prevent open redirects / javascript: URLs from login `next` query params. */
export function safeInternalNextPath(raw: string | null | undefined, fallback = '/advisor'): string {
  if (!raw) return fallback
  if (!raw.startsWith('/') || raw.startsWith('//')) return fallback
  if (raw.includes('://') || raw.includes('\\') || raw.includes('\0')) return fallback
  return raw
}

export function demoRoleFromNextPath(nextPath: string): DemoAuthRole {
  const safe = safeInternalNextPath(nextPath, '/advisor')
  return safe.startsWith('/client') ? 'client' : 'advisor'
}

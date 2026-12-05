import type { NextRequest } from 'next/server'

export type DemoSurface = 'client' | 'advisor' | 'co_browse'

/**
 * Sync surface parse for non-sensitive defaults only.
 * Prefer `resolveDemoSurface` from `@/lib/demo-auth` for privacy-sensitive routes.
 */
export function demoSurface(req: NextRequest): DemoSurface {
  const value = req.headers.get('x-demo-surface')
  if (value === 'client' || value === 'co_browse') return value
  if (value === 'advisor') return 'advisor'
  return 'client'
}

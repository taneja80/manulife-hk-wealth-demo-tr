import type { NextRequest } from 'next/server'

export type DemoSurface = 'client' | 'advisor' | 'co_browse'

export function demoSurface(req: NextRequest): DemoSurface {
  const value = req.headers.get('x-demo-surface')
  if (value === 'client' || value === 'advisor' || value === 'co_browse') return value
  return 'advisor'
}

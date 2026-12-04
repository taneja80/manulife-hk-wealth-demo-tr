'use client'

import { getFallbackMode } from '@/lib/demo-state'

export async function postAi<T>(action: string, body: Record<string, unknown>): Promise<{ mode: string; data: T }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (action === 'battlecard-coach') headers['x-demo-surface'] = 'advisor'
  const response = await fetch(`/api/ai/${action}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...body, fallbackMode: getFallbackMode() }),
  })
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error || 'Request failed')
  return payload as { mode: string; data: T }
}

export function modeLabel(mode?: string) {
  if (mode === 'live_vertex_ai') return 'LIVE VERTEX'
  if (mode === 'auto_recovered') return 'AUTO-RECOVERED'
  if (mode === 'fallback') return 'FAIL-SAFE'
  return 'DEMO'
}

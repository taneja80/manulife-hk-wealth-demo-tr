'use client'

import { getFallbackMode } from '@/lib/demo-state'

const ADVISOR_ONLY_AI_ACTIONS = new Set([
  'brief',
  'drawdown',
  'translate',
  'debrief',
  'battlecard-coach',
])

export async function postAi<T>(action: string, body: Record<string, unknown>): Promise<{ mode: string; data: T }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (ADVISOR_ONLY_AI_ACTIONS.has(action)) headers['x-demo-surface'] = 'advisor'
  const response = await fetch(`/api/ai/${action}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...body, fallbackMode: getFallbackMode() }),
  })
  const raw = await response.text()
  let payload: { mode?: string; data?: T; error?: string } | null = null
  if (raw) {
    try {
      payload = JSON.parse(raw) as { mode?: string; data?: T; error?: string }
    } catch {
      payload = null
    }
  }
  if (!response.ok) {
    throw new Error(payload?.error || `Request failed (HTTP ${response.status})`)
  }
  if (!payload || typeof payload !== 'object') {
    throw new Error('Unexpected non-JSON response from server')
  }
  return payload as { mode: string; data: T }
}

export function modeLabel(mode?: string): string {
  if (mode === 'live_vertex_ai') return 'Verified Records'
  if (mode === 'auto_recovered' || mode === 'fallback') return 'Reference Cache'
  return 'Advisory Reference'
}

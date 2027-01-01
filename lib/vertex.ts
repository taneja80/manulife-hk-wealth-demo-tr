import { GoogleGenAI, ThinkingLevel } from '@google/genai'

/** Canonical default model for every Vertex caller in this demo. */
export const DEFAULT_VERTEX_MODEL = 'gemini-3.8-flash' as const
export const VERTEX_TIMEOUT_MS = 12_000

/** Resolve the active Vertex model (env override, else gemini-3.8-flash). */
export function resolveVertexModel(): string {
  return (process.env.VERTEX_AI_MODEL || DEFAULT_VERTEX_MODEL).trim()
}

type VertexPart = { text?: string; thought?: boolean }
type VertexResponseLike = {
  text?: string
  candidates?: Array<{ content?: { parts?: VertexPart[] } }>
}

/**
 * Prefer non-thought text parts so structured JSON parsers are never polluted
 * by Gemini 3.8 reasoning tokens. Falls back to SDK `.text` (already excludes thoughts).
 */
export function extractVertexResponseText(response: VertexResponseLike): string {
  const parts = response.candidates?.[0]?.content?.parts
  if (Array.isArray(parts) && parts.length > 0) {
    return parts
      .filter((p) => !p.thought && typeof p.text === 'string' && p.text.length > 0)
      .map((p) => p.text as string)
      .join('')
      .trim()
  }
  return (response.text || '').trim()
}

/** Shared Gemini 3.8 Flash generation knobs (thinkingLevel LOW; no thinkingBudget). */
export const VERTEX_FLASH_GENERATION = {
  maxOutputTokens: 4096,
  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
}

export function getVertexClient() {
  const encoded = process.env['GCP_SERVICE_ACCOUNT_B64']
  const credentials = encoded ? JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')) : undefined
  const location = (process.env['GCP_LOCATION'] || 'global').trim()

  return new GoogleGenAI({
    vertexai: true,
    project: process.env['GCP_PROJECT_ID'] || '',
    location,
    // Global endpoint for Gemini 3.x on Vertex when location === 'global'.
    ...(location === 'global'
      ? { httpOptions: { baseUrl: 'https://aiplatform.googleapis.com' } }
      : {}),
    googleAuthOptions: credentials ? { credentials } : undefined,
  })
}

export async function generateStructuredJson<T>({
  model = resolveVertexModel(),
  systemInstruction,
  userPrompt,
  fallbackData,
  fallbackMode = false,
  timeoutMs = VERTEX_TIMEOUT_MS,
}: {
  model?: string
  systemInstruction: string
  userPrompt: string
  fallbackData: T
  fallbackMode?: boolean
  timeoutMs?: number
}): Promise<{ mode: 'live_vertex_ai' | 'fallback' | 'auto_recovered'; data: T; modelUsed: string }> {
  const resolvedModel = (model || resolveVertexModel()).trim()
  if (fallbackMode) return { mode: 'fallback', data: fallbackData, modelUsed: 'deterministic_cache' }
  if (!process.env.GCP_PROJECT_ID || !process.env.GCP_SERVICE_ACCOUNT_B64) {
    return { mode: 'auto_recovered', data: fallbackData, modelUsed: resolvedModel }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const ai = getVertexClient()
    const responsePromise = ai.models.generateContent({
      model: resolvedModel,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.2,
        ...VERTEX_FLASH_GENERATION,
      },
    })
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Vertex AI timeout')), timeoutMs)
    })
    const response = await Promise.race([responsePromise, timeoutPromise])
    const rawText = extractVertexResponseText(response)
    if (!rawText) {
      return { mode: 'auto_recovered', data: fallbackData, modelUsed: resolvedModel }
    }
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()
    const parsed = JSON.parse(cleaned) as unknown
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) !== Array.isArray(fallbackData)
    ) {
      return { mode: 'auto_recovered', data: fallbackData, modelUsed: resolvedModel }
    }
    return { mode: 'live_vertex_ai', data: parsed as T, modelUsed: resolvedModel }
  } catch (error) {
    console.error('[Vertex AI Fallback Triggered]:', error instanceof Error ? error.message : 'unknown')
    return { mode: 'auto_recovered', data: fallbackData, modelUsed: resolvedModel }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

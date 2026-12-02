import { GoogleGenAI } from '@google/genai'

export const PRIMARY_MODEL = 'gemini-3.8-flash' as const
export const LITE_MODEL = 'gemini-3.5-flash-lite' as const
export const VERTEX_TIMEOUT_MS = 12_000

export function getVertexClient() {
  const encoded = process.env['GCP_SERVICE_ACCOUNT_B64']
  const credentials = encoded ? JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')) : undefined

  return new GoogleGenAI({
    vertexai: true,
    project: process.env['GCP_PROJECT_ID'] || '',
    location: process.env['GCP_LOCATION'] || 'global',
    googleAuthOptions: credentials ? { credentials } : undefined,
  })
}

export async function generateStructuredJson<T>({
  model = PRIMARY_MODEL,
  systemInstruction,
  userPrompt,
  fallbackData,
  fallbackMode = false,
  timeoutMs = VERTEX_TIMEOUT_MS,
}: {
  model?: typeof PRIMARY_MODEL | typeof LITE_MODEL
  systemInstruction: string
  userPrompt: string
  fallbackData: T
  fallbackMode?: boolean
  timeoutMs?: number
}): Promise<{ mode: 'live_vertex_ai' | 'fallback' | 'auto_recovered'; data: T }> {
  if (fallbackMode) return { mode: 'fallback', data: fallbackData }

  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const ai = getVertexClient()
    const responsePromise = ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    })
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Vertex AI timeout')), timeoutMs)
    })
    const response = await Promise.race([responsePromise, timeoutPromise])
    const parsed = JSON.parse(response.text || '{}') as T
    return { mode: 'live_vertex_ai', data: parsed }
  } catch (error) {
    console.error('[Vertex AI Fallback Triggered]:', error instanceof Error ? error.message : 'unknown')
    return { mode: 'auto_recovered', data: fallbackData }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

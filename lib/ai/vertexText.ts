import {
  extractVertexResponseText,
  getVertexClient,
  resolveVertexModel,
  VERTEX_FLASH_GENERATION,
  VERTEX_TIMEOUT_MS,
} from '@/lib/vertex'

export interface VertexCallResult {
  text: string
  mode: 'live_vertex_ai' | 'fail_safe_fallback' | 'auto_recovered_fallback'
  modelUsed: string
  errorDetail?: string
}

/**
 * Grounded free-text Vertex caller for Advisor Copilot / Ask Manulife / talking points.
 * Always resolves model via resolveVertexModel() (VERTEX_AI_MODEL || gemini-3.8-flash).
 */
export async function generateGroundedVertexText(params: {
  systemInstruction: string
  userPrompt: string
  fallbackText: string
  failSafeMode?: boolean
  temperature?: number
}): Promise<VertexCallResult> {
  const model = resolveVertexModel()

  if (params.failSafeMode) {
    return { text: params.fallbackText, mode: 'fail_safe_fallback', modelUsed: 'deterministic_cache' }
  }

  const projectId = process.env.GCP_PROJECT_ID
  const encoded = process.env.GCP_SERVICE_ACCOUNT_B64
  if (!projectId || !encoded) {
    return {
      text: params.fallbackText,
      mode: 'auto_recovered_fallback',
      modelUsed: 'deterministic_cache',
      errorDetail: 'Vertex AI credentials not configured',
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const ai = getVertexClient()
    const responsePromise = ai.models.generateContent({
      model,
      contents: params.userPrompt,
      config: {
        systemInstruction: params.systemInstruction,
        temperature: params.temperature ?? 0.2,
        ...VERTEX_FLASH_GENERATION,
      },
    })
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Vertex AI timeout')), VERTEX_TIMEOUT_MS)
    })
    const response = await Promise.race([responsePromise, timeoutPromise])
    const text = extractVertexResponseText(response)
    if (!text) throw new Error('Empty Vertex AI response')
    return { text, mode: 'live_vertex_ai', modelUsed: model }
  } catch (err) {
    return {
      text: params.fallbackText,
      mode: 'auto_recovered_fallback',
      modelUsed: model,
      errorDetail: err instanceof Error ? err.message : 'Vertex call failed',
    }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

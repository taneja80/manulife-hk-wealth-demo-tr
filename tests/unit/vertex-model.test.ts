import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_VERTEX_MODEL,
  extractVertexResponseText,
  resolveVertexModel,
} from '@/lib/vertex'

describe('Vertex model resolution', () => {
  const prev = process.env.VERTEX_AI_MODEL

  afterEach(() => {
    if (prev === undefined) delete process.env.VERTEX_AI_MODEL
    else process.env.VERTEX_AI_MODEL = prev
  })

  it('defaults to gemini-3.8-flash when VERTEX_AI_MODEL is unset', () => {
    delete process.env.VERTEX_AI_MODEL
    expect(resolveVertexModel()).toBe('gemini-3.8-flash')
    expect(DEFAULT_VERTEX_MODEL).toBe('gemini-3.8-flash')
  })

  it('respects process.env.VERTEX_AI_MODEL when set (trimmed)', () => {
    process.env.VERTEX_AI_MODEL = '  gemini-3.8-flash  '
    expect(resolveVertexModel()).toBe('gemini-3.8-flash')
  })

  it('filters thought parts before joining candidate text', () => {
    const text = extractVertexResponseText({
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: '{"scratch":true}' },
              { text: '{"cleanedSummary":"ok"}' },
            ],
          },
        },
      ],
    })
    expect(text).toBe('{"cleanedSummary":"ok"}')
    expect(text).not.toContain('scratch')
  })
})

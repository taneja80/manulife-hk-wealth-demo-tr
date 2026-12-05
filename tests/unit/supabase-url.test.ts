import { afterEach, describe, expect, it } from 'vitest'
import { resolveSupabaseUrl } from '@/lib/supabase'

describe('resolveSupabaseUrl', () => {
  const prevUrl = process.env.SUPABASE_URL
  const prevPublic = process.env.NEXT_PUBLIC_SUPABASE_URL

  afterEach(() => {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL
    else process.env.SUPABASE_URL = prevUrl
    if (prevPublic === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevPublic
  })

  it('prefers SUPABASE_URL over NEXT_PUBLIC_SUPABASE_URL', () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://public-only.supabase.co'
    expect(resolveSupabaseUrl()).toBe('https://example.supabase.co')
  })

  it('falls back to NEXT_PUBLIC_SUPABASE_URL when SUPABASE_URL is unset', () => {
    delete process.env.SUPABASE_URL
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://fallback.supabase.co'
    expect(resolveSupabaseUrl()).toBe('https://fallback.supabase.co')
  })

  it('throws a clear error when neither URL is set', () => {
    delete process.env.SUPABASE_URL
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    expect(() => resolveSupabaseUrl()).toThrow(/Missing runtime secret: SUPABASE_URL/)
  })
})

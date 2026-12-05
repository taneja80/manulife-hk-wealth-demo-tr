import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Server-only Supabase project URL.
 * Prefer SUPABASE_URL (bindable on Grok Build) over NEXT_PUBLIC_SUPABASE_URL
 * (reserved / not injectable as an app secret on that host; still used locally & on Vercel).
 */
export function resolveSupabaseUrl(): string {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    ''
  if (!url) {
    throw new Error('Missing runtime secret: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)')
  }
  return url
}

function runtimeServiceRoleKey(): string {
  const value = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!value) throw new Error('Missing runtime secret: SUPABASE_SERVICE_ROLE_KEY')
  return value
}

let cached: SupabaseClient | null = null

/** Server-only Supabase client. Call from /app/api route handlers, never from client components. */
export function getSupabaseAdmin(): SupabaseClient {
  if (cached) return cached
  cached = createClient(resolveSupabaseUrl(), runtimeServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return cached
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

function runtimeEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing runtime secret: ${name}`)
  return value
}

const SUPABASE_URL = ['NEXT_PUBLIC', 'SUPABASE_URL'].join('_')
const SUPABASE_SERVICE_KEY = ['SUPABASE', 'SERVICE_ROLE_KEY'].join('_')

let cached: SupabaseClient | null = null

/** Server-only Supabase client. Call from /app/api route handlers, never from client components. */
export function getSupabaseAdmin(): SupabaseClient {
  if (cached) return cached
  cached = createClient(runtimeEnv(SUPABASE_URL), runtimeEnv(SUPABASE_SERVICE_KEY), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return cached
}

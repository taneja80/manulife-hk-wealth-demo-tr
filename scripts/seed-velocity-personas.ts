import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { config as loadEnv } from 'dotenv'
import { createClient } from '@supabase/supabase-js'
import { VELOCITY_PERSONA_BUNDLES } from '../data/seed-velocity-personas'
import { ensureVelocityPersonas } from '../lib/seed/ensure-velocity-personas'

const envLocal = resolve(process.cwd(), '.env.local')
if (existsSync(envLocal)) {
  loadEnv({ path: envLocal })
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error('Missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) or SUPABASE_SERVICE_ROLE_KEY.')
}

const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function seedVelocityPersonas() {
  console.log(
    `Seeding ${VELOCITY_PERSONA_BUNDLES.length} high-velocity Hong Kong personas via ensureVelocityPersonas (zero banking data)...`,
  )
  await ensureVelocityPersonas(supabase)

  const { count } = await supabase.from('clients').select('*', { count: 'exact', head: true })
  console.log(`Done! Total clients in Supabase: ${count}`)
}

seedVelocityPersonas().catch((err) => {
  console.error('Velocity persona seed failed:', err)
  process.exit(1)
})

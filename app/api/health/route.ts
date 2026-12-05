import { NextRequest, NextResponse } from 'next/server'
import { hasValidDemoSession, localPinBypassEnabled } from '@/lib/demo-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import { resolveVertexModel } from '@/lib/vertex'

export const dynamic = 'force-dynamic'

/**
 * Public liveness: config flags only — never opens a service-role DB session.
 * Authenticated callers may pass ?diagnostics=1 for internal counts used by the advisor settings panel.
 */
export async function GET(req: NextRequest) {
  const shallow = {
    supabaseConfigured: Boolean(
      (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) &&
        process.env.SUPABASE_SERVICE_ROLE_KEY
    ),
    vertexConfigured: Boolean(
      process.env.GCP_PROJECT_ID && process.env.GCP_SERVICE_ACCOUNT_B64
    ),
    vertexLocation: process.env.GCP_LOCATION || 'global',
    vertexModel: resolveVertexModel(),
    pinGateConfigured: Boolean(process.env.DEMO_ACCESS_PIN),
  }

  const wantDiagnostics = req.nextUrl.searchParams.get('diagnostics') === '1'
  const canDiagnose = wantDiagnostics && (localPinBypassEnabled(req) || (await hasValidDemoSession(req)))

  if (!canDiagnose) {
    return NextResponse.json({
      ok: shallow.supabaseConfigured && shallow.pinGateConfigured,
      timestamp: new Date().toISOString(),
      checks: {
        ...shallow,
        dbConnected: null,
        dbError: null,
        clientCount: null,
        battlecardCount: null,
        caseCount: null,
        consentCount: null,
        diagnostics: 'auth_required',
      },
    })
  }

  const checks = {
    ...shallow,
    dbConnected: false,
    dbError: null as string | null,
    clientCount: 0,
    battlecardCount: 0,
    caseCount: 0,
    consentCount: 0,
    diagnostics: 'full' as const,
  }

  try {
    const supabase = getSupabaseAdmin()
    const [clientsRes, battlecardsRes, casesRes, consentsRes] = await Promise.all([
      supabase.from('clients').select('*', { count: 'exact', head: true }),
      supabase.from('competitor_battlecards').select('*', { count: 'exact', head: true }),
      supabase.from('cases').select('*', { count: 'exact', head: true }),
      supabase.from('consents').select('*', { count: 'exact', head: true }),
    ])

    const firstErr =
      clientsRes.error || battlecardsRes.error || casesRes.error || consentsRes.error
    if (firstErr) {
      checks.dbConnected = false
      checks.dbError = `${(firstErr as { code?: string }).code || 'DB_ERROR'}: ${firstErr.message}`
      checks.clientCount = clientsRes.error ? 0 : clientsRes.count ?? 0
      checks.battlecardCount = battlecardsRes.error ? 0 : battlecardsRes.count ?? 0
      checks.caseCount = casesRes.error ? 0 : casesRes.count ?? 0
      checks.consentCount = consentsRes.error ? 0 : consentsRes.count ?? 0
    } else {
      checks.dbConnected = true
      checks.clientCount = clientsRes.count ?? 0
      checks.battlecardCount = battlecardsRes.count ?? 0
      checks.caseCount = casesRes.count ?? 0
      checks.consentCount = consentsRes.count ?? 0
    }
  } catch (err) {
    checks.dbConnected = false
    checks.dbError = err instanceof Error ? err.message : 'Unknown database error'
  }

  return NextResponse.json({
    ok: checks.dbConnected && checks.vertexConfigured && checks.clientCount > 0,
    timestamp: new Date().toISOString(),
    checks,
  })
}

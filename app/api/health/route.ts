import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function runtimeEnv(name: string) {
  return process.env[name];
}

const SUPABASE_URL = ['NEXT_PUBLIC', 'SUPABASE_URL'].join('_');
const SUPABASE_SERVICE_KEY = ['SUPABASE', 'SERVICE_ROLE_KEY'].join('_');

export async function GET() {
  const checks = {
    supabaseConfigured: Boolean(runtimeEnv(SUPABASE_URL) && runtimeEnv(SUPABASE_SERVICE_KEY)),
    vertexConfigured: Boolean(runtimeEnv('GCP_PROJECT_ID') && runtimeEnv('GCP_SERVICE_ACCOUNT_B64')),
    vertexLocation: runtimeEnv('GCP_LOCATION') || 'global',
    pinGateConfigured: Boolean(runtimeEnv('DEMO_ACCESS_PIN')),
    dbConnected: false,
    clientCount: 0,
    battlecardCount: 0,
  };

  try {
    const supabase = getSupabaseAdmin();
    const [{ count: clientCount }, { count: battlecardCount }] = await Promise.all([
      supabase.from('clients').select('*', { count: 'exact', head: true }),
      supabase.from('competitor_battlecards').select('*', { count: 'exact', head: true }),
    ]);
    checks.dbConnected = true;
    checks.clientCount = clientCount ?? 0;
    checks.battlecardCount = battlecardCount ?? 0;
  } catch (err) {
    console.error('Health check DB error:', err);
  }

  return NextResponse.json({
    ok: checks.dbConnected && checks.vertexConfigured,
    timestamp: new Date().toISOString(),
    checks,
  });
}

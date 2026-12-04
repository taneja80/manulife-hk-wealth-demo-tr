import { NextRequest, NextResponse } from 'next/server'
import { getEligibleModelsForClient, mapClientRiskToModelTier } from '@/data/model-portfolios'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const riskProfile = req.nextUrl.searchParams.get('riskProfile') || ''
  const rail = req.nextUrl.searchParams.get('rail')
  if (!riskProfile) return NextResponse.json({ error: 'riskProfile is required' }, { status: 400 })
  if (rail !== 'ilp' && rail !== 'ifunds') return NextResponse.json({ error: 'rail must be ilp or ifunds' }, { status: 400 })
  return NextResponse.json({
    riskProfile,
    riskTier: mapClientRiskToModelTier(riskProfile),
    rail,
    models: getEligibleModelsForClient(riskProfile, rail),
  })
}

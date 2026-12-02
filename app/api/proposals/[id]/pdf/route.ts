import { NextRequest, NextResponse } from 'next/server'
import React from 'react'
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { getSupabaseAdmin } from '@/lib/supabase'
import type { ProjectedImpact, RecommendedAction } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const styles = StyleSheet.create({
  page: { padding: 36, fontFamily: 'Helvetica', backgroundColor: '#FFFFFF', color: '#1E202B' },
  headerBand: { backgroundColor: '#282B3E', padding: 20, marginBottom: 20, borderLeft: '6pt solid #00A758' },
  brandTitle: { color: '#00A758', fontSize: 10, fontWeight: 'bold', letterSpacing: 1.5, marginBottom: 4 },
  docTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
  subMeta: { color: '#E2E6EA', fontSize: 9, marginTop: 6 },
  sectionTitle: { fontSize: 12, fontWeight: 'bold', color: '#282B3E', borderBottom: '1pt solid #E2E6EA', paddingBottom: 4, marginTop: 16, marginBottom: 8 },
  card: { border: '1pt solid #E2E6EA', borderLeft: '3pt solid #00A758', padding: 10, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  label: { fontSize: 9, color: '#5A6072' },
  value: { fontSize: 10, fontWeight: 'bold', color: '#1E202B' },
  body: { fontSize: 10, lineHeight: 1.5 },
  disclaimer: { marginTop: 24, padding: 10, backgroundColor: '#F5F7F8', fontSize: 8, color: '#5A6072', lineHeight: 1.4 },
})

const money = (value: number) => `HK$${Number(value || 0).toLocaleString('en-HK')}`

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const supabase = getSupabaseAdmin()
    const { data: proposal } = await supabase.from('proposals').select('*, clients(*)').eq('id', id).single()
    if (!proposal) return NextResponse.json({ error: 'Proposal not found' }, { status: 404 })
    const client = proposal.clients as { full_name?: string; risk_profile?: string } | null
    const actions = (proposal.recommended_actions || []) as RecommendedAction[]
    const impact = (proposal.projected_impact || {}) as ProjectedImpact
    const pdfBuffer = await renderToBuffer(
      React.createElement(
        Document,
        null,
        React.createElement(
          Page,
          { size: 'A4', style: styles.page },
          React.createElement(
            View,
            { style: styles.headerBand },
            React.createElement(Text, { style: styles.brandTitle }, 'MANULIFE HONG KONG | WEALTH & PROTECTION ADVISORY'),
            React.createElement(Text, { style: styles.docTitle }, proposal.title),
            React.createElement(
              Text,
              { style: styles.subMeta },
              `Prepared for: ${client?.full_name || 'Client'} | Risk Profile: ${client?.risk_profile || '—'} | Status: ${proposal.status}`,
            ),
          ),
          React.createElement(Text, { style: styles.sectionTitle }, '1. Recommended Actions'),
          ...actions.map((action, index) =>
            React.createElement(
              View,
              { key: index, style: styles.card },
              React.createElement(
                View,
                { style: styles.row },
                React.createElement(Text, { style: styles.value }, `${action.actionType}: ${action.description}`),
                React.createElement(Text, { style: styles.value }, money(action.amountHkd)),
              ),
            ),
          ),
          React.createElement(Text, { style: styles.sectionTitle }, '2. Projected Deterministic Impact'),
          React.createElement(
            View,
            { style: styles.card },
            React.createElement(View, { style: styles.row }, React.createElement(Text, { style: styles.label }, 'Estimated Annual Fee Change'), React.createElement(Text, { style: styles.value }, `${impact.annualFeeDeltaPct ?? 0}% p.a.`)),
            React.createElement(View, { style: styles.row }, React.createElement(Text, { style: styles.label }, 'Estimated HK Salaries Tax Savings'), React.createElement(Text, { style: styles.value }, money(impact.estimatedTaxSavingHkd || 0))),
            React.createElement(View, { style: styles.row }, React.createElement(Text, { style: styles.label }, 'Projected Monthly Income Boost'), React.createElement(Text, { style: styles.value }, `${money(impact.monthlyIncomeBoostHkd || 0)} / mo`)),
          ),
          React.createElement(Text, { style: styles.sectionTitle }, '3. Advisor Suitability Rationale'),
          React.createElement(Text, { style: styles.body }, proposal.advisor_suitability_rationale || 'Suitability sign-off is outstanding.'),
          React.createElement(
            View,
            { style: styles.disclaimer },
            React.createElement(
              Text,
              null,
              'IMPORTANT DISCLOSURE (HONG KONG): This document is an advisory proposal prepared for discussion only and does not constitute an automated transaction order. Investment involves risk; past performance is not indicative of future results. Non-guaranteed dividends or bonuses are not guaranteed and may be paid out of capital. No subscription, switch, or policy application will be executed without your explicit authorization and completion of formal regulatory suitability documentation.',
            ),
          ),
        ),
      ),
    )
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="Manulife_HK_Proposal_${id.slice(0, 8)}.pdf"`,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to render PDF'
    return NextResponse.json({ error: message }, { status: message.startsWith('Missing runtime secret') ? 503 : 500 })
  }
}

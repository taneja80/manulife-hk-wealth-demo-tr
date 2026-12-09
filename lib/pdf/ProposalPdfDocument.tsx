import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

export interface ProposalPdfAction {
  actionType: string;
  description: string;
  amountHkd: number;
}

export interface ProposalPdfPayload {
  proposalId: string;
  title: string;
  status: string;
  initiatedBy: 'Advisor' | 'Client';
  generatedDate: string;
  advisorName?: string;
  client: {
    fullName: string;
    age: number;
    occupation?: string;
    householdSummary?: string;
    riskProfile: string;
    preferredCurrency: string;
    totalInvestedHkd: number;
    unrealizedPnlPct: number;
    healthScore: number;
  };
  actions: ProposalPdfAction[];
  projectedImpact: {
    annualFeeDeltaPct?: number;
    estimatedTaxSavingHkd?: number;
    monthlyIncomeBoostHkd?: number;
    protectionGapClosedHkd?: number;
  };
  suitabilityRationale: string;
  keyRisks?: string[];
}

// Manulife Global Visual System Tokens: Contrast, Verticality, No Decorations
const COLORS = {
  green: '#00A758',
  navy: '#282B3E',
  white: '#FFFFFF',
  canvas: '#F5F7F8',
  coral: '#EC6453',
  teal: '#06C7BA',
  text: '#1E202B',
  muted: '#5B6172',
  border: '#E2E6EA',
};

const styles = StyleSheet.create({
  page: {
    backgroundColor: COLORS.white,
    paddingTop: 32,
    paddingBottom: 44,
    paddingHorizontal: 36,
    fontFamily: 'Helvetica',
    color: COLORS.text,
    fontSize: 9.5,
    lineHeight: 1.45,
  },
  headerBand: {
    backgroundColor: COLORS.navy,
    paddingVertical: 18,
    paddingHorizontal: 20,
    marginBottom: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderLeftWidth: 5,
    borderLeftColor: COLORS.green,
  },
  brandTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontFamily: 'Helvetica-Bold',
    letterSpacing: 0.4,
  },
  brandSubtitle: {
    color: '#C5CAD6',
    fontSize: 8.5,
    marginTop: 3,
  },
  headerMeta: {
    alignItems: 'flex-end',
  },
  headerMetaText: {
    color: '#D7DCE6',
    fontSize: 8,
    marginBottom: 2,
  },
  statusBadge: {
    marginTop: 4,
    backgroundColor: COLORS.green,
    color: COLORS.white,
    fontSize: 7.5,
    fontFamily: 'Helvetica-Bold',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 4,
  },
  sectionAccent: {
    width: 3,
    height: 12,
    backgroundColor: COLORS.green,
    marginRight: 7,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.navy,
  },
  proposalHeadline: {
    fontSize: 13.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.navy,
    marginBottom: 6,
  },
  clientGrid: {
    flexDirection: 'row',
    backgroundColor: COLORS.canvas,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    marginBottom: 12,
    justifyContent: 'space-between',
  },
  clientCol: {
    width: '32%',
  },
  label: {
    fontSize: 7.5,
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  valueBold: {
    fontSize: 9.5,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.navy,
  },
  valueSub: {
    fontSize: 8,
    color: COLORS.muted,
    marginTop: 1,
  },
  kpiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  kpiCard: {
    width: '23.5%',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderTopWidth: 3,
    borderTopColor: COLORS.green,
    padding: 8,
    backgroundColor: COLORS.white,
  },
  kpiCardAlert: {
    borderTopColor: COLORS.coral,
  },
  kpiNumber: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    color: COLORS.navy,
    marginTop: 3,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: COLORS.navy,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableHeaderCell: {
    color: COLORS.white,
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 7,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  tableRowAlt: {
    backgroundColor: COLORS.canvas,
  },
  colType: { width: '18%' },
  colDesc: { width: '62%', paddingRight: 8 },
  colAmt: { width: '20%', textAlign: 'right' },
  rationaleBox: {
    backgroundColor: COLORS.canvas,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.green,
    padding: 10,
    marginTop: 4,
    marginBottom: 10,
  },
  riskBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.coral,
    padding: 9,
    marginTop: 4,
    backgroundColor: '#FFFDFC',
  },
  bulletLine: {
    fontSize: 8.5,
    color: COLORS.text,
    marginBottom: 3,
  },
  signoffRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  signoffBox: {
    width: '48%',
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 9,
  },
  footer: {
    position: 'absolute',
    bottom: 18,
    left: 36,
    right: 36,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7,
    color: COLORS.muted,
  },
});

function formatHkd(value: number | undefined): string {
  const n = Number(value || 0);
  return `HK$${Math.round(n).toLocaleString('en-US')}`;
}

export const ProposalPdfDocument: React.FC<{ data: ProposalPdfPayload }> = ({ data }) => {
  const { client, actions, projectedImpact } = data;
  const risks =
    data.keyRisks && data.keyRisks.length > 0
      ? data.keyRisks
      : [
          'Investment involves risk. Fund prices and unit values may go down as well as up, and past performance is not indicative of future performance.',
          'For dividend-distributing share classes, monthly or periodic payouts are not guaranteed and may be paid out of capital, reducing Net Asset Value (NAV).',
          'Hong Kong Salaries Tax deductions (combined HK$60,000/yr QDAP/TVC cap; HK$8,000/yr per insured person VHIS cap) are subject to individual assessment by the Inland Revenue Department.',
          'Advisory-Only Governance Notice: This document is a personalised advisory proposal prepared for review. No switches, top-ups, or policy applications will be executed without explicit client authorization.',
        ];

  return (
    <Document title={`Manulife HK Advisory Proposal - ${client.fullName}`}>
      <Page size="A4" style={styles.page}>
        {/* Header Band */}
        <View style={styles.headerBand}>
          <View>
            <Text style={styles.brandTitle}>MANULIFE WEALTH &amp; PROTECTION ADVISORY</Text>
            <Text style={styles.brandSubtitle}>
              Personalised Hong Kong Advisory Proposal (Holistic 360° Review)
            </Text>
          </View>
          <View style={styles.headerMeta}>
            <Text style={styles.headerMetaText}>Date: {data.generatedDate}</Text>
            <Text style={styles.headerMetaText}>Ref: {data.proposalId.slice(0, 8).toUpperCase()}</Text>
            <Text style={styles.statusBadge}>{data.status.toUpperCase()}</Text>
          </View>
        </View>

        {/* Proposal Title */}
        <Text style={styles.proposalHeadline}>{data.title}</Text>

        {/* 1. Client Profile Summary */}
        <View style={styles.clientGrid}>
          <View style={styles.clientCol}>
            <Text style={styles.label}>Prepared For</Text>
            <Text style={styles.valueBold}>
              {client.fullName} (Age {client.age})
            </Text>
            <Text style={styles.valueSub}>{client.occupation || 'Hong Kong Client'}</Text>
            {client.householdSummary ? (
              <Text style={styles.valueSub}>{client.householdSummary}</Text>
            ) : null}
          </View>
          <View style={styles.clientCol}>
            <Text style={styles.label}>Risk Profile &amp; Currency</Text>
            <Text style={styles.valueBold}>{client.riskProfile}</Text>
            <Text style={styles.valueSub}>Reporting Currency: {client.preferredCurrency}</Text>
            <Text style={styles.valueSub}>Initiated By: {data.initiatedBy}</Text>
          </View>
          <View style={styles.clientCol}>
            <Text style={styles.label}>Current 360° Baseline</Text>
            <Text style={styles.valueBold}>{formatHkd(client.totalInvestedHkd)}</Text>
            <Text style={styles.valueSub}>
              Unrealized P&amp;L: {client.unrealizedPnlPct >= 0 ? '+' : ''}
              {client.unrealizedPnlPct}%
            </Text>
            <Text style={styles.valueSub}>Portfolio Health Score: {client.healthScore} / 100</Text>
          </View>
        </View>

        {/* 2. Projected Deterministic Impact KPIs */}
        <View style={styles.sectionTitleRow}>
          <View style={styles.sectionAccent} />
          <Text style={styles.sectionTitle}>1. Projected Deterministic Impact</Text>
        </View>
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.label}>Est. Monthly Income Boost</Text>
            <Text style={styles.kpiNumber}>
              +{formatHkd(projectedImpact.monthlyIncomeBoostHkd)}/mo
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.label}>Est. HK Tax Saving</Text>
            <Text style={styles.kpiNumber}>
              {formatHkd(projectedImpact.estimatedTaxSavingHkd)}/yr
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.label}>Annual Fee Impact</Text>
            <Text style={styles.kpiNumber}>
              {(projectedImpact.annualFeeDeltaPct ?? 0) > 0 ? '+' : ''}
              {(projectedImpact.annualFeeDeltaPct ?? 0).toFixed(2)}% p.a.
            </Text>
          </View>
          <View
            style={
              (projectedImpact.protectionGapClosedHkd ?? 0) > 0
                ? styles.kpiCard
                : [styles.kpiCard, styles.kpiCardAlert]
            }
          >
            <Text style={styles.label}>Protection Gap Closed</Text>
            <Text style={styles.kpiNumber}>
              {formatHkd(projectedImpact.protectionGapClosedHkd)}
            </Text>
          </View>
        </View>

        {/* 3. Recommended Actions Table */}
        <View style={styles.sectionTitleRow}>
          <View style={styles.sectionAccent} />
          <Text style={styles.sectionTitle}>2. Recommended Advisory Actions</Text>
        </View>
        <View style={styles.tableHeader}>
          <Text style={[styles.tableHeaderCell, styles.colType]}>ACTION TYPE</Text>
          <Text style={[styles.tableHeaderCell, styles.colDesc]}>DESCRIPTION</Text>
          <Text style={[styles.tableHeaderCell, styles.colAmt]}>AMOUNT (HKD)</Text>
        </View>
        {actions.length > 0 ? (
          actions.map((act, idx) => (
            <View
              key={`${act.actionType}-${idx}`}
              style={idx % 2 === 1 ? [styles.tableRow, styles.tableRowAlt] : styles.tableRow}
            >
              <Text style={[styles.colType, { fontFamily: 'Helvetica-Bold', color: COLORS.navy }]}>
                {act.actionType}
              </Text>
              <Text style={styles.colDesc}>{act.description}</Text>
              <Text style={[styles.colAmt, { fontFamily: 'Helvetica-Bold' }]}>
                {formatHkd(act.amountHkd)}
              </Text>
            </View>
          ))
        ) : (
          <View style={styles.tableRow}>
            <Text style={styles.colDesc}>No itemized actions attached to this proposal draft.</Text>
          </View>
        )}

        {/* 4. Advisor Suitability & Rationale */}
        <View style={styles.sectionTitleRow}>
          <View style={styles.sectionAccent} />
          <Text style={styles.sectionTitle}>3. Advisor Suitability &amp; Plain-English Rationale</Text>
        </View>
        <View style={styles.rationaleBox}>
          <Text>
            {data.suitabilityRationale ||
              'Prepared following a holistic review of consented Manulife wealth, MPF, and protection coverage. Pending formal advisor suitability sign-off.'}
          </Text>
        </View>

        {/* 5. Mandatory HK Risk Disclosures & Client-Triggered Execution Boundary */}
        <View style={styles.sectionTitleRow}>
          <View style={[styles.sectionAccent, { backgroundColor: COLORS.coral }]} />
          <Text style={styles.sectionTitle}>
            4. Key Risks &amp; Hong Kong Advisory Governance Disclosures
          </Text>
        </View>
        <View style={styles.riskBox}>
          {risks.map((line, i) => (
            <Text key={i} style={styles.bulletLine}>
              • {line}
            </Text>
          ))}
        </View>

        {/* Sign-Off & Client-Triggered Handoff Block */}
        <View style={styles.signoffRow}>
          <View style={styles.signoffBox}>
            <Text style={styles.label}>Advisor-in-the-Loop Review</Text>
            <Text style={styles.valueBold}>{data.advisorName || 'Alex Cheung, Licensed Wealth Advisor'}</Text>
            <Text style={styles.valueSub}>Manulife Hong Kong (Illustrative Demo)</Text>
          </View>
          <View style={styles.signoffBox}>
            <Text style={styles.label}>Client-Triggered Fulfillment</Text>
            <Text style={styles.valueBold}>Explicit Client Approval Required</Text>
            <Text style={styles.valueSub}>
              Review online and click &ldquo;Approve &amp; Proceed to Execution&rdquo; to initiate e-App / order handoff.
            </Text>
          </View>
        </View>

        {/* Fixed Footer */}
        <View style={styles.footer} fixed>
          <Text>Manulife Hong Kong Unified Wealth &amp; Protection Advisory (Executive Demo Prototype)</Text>
          <Text>Synthetic Demo Data — Not a Formal Offer or Solicitation</Text>
        </View>
      </Page>
    </Document>
  );
};

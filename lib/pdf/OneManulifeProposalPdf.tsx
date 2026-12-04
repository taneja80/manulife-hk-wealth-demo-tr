import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 9.5, fontFamily: 'Helvetica', color: '#1E202B', backgroundColor: '#FFFFFF' },
  headerBand: { backgroundColor: '#282B3E', padding: 16, borderLeftWidth: 5, borderLeftColor: '#00A758', marginBottom: 14 },
  brandTag: { color: '#06C7BA', fontSize: 8, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1.2 },
  headerTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold', marginTop: 4 },
  headerMeta: { color: '#D7DCE6', fontSize: 8.5, marginTop: 4 },
  badgeRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  badgeFact: { backgroundColor: '#E9F7F0', color: '#007A40', paddingHorizontal: 6, paddingVertical: 2, fontSize: 7.5, fontWeight: 'bold' },
  badgeIllus: { backgroundColor: '#EEF2FF', color: '#2B43A8', paddingHorizontal: 6, paddingVertical: 2, fontSize: 7.5, fontWeight: 'bold' },
  badgeRec: { backgroundColor: '#282B3E', color: '#FFFFFF', paddingHorizontal: 6, paddingVertical: 2, fontSize: 7.5, fontWeight: 'bold' },
  sectionTitle: { fontSize: 10.5, fontWeight: 'bold', color: '#282B3E', borderBottomWidth: 1, borderBottomColor: '#E2E6EA', paddingBottom: 4, marginTop: 12, marginBottom: 8 },
  grid2: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  box: { flex: 1, backgroundColor: '#F5F7F8', padding: 8, borderWidth: 1, borderColor: '#E2E6EA' },
  label: { fontSize: 7.5, color: '#5B6172', textTransform: 'uppercase' },
  val: { fontSize: 10, fontWeight: 'bold', color: '#282B3E', marginTop: 2 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#282B3E', color: '#FFFFFF', padding: 6, fontSize: 8, fontWeight: 'bold' },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E2E6EA', padding: 6, fontSize: 8.5 },
  col1: { width: '28%' },
  col2: { width: '22%' },
  col3: { width: '26%' },
  col4: { width: '24%' },
  proposedHighlight: { color: '#007A40', fontWeight: 'bold' },
  footer: { position: 'absolute', bottom: 26, left: 36, right: 36, borderTopWidth: 1, borderTopColor: '#E2E6EA', paddingTop: 6, fontSize: 7, color: '#5B6172', lineHeight: 1.4 },
});

export interface OneManulifePdfProps {
  caseNumber: string;
  planVersion: number;
  clientName: string;
  riskProfile: string;
  proposalTitle: string;
  railStatus: string;
  rationale: string;
  actions: Array<{ actionType: string; description: string; amountHkd: number }>;
  comparator?: {
    currentAsiaConcentrationPct?: number;
    currentWeightedTerPct?: number;
    proposedAsiaConcentrationPct?: number;
    proposedTerPct?: number;
    selectedModelCode?: string;
  };
  generatedAtIso: string;
}

export function OneManulifeProposalPdf(props: OneManulifePdfProps) {
  const comp = props.comparator || {};
  const currAsia = comp.currentAsiaConcentrationPct ?? 70;
  const propAsia = comp.proposedAsiaConcentrationPct ?? 10;
  const currTer = comp.currentWeightedTerPct ?? 2.02;
  const propTer = comp.proposedTerPct ?? 1.38;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBand}>
          <Text style={styles.brandTag}>One Manulife Hong Kong · Suitability &amp; Proposal Pack</Text>
          <Text style={styles.headerTitle}>{props.proposalTitle}</Text>
          <Text style={styles.headerMeta}>
            Shared Case: {props.caseNumber}  |  Plan Version: v{props.planVersion}  |  Status: {props.railStatus}  |  Generated: {props.generatedAtIso.slice(0, 10)}
          </Text>
        </View>

        <View style={styles.badgeRow}>
          <Text style={styles.badgeFact}>FACT: Verified Holdings</Text>
          <Text style={styles.badgeRec}>RECOMMENDATION: Approved Model Shelf</Text>
          <Text style={styles.badgeIllus}>ILLUSTRATION: Hypothetical — Not Guaranteed</Text>
        </View>

        <View style={styles.grid2}>
          <View style={styles.box}>
            <Text style={styles.label}>Client</Text>
            <Text style={styles.val}>{props.clientName}</Text>
          </View>
          <View style={styles.box}>
            <Text style={styles.label}>Suitability Risk Profile</Text>
            <Text style={styles.val}>{props.riskProfile}</Text>
          </View>
          <View style={styles.box}>
            <Text style={styles.label}>Approved Model Reference</Text>
            <Text style={styles.val}>{comp.selectedModelCode || 'MNL-BB-05 (Balanced Core)'}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>1. Mandatory 3-Column Comparison: Current vs. Proposed vs. No Change</Text>
        <View style={styles.tableHeader}>
          <Text style={styles.col1}>Dimension</Text>
          <Text style={styles.col2}>Current (FACT)</Text>
          <Text style={styles.col3}>Proposed (RECOMMENDATION)</Text>
          <Text style={styles.col4}>No Change (ILLUSTRATION)</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={styles.col1}>HK/China Regional Exposure</Text>
          <Text style={styles.col2}>{currAsia}%</Text>
          <Text style={[styles.col3, styles.proposedHighlight]}>{propAsia}% (Global Diversified)</Text>
          <Text style={styles.col4}>Remains {currAsia}% concentrated</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={styles.col1}>Weighted Annual Fee (TER)</Text>
          <Text style={styles.col2}>{currTer.toFixed(2)}% p.a.</Text>
          <Text style={[styles.col3, styles.proposedHighlight]}>{propTer.toFixed(2)}% p.a.</Text>
          <Text style={styles.col4}>{currTer.toFixed(2)}% p.a. (Higher fee drag)</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={styles.col1}>Execution Governance</Text>
          <Text style={styles.col2}>Existing holdings</Text>
          <Text style={[styles.col3, styles.proposedHighlight]}>Client e-Sign + Provider Rail</Text>
          <Text style={styles.col4}>Zero action / no switch</Text>
        </View>

        <Text style={styles.sectionTitle}>2. Itemized Recommended Actions (Separate Regulated Instructions)</Text>
        {props.actions.map((act, idx) => (
          <View key={idx} style={styles.tableRow}>
            <Text style={{ width: '16%', fontWeight: 'bold' }}>{act.actionType}</Text>
            <Text style={{ width: '64%' }}>{act.description}</Text>
            <Text style={{ width: '20%', textAlign: 'right', fontWeight: 'bold' }}>
              HK${Math.round(Number(act.amountHkd || 0)).toLocaleString('en-US')}
            </Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>3. Basis of Recommendation &amp; Suitability Rationale</Text>
        <View style={styles.box}>
          <Text style={{ fontSize: 8.5, lineHeight: 1.45 }}>{props.rationale}</Text>
        </View>

        <View style={styles.footer}>
          <Text>
            IMPORTANT HONG KONG COMPLIANCE NOTICE (SYNTHETIC EXECUTIVE DEMO): Insurance coverage is never summed with
            managed wealth AUM. ILP/ILAS policies are long-term Class C insurance contracts subject to IA GL15/GL26 and
            SFC ILAS KFS rules (not direct ownership of underlying funds). MPF consolidation and TVC execution hand off
            to Hong Kong&apos;s eMPF Platform. Private health claims and medical data are strictly excluded from this
            document. Plan acknowledgement does not constitute a product order; e-signature applies only to Plan v
            {props.planVersion}.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

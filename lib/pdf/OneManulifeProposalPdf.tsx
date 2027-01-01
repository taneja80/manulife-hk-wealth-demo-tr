import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import { evaluateGl27Guidance, type Gl27Mode } from '@/data/sample-external-policies';

const styles = StyleSheet.create({
  page: { padding: 34, paddingBottom: 68, fontSize: 9.2, fontFamily: 'Helvetica', color: '#1E202B', backgroundColor: '#FFFFFF' },
  headerBand: { backgroundColor: '#282B3E', padding: 15, borderLeftWidth: 5, borderLeftColor: '#00A758', marginBottom: 12 },
  brandTag: { color: '#06C7BA', fontSize: 8, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1.2 },
  headerTitle: { color: '#FFFFFF', fontSize: 14.5, fontWeight: 'bold', marginTop: 4 },
  headerMeta: { color: '#D7DCE6', fontSize: 8.2, marginTop: 4 },
  coverNoteBox: { backgroundColor: '#E9F7F0', borderLeftWidth: 4, borderLeftColor: '#00A758', padding: 10, marginBottom: 10 },
  coverNoteLabel: { fontSize: 7.5, fontWeight: 'bold', color: '#007A40', textTransform: 'uppercase', marginBottom: 3 },
  coverNoteBody: { fontSize: 8.8, color: '#1E202B', lineHeight: 1.45 },
  badgeRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  badgeFact: { backgroundColor: '#E9F7F0', color: '#007A40', paddingHorizontal: 6, paddingVertical: 2, fontSize: 7.2, fontWeight: 'bold' },
  badgeIllus: { backgroundColor: '#EEF2FF', color: '#2B43A8', paddingHorizontal: 6, paddingVertical: 2, fontSize: 7.2, fontWeight: 'bold' },
  badgeRec: { backgroundColor: '#282B3E', color: '#FFFFFF', paddingHorizontal: 6, paddingVertical: 2, fontSize: 7.2, fontWeight: 'bold' },
  sectionTitle: { fontSize: 10, fontWeight: 'bold', color: '#282B3E', borderBottomWidth: 1, borderBottomColor: '#E2E6EA', paddingBottom: 3, marginTop: 10, marginBottom: 7 },
  grid3: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  box: { flex: 1, backgroundColor: '#F5F7F8', padding: 7.5, borderWidth: 1, borderColor: '#E2E6EA' },
  rationaleBox: { backgroundColor: '#F5F7F8', padding: 7.5, borderWidth: 1, borderColor: '#E2E6EA' },
  label: { fontSize: 7.2, color: '#5B6172', textTransform: 'uppercase' },
  val: { fontSize: 9.5, fontWeight: 'bold', color: '#282B3E', marginTop: 2 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#282B3E', color: '#FFFFFF', padding: 5.5, fontSize: 7.8, fontWeight: 'bold' },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E2E6EA', padding: 5.5, fontSize: 8.2 },
  col1: { width: '28%' },
  col2: { width: '22%' },
  col3: { width: '26%' },
  col4: { width: '24%' },
  proposedHighlight: { color: '#007A40', fontWeight: 'bold' },
  gl27Box: { marginTop: 8, padding: 8, backgroundColor: '#FFF6EB', borderLeftWidth: 3, borderLeftColor: '#E89B2D', fontSize: 7.8, color: '#5B4016', lineHeight: 1.4 },
  footer: { position: 'absolute', bottom: 24, left: 34, right: 34, borderTopWidth: 1, borderTopColor: '#E2E6EA', paddingTop: 6, fontSize: 6.8, color: '#5B6172', lineHeight: 1.4 },
});

function safeNum(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export interface OneManulifePdfProps {
  caseNumber: string;
  planVersion: number;
  clientName: string;
  riskProfile: string;
  proposalTitle: string;
  railStatus: string;
  rationale: string;
  customCoverNote?: string | null;
  gl27Mode?: Gl27Mode | null;
  actions: Array<{ actionType: string; description: string; amountHkd: number }>;
  comparator?: {
    currentAsiaConcentrationPct?: number | string;
    currentWeightedTerPct?: number | string;
    proposedAsiaConcentrationPct?: number | string;
    proposedTerPct?: number | string;
    selectedModelCode?: string;
  };
  generatedAtIso: string;
}

export function OneManulifeProposalPdf(props: OneManulifePdfProps) {
  const comp = props.comparator || {};
  const currAsia = safeNum(comp.currentAsiaConcentrationPct, 70);
  const propAsia = safeNum(comp.proposedAsiaConcentrationPct, 10);
  const currTer = safeNum(comp.currentWeightedTerPct, 2.02);
  const propTer = safeNum(comp.proposedTerPct, 1.38);
  const gl27 = props.gl27Mode && props.gl27Mode !== 'none' ? evaluateGl27Guidance(props.gl27Mode) : null;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBand}>
          <Text style={styles.brandTag}>One Manulife Hong Kong · Personalized Suitability &amp; Proposal Pack</Text>
          <Text style={styles.headerTitle}>{props.proposalTitle}</Text>
          <Text style={styles.headerMeta}>
            Shared Case: {props.caseNumber}  |  Plan Version: v{props.planVersion}  |  Status: {props.railStatus}  |  Date: {props.generatedAtIso.slice(0, 10)}
          </Text>
        </View>

        {props.customCoverNote ? (
          <View style={styles.coverNoteBox}>
            <Text style={styles.coverNoteLabel}>Personal Note From Your Manulife Advisor (Alex Cheung)</Text>
            <Text style={styles.coverNoteBody}>{props.customCoverNote}</Text>
          </View>
        ) : null}

        <View style={styles.badgeRow}>
          <Text style={styles.badgeFact}>FACT: Verified Holdings</Text>
          <Text style={styles.badgeRec}>RECOMMENDATION: Approved Model Shelf</Text>
          <Text style={styles.badgeIllus}>ILLUSTRATION: Hypothetical — Not Guaranteed</Text>
        </View>

        <View style={styles.grid3}>
          <View style={styles.box}>
            <Text style={styles.label}>Client</Text>
            <Text style={styles.val}>{props.clientName}</Text>
          </View>
          <View style={styles.box}>
            <Text style={styles.label}>Suitability Risk Profile</Text>
            <Text style={styles.val}>{props.riskProfile}</Text>
          </View>
          <View style={styles.box}>
            <Text style={styles.label}>Approved Model / Track</Text>
            <Text style={styles.val}>{comp.selectedModelCode || 'Approved HK Shelf'}</Text>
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
          <Text style={styles.col1}>Regional / Gap Exposure</Text>
          <Text style={styles.col2}>{currAsia}% Concentrated</Text>
          <Text style={[styles.col3, styles.proposedHighlight]}>{propAsia}% Diversified / Covered</Text>
          <Text style={styles.col4}>Current exposure unchanged</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={styles.col1}>Weighted Annual Fee (TER)</Text>
          <Text style={styles.col2}>{currTer.toFixed(2)}% p.a.</Text>
          <Text style={[styles.col3, styles.proposedHighlight]}>{propTer.toFixed(2)}% p.a.</Text>
          <Text style={styles.col4}>{currTer.toFixed(2)}% p.a. baseline</Text>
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
              HK${Math.round(safeNum(act.amountHkd, 0)).toLocaleString('en-US')}
            </Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>3. Basis of Recommendation &amp; Suitability Rationale</Text>
        <View style={styles.rationaleBox}>
          <Text style={{ fontSize: 8.2, lineHeight: 1.45 }}>{props.rationale}</Text>
        </View>

        {gl27 ? (
          <View style={styles.gl27Box}>
            <Text style={{ fontWeight: 'bold', marginBottom: 2 }}>{gl27.badgeLabel}</Text>
            <Text>{gl27.summary}</Text>
          </View>
        ) : null}

        <View style={styles.footer} fixed>
          <Text>
            IMPORTANT HONG KONG COMPLIANCE NOTICE (SYNTHETIC EXECUTIVE DEMO): Insurance coverage is never summed with
            managed wealth AUM. ILP/ILAS policies are long-term Class C insurance contracts subject to IA GL15/GL26 and
            SFC ILAS KFS rules. MPF actions hand off to Hong Kong&apos;s eMPF Platform. Private health claims and
            medical records are strictly excluded. Plan acknowledgement does not constitute a product order; e-signature
            applies solely to Updated Proposal · Rev. {props.planVersion}.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

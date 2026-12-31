/**
 * Plain-language formatters translating internal workflow state, version numbers,
 * and system titles into natural Hong Kong wealth advisory & client language.
 * Database fields (plan_version, rail_status, etc.) remain untouched for audit trails.
 */

export function formatPlanStageLabel(
  planVersion?: number | null,
  status?: string | null
): { label: string; auditTag: string } {
  const rev = Math.max(1, Number(planVersion || 1));
  const st = String(status || '').toLowerCase();

  if (st.includes('confirmed')) {
    return { label: 'Confirmed Plan', auditTag: `Rev. ${rev}` };
  }
  if (st.includes('awaiting') || st.includes('provider')) {
    return { label: 'Submitted · Processing', auditTag: `Rev. ${rev}` };
  }
  if (rev <= 1) {
    return { label: 'Current Annual Review', auditTag: 'Rev. 1' };
  }
  return { label: `Updated Proposal`, auditTag: `Rev. ${rev}` };
}

export function formatSubmissionStatusLabel(railState?: string | null): string {
  const s = String(railState || 'Draft');
  if (s === 'With Provider: Awaiting confirmation') return 'Submitted · Awaiting Confirmation';
  if (s === 'Ops Exception') return 'Needs Service Follow-Up';
  if (s === 'Client Approved') return 'Signed by Client';
  if (s === 'Supervisor Approved') return 'Supervisor Checked';
  if (s === 'Sent') return 'Sent to Client';
  return s;
}

export function formatProcessingChannelName(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return 'Manulife Policy Administration';
  if (/lifeco ilas/i.test(s)) return 'Manulife ILP Administration';
  if (/lifeco policy/i.test(s)) return 'Manulife Policy Administration';
  if (/gwam ifunds/i.test(s)) return 'Manulife iFUNDS';
  return s;
}

export function formatPillarHumanName(pillar?: string | null): string {
  const p = String(pillar || '').toLowerCase();
  if (p === 'life') return 'Life & Protection';
  if (p === 'health') return 'Medical & VHIS';
  if (p === 'ilp') return 'Investment-Linked (ILP)';
  if (p === 'mpf') return 'Retirement (MPF & TVC)';
  if (p === 'investment') return 'Investments (iFUNDS)';
  return 'Holistic Account';
}

/**
 * Maps internal AI response mode tokens to calm advisor/client labels.
 * Keeps server audit codes intact; only changes what humans read in chat chrome.
 */
export function formatAiModeLabel(mode?: string | null): string {
  const m = String(mode || '').trim();
  if (!m) return '';
  if (m === 'deterministic_guardrail' || m === 'privacy_boundary') return 'Privacy Boundary';
  if (m === 'live_vertex_ai') return 'Verified Records';
  if (
    m === 'fail_safe_fallback' ||
    m === 'auto_recovered_fallback' ||
    m === 'auto_recovered' ||
    m === 'deterministic_cache' ||
    m === 'fallback'
  ) {
    return 'Offline Reference';
  }
  return m.replace(/_/g, ' ');
}

/**
 * Cleans legacy or seeded event titles at render time so timelines and alerts
 * never display internal engineering jargon or old advisor names.
 */
export function humanizeDisplayCopy(text?: string | null): string {
  if (!text) return '';
  return String(text)
    .replace(/\bAlex Chan\b/g, 'Alex Cheung')
    .replace(/\bWarm AI Handoff\b/gi, 'Client Callback Request')
    .replace(/\bClient AI Handoff\b/gi, 'Client Callback Request')
    .replace(/\bInbound AI Handoff\b/gi, 'Inbound Client Callback')
    .replace(/\bPlan v1\b/gi, 'Current Annual Review')
    .replace(/\bPlan v(\d+)\b/gi, 'Updated Proposal (Rev. $1)')
    .replace(/\bProvider rail exception:\s*/gi, 'Service follow-up needed: ')
    .replace(/\bProvider Rails?\b/gi, 'Manulife Processing')
    .replace(/\bproposal rails\b/gi, 'proposal tracking')
    .replace(/\bshared case spine\b/gi, 'shared case')
    .replace(/\bAction-first cockpit:\s*/gi, '')
    .replace(/\bF2F Co-Browse\b/gi, 'Presentation Mode')
    .replace(/\bCo-Browse\b/gi, 'Presentation Mode')
    .replace(/\bSupervisor Sign-Off \(A15\)/gi, 'Supervisor Suitability Sign-Off')
    .replace(/\bdeterministic_guardrail\b/gi, 'Privacy Boundary')
    .replace(/\bHK PDPO Guardrail Engine\b/gi, 'HK PDPO Privacy Rules')
    .replace(/\bHK IA GL27 Guardrails\b/gi, 'HK IA GL27 Suitability Rules')
    .replace(/\bAI Memory\b/gi, 'Prep Notes')
    .replace(/\s*\(Journey\s+J\d+\)/gi, '')
    .replace(/\s*\(J8\s+Escalation\)/gi, '')
    .replace(/\b\(A15\)\b/g, '')
    .replace(/\b\(C14\)\b/g, '')
    .replace(/\b\(J[1-9]\)\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

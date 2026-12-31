import type { ClosingPriorityAssessment } from '@/lib/quant/priorityScore';

export interface ExportableBookClient {
  full_name: string;
  age: number;
  caseNumber?: string | null;
  consentedAumHkd: number;
  priority: ClosingPriorityAssessment;
}

function csvEscape(value: string | number | null | undefined): string {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Pure builder for the Advisor "Export overview" CSV.
 * Strictly excludes private health claims, diagnoses, and retail banking fields.
 */
export function buildBookOverviewCsv(clients: ExportableBookClient[]): string {
  const headers = [
    'Case ID',
    'Client Name',
    'Age',
    'Closing Score',
    'Tier',
    'Readiness Status',
    'Primary Trigger',
    'Opportunity Label',
    'Opportunity HKD',
    'Consented Wealth AUM HKD',
    'Recommended Fast-Track Action',
  ];

  const sorted = [...clients].sort((a, b) => b.priority.score - a.priority.score);
  const rows = sorted.map((c) =>
    [
      c.caseNumber || 'PENDING',
      c.full_name,
      c.age,
      c.priority.score,
      c.priority.tier,
      c.priority.readinessStatus,
      c.priority.primaryTrigger,
      c.priority.opportunityLabel,
      Math.round(c.priority.opportunityValueHkd),
      Math.round(c.consentedAumHkd),
      c.priority.recommendedFastTrackAction,
    ]
      .map(csvEscape)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export function downloadBookOverviewCsv(clients: ExportableBookClient[]) {
  if (typeof window === 'undefined') return;
  const csv = buildBookOverviewCsv(clients);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `manulife-hk-advisor-book-overview-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

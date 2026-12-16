import type {
  HolisticFinancialSummary,
  PillarCardSummary,
  PillarKey,
  ConsentRecord,
  FreshnessStatus,
  FreshnessMeta,
} from '@/lib/quant/holisticSummary';

export type DemoSurface = 'client' | 'advisor' | 'co_browse';

export type {
  HolisticFinancialSummary,
  PillarCardSummary,
  PillarKey,
  ConsentRecord,
  FreshnessStatus,
  FreshnessMeta,
};

export interface ConsentEventRecord {
  id: string;
  client_id: string;
  pillar: PillarKey;
  action: 'granted' | 'withdrawn' | 'requested_by_advisor';
  actor_role: 'Client' | 'Advisor' | 'System';
  purpose?: string | null;
  created_at: string;
}

export interface PrivateHealthClaim {
  id: string;
  client_id: string;
  claim_ref: string;
  diagnosis_or_treatment_private: string;
  provider_name: string;
  amount_hkd: number;
  status: 'In Review' | 'Additional Info Needed' | 'Approved' | 'Paid';
  allow_status_flag_for_advisor: boolean;
  submitted_at: string;
}

export const PILLAR_LABELS: Record<PillarKey, { title: string; entity: string; short: string }> = {
  life: { title: 'Life & Protection', entity: 'LifeCo Policy Admin', short: 'Life' },
  health: { title: 'Health & Medical (VHIS)', entity: 'LifeCo Health & Claims', short: 'Health' },
  ilp: { title: 'Investment-Linked (ILP)', entity: 'LifeCo ILAS Policy Admin', short: 'ILP' },
  mpf: { title: 'Retirement (MPF & TVC)', entity: 'HK Retirement / eMPF', short: 'MPF' },
  investment: { title: 'Investments (iFUNDS)', entity: 'GWAM iFUNDS / InvestChoice', short: 'Investments' },
};

export function formatHkdCompact(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return `HK$${Math.round(Number(value)).toLocaleString('en-US')}`;
}

export function formatAsOf(iso?: string | null): string {
  if (!iso) return 'Valuation date unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Valuation date unknown';
  return d.toLocaleDateString('en-HK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function broadcastOneManulifeSync(event: {
  type: 'CONSENT_UPDATED' | 'HEALTH_CLAIM_UPDATED' | 'CLIENT_REFRESH';
  clientId: string;
  pillar?: PillarKey;
}) {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
  try {
    const channel = new BroadcastChannel('one-manulife-sync');
    channel.postMessage({ ...event, timestamp: Date.now() });
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors in restricted browsers
  }
}

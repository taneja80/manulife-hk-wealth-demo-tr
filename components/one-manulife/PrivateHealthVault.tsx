'use client';

import React, { useEffect, useState, useCallback } from 'react';
import type { DemoSurface, PrivateHealthClaim } from '@/lib/types/one-manulife';
import { formatHkdCompact, formatAsOf, broadcastOneManulifeSync } from '@/lib/types/one-manulife';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';
import { useOneManulifeSync, type OneManulifeSyncMessage } from './useOneManulifeSync';

interface PrivateHealthVaultProps {
  clientId: string;
  clientName: string;
  vhisPlanName?: string;
  annualLimitHkd?: number;
  surface: DemoSurface;
}

const HK_PROVIDER_NETWORK = [
  { name: 'Gleneagles Hospital Hong Kong', district: 'Wong Chuk Hang (HK Island)', tier: 'Cashless Pre-Approval', specialty: 'Orthopaedics, Oncology, Cardiology' },
  { name: 'Hong Kong Sanatorium & Hospital', district: 'Happy Valley (HK Island)', tier: 'Cashless Network', specialty: 'Full Multi-Specialty & Imaging' },
  { name: 'CUHK Medical Centre', district: 'Sha Tin (New Territories)', tier: 'Package Pricing + Cashless', specialty: 'Day Surgery, Oncology, General' },
  { name: 'Union Hospital', district: 'Tai Wai (New Territories)', tier: 'Cashless Network', specialty: 'Maternity, Diagnostics, Surgery' },
  { name: 'Matilda International Hospital', district: 'The Peak (HK Island)', tier: 'Semi-Private / Private', specialty: 'Orthopaedics, ENT, General' },
  { name: "St. Paul's Hospital", district: 'Causeway Bay (HK Island)', tier: 'Cashless Network', specialty: 'Cardiology, Endoscopy, Imaging' },
];

export function PrivateHealthVault({
  clientId,
  clientName,
  vhisPlanName = 'Manulife VHIS Flexi Plan (Family)',
  annualLimitHkd = 6000000,
  surface,
}: PrivateHealthVaultProps) {
  const [claims, setClaims] = useState<PrivateHealthClaim[]>([]);
  const [restrictedBySession, setRestrictedBySession] = useState(false);
  const [loading, setLoading] = useState(true);
  const [networkQuery, setNetworkQuery] = useState('');
  const [providerName, setProviderName] = useState('Gleneagles Hospital Hong Kong');
  const [treatment, setTreatment] = useState('');
  const [amountHkd, setAmountHkd] = useState('');
  const [allowStatusFlag, setAllowStatusFlag] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  const loadClaims = useCallback(async () => {
    if (surface !== 'client') return;
    setLoading(true);
    try {
      const res = await fetch(`/api/health-claims?clientId=${encodeURIComponent(clientId)}`, {
        headers: { 'x-demo-surface': 'client' },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load claims');
      const data = await res.json();
      if (!Array.isArray(data.claims)) {
        setRestrictedBySession(true);
        setClaims([]);
      } else {
        setRestrictedBySession(false);
        setClaims(data.claims);
      }
    } catch {
      setClaims([]);
      setRestrictedBySession(false);
    } finally {
      setLoading(false);
    }
  }, [clientId, surface]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const handleSync = useCallback(
    (msg: OneManulifeSyncMessage) => {
      if (
        msg.type === 'HEALTH_CLAIM_UPDATED' ||
        msg.type === 'CONSENT_UPDATED' ||
        msg.type === 'CLIENT_REFRESH' ||
        msg.type === 'STAGE_RESET_DEMO'
      ) {
        if (!('clientId' in msg) || !msg.clientId || msg.clientId === clientId) {
          void loadClaims();
        }
      }
    },
    [clientId, loadClaims]
  );
  useOneManulifeSync(handleSync);

  // Hard client-side defense-in-depth (server already blocks non-client surfaces)
  if (surface !== 'client') {
    return (
      <div className="bg-[#F5F7F8] border border-[#E2E6EA] border-l-4 border-l-[#282B3E] p-5 text-sm text-[#5B6172]">
        <div className="font-bold text-[#282B3E]">Private Health Area Restricted</div>
        <p className="mt-1 text-xs">
          Medical eCard details, diagnoses, receipts, and health claims are strictly private to the client and
          are never rendered in Advisor Workbench or Presentation Mode sessions.
        </p>
      </div>
    );
  }

  async function handleSubmitClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!treatment.trim() || !amountHkd) return;
    setSubmitting(true);
    setFeedback(null);
    setFeedbackIsError(false);
    try {
      const res = await fetch('/api/health-claims', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': 'client',
        },
        body: JSON.stringify({
          client_id: clientId,
          provider_name: providerName,
          diagnosis_or_treatment_private: treatment.trim(),
          amount_hkd: Number(amountHkd),
          allow_status_flag_for_advisor: allowStatusFlag,
        }),
      });
      if (!res.ok) throw new Error('Submit failed');
      setTreatment('');
      setAmountHkd('');
      setFeedbackIsError(false);
      setFeedback(
        'Claim submitted securely to Manulife Health & Claims. Medical details remain hidden from your advisor and AI.'
      );
      broadcastOneManulifeSync({ type: 'HEALTH_CLAIM_UPDATED', clientId, pillar: 'health' });
      void logDemoEvent('health_claim_submitted', { allowStatusFlag }, clientId);
      await loadClaims();
    } catch {
      setFeedbackIsError(true);
      setFeedback('Unable to submit health claim right now.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredProviders = HK_PROVIDER_NETWORK.filter((p) =>
    `${p.name} ${p.district} ${p.specialty}`.toLowerCase().includes(networkQuery.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Privacy Guarantee Banner */}
      <div className="bg-[#E6FAF8] border border-[#B2ECE7] border-l-4 border-l-[#06C7BA] px-4 py-3 text-xs text-[#1E202B]">
        <strong>Private Health Vault (Client-Only):</strong> Your medical records, diagnoses, and claim receipts
        go directly to <strong>Manulife Health &amp; Claims</strong>. They never appear in your shared annual review
        plan, advisor workspace, or AI prompts.
      </div>

      {/* Digital Health eCard */}
      <div className="bg-[#282B3E] text-white p-5 sm:p-6 border-l-4 border-l-[#00A758]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-[#00A758] font-bold">
              Manulife Hong Kong · Digital Health eCard
            </div>
            <h3 className="text-lg font-bold mt-1">{clientName}</h3>
            <p className="text-xs text-[#D7DCE6] mt-0.5">{vhisPlanName}</p>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-[#00A758] text-white">
            ACTIVE · CASHLESS ELIGIBLE
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-4 border-t border-white/15 text-xs">
          <div>
            <div className="text-[#A8B0C2] uppercase text-[10px]">Annual Medical Limit</div>
            <div className="font-bold text-sm tabular-nums mt-0.5">
              {formatHkdCompact(annualLimitHkd)} / yr
            </div>
          </div>
          <div>
            <div className="text-[#A8B0C2] uppercase text-[10px]">Pre-Approval Hotline (HK 24h)</div>
            <div className="font-bold text-sm tabular-nums mt-0.5">+852 2108 1188</div>
          </div>
          <div>
            <div className="text-[#A8B0C2] uppercase text-[10px]">Authoritative System</div>
            <div className="font-bold text-sm mt-0.5">Manulife Health &amp; Claims</div>
          </div>
        </div>
      </div>

      {/* Claims List + New Private Claim Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E2E6EA] p-5">
          <h4 className="text-sm font-bold text-[#282B3E] mb-3">My Private Health Claims</h4>
          {loading ? (
            <p className="text-xs text-[#5B6172]">Loading private claims...</p>
          ) : restrictedBySession ? (
            <div className="p-3.5 bg-[#FFF8EE] border border-[#F3D8B0] border-l-4 border-l-[#E89B2D] space-y-2 text-xs text-[#7A4500]">
              <div className="font-bold">Protected by Client-Only Privacy Boundary</div>
              <p className="leading-relaxed">
                You are viewing this preview from an advisor-authenticated session, so private medical claim
                records and submissions remain locked. Open the dedicated Client Portal session to view or
                submit private claims.
              </p>
              <a
                href={`/client?clientId=${encodeURIComponent(clientId)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center min-h-[36px] px-3 py-1.5 bg-[#282B3E] text-white font-semibold"
              >
                Open Client Portal ↗
              </a>
            </div>
          ) : claims.length === 0 ? (
            <p className="text-xs text-[#5B6172]">No health claims submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {claims.map((clm) => (
                <div key={clm.id} className="p-3.5 bg-[#F5F7F8] border border-[#E2E6EA] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#282B3E] tabular-nums">{clm.claim_ref}</span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#E6FAF8] text-[#006E67] border border-[#B2ECE7]">
                      {clm.status}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#1E202B]">{clm.provider_name}</div>
                  <p className="text-xs text-[#5B6172]">{clm.diagnosis_or_treatment_private}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#5B6172]">
                    <span className="font-bold text-[#282B3E] tabular-nums">
                      {formatHkdCompact(clm.amount_hkd)}
                    </span>
                    <span>Submitted {formatAsOf(clm.submitted_at)}</span>
                  </div>
                  <div className="text-[10px] text-[#007A40] font-medium">
                    {clm.allow_status_flag_for_advisor
                      ? 'Advisor sees only: "Health service request open" (zero medical detail).'
                      : 'Completely hidden from advisor (even status flag disabled).'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmitClaim} className="bg-white border border-[#E2E6EA] p-5 space-y-3.5">
          <h4 className="text-sm font-bold text-[#282B3E]">Submit a Private Health Claim</h4>

          <div>
            <label htmlFor="claim-provider" className="block text-xs font-semibold text-[#282B3E] mb-1">
              Hospital / Clinic Provider
            </label>
            <select
              id="claim-provider"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              className="w-full min-h-[44px] border border-[#E2E6EA] px-3 py-2 text-xs text-[#1E202B] bg-white focus:outline-none focus:border-[#00A758]"
            >
              {HK_PROVIDER_NETWORK.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="claim-treatment" className="block text-xs font-semibold text-[#282B3E] mb-1">
              Treatment / Diagnosis Description (Private to Manulife Health)
            </label>
            <input
              id="claim-treatment"
              type="text"
              required
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              placeholder="e.g., Outpatient physiotherapy or diagnostic ultrasound"
              className="w-full min-h-[44px] border border-[#E2E6EA] px-3 py-2 text-xs text-[#1E202B] focus:outline-none focus:border-[#00A758]"
            />
          </div>

          <div>
            <label htmlFor="claim-amount" className="block text-xs font-semibold text-[#282B3E] mb-1">
              Claim Amount (HKD)
            </label>
            <input
              id="claim-amount"
              type="number"
              min={100}
              step={50}
              required
              value={amountHkd}
              onChange={(e) => setAmountHkd(e.target.value)}
              placeholder="e.g., 2400"
              className="w-full min-h-[44px] border border-[#E2E6EA] px-3 py-2 text-xs text-[#1E202B] tabular-nums focus:outline-none focus:border-[#00A758]"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#5B6172] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={allowStatusFlag}
              onChange={(e) => setAllowStatusFlag(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#00A758]"
            />
            <span>
              Allow my advisor to see a neutral <strong>&ldquo;Health service request open&rdquo;</strong> status
              flag only (no medical or claim details are ever shared).
            </span>
          </label>

          {feedback ? (
            <div
              role={feedbackIsError ? 'alert' : 'status'}
              className={`p-2.5 border text-xs ${
                feedbackIsError
                  ? 'bg-[#FFF3F1] border-[#F5C2BB] text-[#C63D2F]'
                  : 'bg-[#E9F7F0] border-[#BFE8D3] text-[#007A40]'
              }`}
            >
              {feedback}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting || restrictedBySession}
            className="w-full min-h-[44px] bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-60 text-white text-xs font-semibold px-4 py-2.5 transition-colors cursor-pointer"
          >
            {restrictedBySession
              ? 'Client Session Required to Submit'
              : submitting
              ? 'Submitting to Manulife Health...'
              : 'Submit Private Health Claim'}
          </button>
        </form>
      </div>

      {/* HK Provider Network Finder */}
      <div className="bg-white border border-[#E2E6EA] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h4 className="text-sm font-bold text-[#282B3E]">Hong Kong Cashless Hospital Network</h4>
          <input
            type="search"
            value={networkQuery}
            onChange={(e) => setNetworkQuery(e.target.value)}
            placeholder="Filter by hospital, district, or specialty..."
            aria-label="Filter Hong Kong private hospitals"
            className="w-full sm:w-72 min-h-[44px] border border-[#E2E6EA] px-3 py-2 text-xs text-[#1E202B] focus:outline-none focus:border-[#00A758]"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredProviders.map((hosp) => (
            <div key={hosp.name} className="p-3 bg-[#F5F7F8] border border-[#E2E6EA] text-xs">
              <div className="font-bold text-[#282B3E]">{hosp.name}</div>
              <div className="text-[#5B6172] mt-0.5">{hosp.district}</div>
              <div className="text-[#007A40] font-semibold mt-1">{hosp.tier}</div>
              <div className="text-[11px] text-[#5B6172] mt-0.5">{hosp.specialty}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

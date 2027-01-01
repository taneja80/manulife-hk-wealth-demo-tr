'use client';

import React, { useMemo, useState } from 'react';
import { EpistemicBadge } from './EpistemicPrimitives';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { formatPlanStageLabel, humanizeDisplayCopy } from '@/lib/ui/humanLanguage';

interface ClientDocumentsVaultProps {
  clientName: string;
  policies: Array<{
    id?: string;
    plan_name: string;
    policy_type: string;
    annual_premium_hkd: number;
    tax_deductible?: boolean;
  }>;
  proposals: Array<{
    id: string;
    title: string;
    status?: string | null;
    plan_version?: number | null;
    rail_status?: string | null;
  }>;
  onExplainInAskManulife?: (prompt: string) => void;
}

export function ClientDocumentsVault({
  clientName,
  policies,
  proposals,
  onExplainInAskManulife,
}: ClientDocumentsVaultProps) {
  const [query, setQuery] = useState('');

  const documents = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      category: 'Proposal Pack' | 'Policy Schedule' | 'HK Tax Receipt (IRD)';
      source: string;
      pdfUrl?: string;
      explainPrompt: string;
    }> = [];

    for (const pr of proposals) {
      // Never expose Draft advisor proposals or their PDFs inside the Client Portal vault.
      if (pr.status === 'Draft' || pr.rail_status === 'Draft') continue;
      const stage = formatPlanStageLabel(pr.plan_version || 1, pr.rail_status);
      items.push({
        id: `prop-${pr.id}`,
        title: `${stage.label} · ${stage.auditTag} — ${humanizeDisplayCopy(pr.title)}`,
        category: 'Proposal Pack',
        source: 'One Manulife Suitability Pack',
        pdfUrl: `/api/proposals/${pr.id}/pdf`,
        explainPrompt: `Explain the fees, risks, and "No Change" comparison inside my proposal "${pr.title}".`,
      });
    }

    policies.forEach((pol, idx) => {
      const polKey = pol.id || `${pol.plan_name}-${idx}`;
      items.push({
        id: `pol-${polKey}`,
        title: `${pol.plan_name} (Policy Schedule)`,
        category: 'Policy Schedule',
        source: pol.policy_type === 'VHIS' ? 'Manulife Health & Claims' : 'Manulife Policy Admin',
        explainPrompt: `Explain the key benefits and annual premium (${formatHkdCompact(pol.annual_premium_hkd)}) for my ${pol.plan_name}.`,
      });

      if (pol.tax_deductible || pol.policy_type === 'VHIS') {
        items.push({
          id: `tax-${polKey}`,
          title: `FY2025/26 HK IRD Tax Deduction Certificate — ${pol.policy_type}`,
          category: 'HK Tax Receipt (IRD)',
          source: 'Manulife HK Tax Administration',
          explainPrompt: `How much Hong Kong salaries tax deduction can I claim for my ${pol.policy_type} and TVC this year?`,
        });
      }
    });

    items.push({
      id: 'mpf-stmt-2026',
      title: 'Annual MPF Benefit Statement & Fund Expense Ratio Summary (eMPF)',
      category: 'Policy Schedule',
      source: 'HK Retirement / eMPF',
      explainPrompt:
        'Explain my current MPF fund mix, Fund Expense Ratios, and how 21 Dec 2026 MPF Full Portability works.',
    });

    const q = query.trim().toLowerCase();
    return q
      ? items.filter((d) => `${d.title} ${d.category} ${d.source}`.toLowerCase().includes(q))
      : items;
  }, [policies, proposals, query]);

  return (
    <section
      aria-label="Documents & Tax Receipts"
      className="bg-white border border-[#E2E6EA] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-bold text-[#282B3E]">Documents &amp; Tax Receipts</h3>
            <EpistemicBadge kind="FACT" />
          </div>
          <p className="text-xs text-[#5B6172] mt-0.5">
            {clientName}&apos;s policy schedules, signed proposals &amp; HK IRD tax certificates. Private medical claim
            receipts remain isolated inside the Private Health Vault.
          </p>
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search policies, PDFs, tax receipts..."
          aria-label="Search documents vault"
          className="w-full sm:w-64 min-h-[40px] border border-[#E2E6EA] px-3 py-1.5 text-xs focus:outline-none focus:border-[#00A758]"
        />
      </div>

      <div className="divide-y divide-[#E2E6EA] border-t border-[#E2E6EA]">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#F5F7F8] border border-[#D4DAE2] text-[#282B3E]">
                  {doc.category}
                </span>
                <span className="text-[11px] text-[#5B6172]">{doc.source}</span>
              </div>
              <div className="font-bold text-[#282B3E] mt-1">{doc.title}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {doc.pdfUrl ? (
                <a
                  href={doc.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[36px] px-3 py-1.5 border border-[#282B3E] text-[#282B3E] hover:bg-[#282B3E] hover:text-white font-semibold inline-flex items-center"
                >
                  Open PDF ↗
                </a>
              ) : null}
              {onExplainInAskManulife ? (
                <button
                  type="button"
                  onClick={() => onExplainInAskManulife(doc.explainPrompt)}
                  className="min-h-[36px] px-3 py-1.5 bg-[#E9F7F0] border border-[#00A758] text-[#007A40] hover:bg-[#D5F2E3] font-semibold cursor-pointer"
                >
                  Explain in Ask Manulife
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

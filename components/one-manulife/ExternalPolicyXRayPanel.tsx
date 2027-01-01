'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { DemoSurface } from '@/lib/types/one-manulife';
import { formatHkdCompact } from '@/lib/types/one-manulife';
import { extractFirstName } from '@/lib/format';
import type { MaskedExternalPolicyRecord } from '@/data/sample-external-policies';
import { EpistemicBadge, emitCaseSync } from './EpistemicPrimitives';

interface ExternalPolicyPreset {
  id: string;
  label: string;
  category: string;
}

const FALLBACK_MASKED_PRESETS: ExternalPolicyPreset[] = [
  {
    id: 'preset-external-1',
    label: 'External Critical Illness & Medical Schedule',
    category: 'Critical Illness & Basic Hospital',
  },
  {
    id: 'preset-external-2',
    label: 'External Investment-Linked Schedule',
    category: 'Investment-Linked Assurance (ILAS)',
  },
  {
    id: 'preset-external-3',
    label: 'External Renewable Term Schedule',
    category: 'Renewable Term Life',
  },
];

export interface XRayProposalSeed {
  title: string;
  coverNote: string;
  gl27Mode: 'none' | 'additive_layer' | 'contractual_conversion' | 'policy_replacement';
  actions: Array<{ actionType: string; description: string; amountHkd: number }>;
}

interface ExternalPolicyXRayPanelProps {
  clientId: string;
  clientName: string;
  caseId?: string | null;
  surface: DemoSurface;
  zeroManulifeProtection?: boolean;
  onFastTrackProposal?: (seed: XRayProposalSeed) => void;
}

export function ExternalPolicyXRayPanel({
  clientId,
  clientName,
  caseId,
  surface,
  zeroManulifeProtection = false,
  onFastTrackProposal,
}: ExternalPolicyXRayPanelProps) {
  const [scans, setScans] = useState<MaskedExternalPolicyRecord[]>([]);
  const [presets, setPresets] = useState<ExternalPolicyPreset[]>(FALLBACK_MASKED_PRESETS);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const loadSeqRef = useRef(0);

  const loadScans = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    try {
      const res = await fetch(`/api/external-policies?clientId=${encodeURIComponent(clientId)}`, {
        headers: { 'x-demo-surface': surface },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load scans');
      const data = await res.json();
      if (seq !== loadSeqRef.current) return;
      setScans(Array.isArray(data.scans) ? data.scans : []);
      if (Array.isArray(data.presets) && data.presets.length > 0) {
        setPresets(data.presets);
      }
    } catch {
      if (seq !== loadSeqRef.current) return;
      setScans([]);
      setPresets(FALLBACK_MASKED_PRESETS);
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [clientId, surface]);

  useEffect(() => {
    loadScans();
    return () => {
      loadSeqRef.current += 1;
    };
  }, [loadScans]);

  async function runScan(presetId: string, fileName?: string) {
    setUploading(true);
    setStatusMsg(null);
    setStatusIsError(false);
    try {
      const res = await fetch('/api/external-policies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-surface': surface,
        },
        body: JSON.stringify({
          client_id: clientId,
          case_id: caseId,
          preset_id: presetId,
          file_name: fileName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      if (data.scan) {
        setScans((prev) => [data.scan, ...prev.filter((s) => s.id !== data.scan.id)]);
      }
      setStatusIsError(false);
      setStatusMsg(
        fileName
          ? `Extracted "${fileName}" into side-by-side comparison (HK IA GL27 check applied).`
          : 'Sample external policy extracted into side-by-side comparison (HK IA GL27 check applied).'
      );
      emitCaseSync(clientId, 'external_policy_scanned');
    } catch {
      setStatusIsError(true);
      setStatusMsg('Unable to scan policy document right now.');
    } finally {
      setUploading(false);
    }
  }

  function handleFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSelectedFileName(file.name);
    // Pick best matching server-masked preset from filename keywords without bundling competitor names
    const lower = file.name.toLowerCase();
    const matchByCategory = (needle: string) =>
      presets.find((p) => p.category.toLowerCase().includes(needle))?.id;
    const presetId = lower.includes('ilas') || lower.includes('ilp')
      ? matchByCategory('ilas') || presets[1]?.id || 'preset-external-2'
      : lower.includes('term')
      ? matchByCategory('term') || presets[2]?.id || 'preset-external-3'
      : presets[0]?.id || 'preset-external-1';
    runScan(presetId, file.name);
  }

  const isAdvisor = surface === 'advisor';

  return (
    <section
      aria-label="External Policy X-Ray and Side-by-Side Comparison"
      className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#282B3E] p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#282B3E] text-[#06C7BA]">
              EXTERNAL POLICY X-RAY · COMPARE &amp; CLOSE
            </span>
            <EpistemicBadge kind="FACT" />
            {!isAdvisor ? (
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3]">
                CLIENT-SAFE MASKING ACTIVE
              </span>
            ) : null}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#282B3E] mt-1.5">
            {isAdvisor
              ? `Competing Policy Upload & Side-by-Side Gap X-Ray — ${clientName}`
              : 'Upload an External Policy for a Side-by-Side Coverage Check'}
          </h3>
          <p className="text-xs text-[#5B6172] mt-0.5 max-w-3xl">
            {zeroManulifeProtection
              ? `${clientName} holds investments/MPF with Manulife and HK$0 Manulife protection. Scan their external schedule to surface sub-limits and close the gap cleanly via GL27-safe additive layering.`
              : 'Drop a PDF/image of an existing external policy schedule—or click a 1-click HK sample schedule below—for an instant side-by-side comparison and HK IA GL27 policy replacement check.'}
          </p>
        </div>
      </div>

      {/* Upload Zone + 1-Click Sample Presets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#F5F7F8] border border-[#E2E6EA] p-4">
        <div className="lg:col-span-5 flex flex-col justify-between bg-white border-2 border-dashed border-[#C7CFD9] hover:border-[#00A758] p-4 transition-colors">
          <div>
            <div className="text-xs font-bold text-[#282B3E]">Upload Policy Schedule (PDF / PNG / JPG)</div>
            <p className="text-[11px] text-[#5B6172] mt-1">
              Extracts sum assured, annual premium, sub-limits, and multi-stage coverage gaps in seconds.
            </p>
          </div>
          <label className="mt-3 inline-flex items-center justify-center min-h-[42px] px-4 py-2 bg-[#282B3E] hover:bg-[#1A1C29] text-white text-xs font-semibold cursor-pointer">
            <span>{uploading ? 'Extracting Schedule...' : 'Choose Policy PDF / Image'}</span>
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={handleFileInputChange}
              disabled={uploading}
              className="sr-only"
            />
          </label>
          {selectedFileName ? (
            <div className="text-[11px] text-[#007A40] font-medium mt-1.5 truncate">
              Last file: {selectedFileName}
            </div>
          ) : null}
        </div>

        <div className="lg:col-span-7 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#282B3E]">
            Or load a sample HK policy schedule
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={uploading}
                onClick={() => runScan(preset.id)}
                className="min-h-[68px] p-2.5 bg-white border border-[#D4DAE2] hover:border-[#00A758] hover:bg-[#E9F7F0]/40 text-left transition-colors cursor-pointer"
              >
                <div className="text-[10px] font-bold uppercase text-[#007A40]">
                  {isAdvisor ? preset.category : `External · ${preset.category.split(' ')[0]}`}
                </div>
                <div className="text-xs font-bold text-[#282B3E] mt-0.5 line-clamp-2">
                  {preset.label}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {statusMsg ? (
        <div
          role={statusIsError ? 'alert' : 'status'}
          className={`p-3 border border-l-4 text-xs font-medium ${
            statusIsError
              ? 'bg-[#FFF3F1] border-[#F5C2BB] border-l-[#EC6453] text-[#C63D2F]'
              : 'bg-[#E9F7F0] border-[#BFE8D3] border-l-[#00A758] text-[#007A40]'
          }`}
        >
          {statusMsg}
        </div>
      ) : null}

      {/* Extracted Side-by-Side Comparison Cards */}
      {loading ? (
        <p className="text-xs text-[#5B6172]">Loading external policy comparisons...</p>
      ) : scans.length === 0 ? (
        <div className="p-4 bg-[#FAFBFD] border border-[#E2E6EA] text-xs text-[#5B6172]">
          No external policies scanned yet for {clientName}. Upload a schedule or click any 1-click sample above to
          compare side by side.
        </div>
      ) : (
        <div className="space-y-4">
          {scans.map((scan) => {
            const isReplacement = scan.gl27Notice.requiresIfsPr;
            return (
              <div key={scan.id} className="border border-[#E2E6EA] bg-[#FAFBFD] p-4 space-y-4">
                {/* Side-by-Side Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse bg-white border border-[#E2E6EA]">
                    <thead>
                      <tr className="bg-[#F5F7F8] text-left">
                        <th className="p-3 border border-[#E2E6EA] font-bold text-[#282B3E] w-1/4">
                          Comparison Dimension
                        </th>
                        <th className="p-3 border border-[#E2E6EA] font-bold text-[#282B3E] w-[37.5%]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{scan.display_provider_label}</span>
                            <EpistemicBadge kind="FACT" />
                          </div>
                        </th>
                        <th className="p-3 border border-[#E2E6EA] font-bold text-[#007A40] bg-[#E9F7F0]/60 w-[37.5%]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>Manulife Recommended Option</span>
                            <EpistemicBadge kind="RECOMMENDATION" />
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      <tr>
                        <td className="p-3 border border-[#E2E6EA] font-semibold text-[#282B3E]">Plan &amp; Category</td>
                        <td className="p-3 border border-[#E2E6EA]">
                          <div className="font-bold text-[#282B3E]">{scan.plan_name}</div>
                          <div className="text-[11px] text-[#5B6172]">{scan.policy_category}</div>
                        </td>
                        <td className="p-3 border border-[#E2E6EA] bg-[#E9F7F0]/35">
                          <div className="font-bold text-[#007A40]">{scan.manulife_additive_option.title}</div>
                          <div className="text-[11px] text-[#1E202B] mt-0.5">
                            {scan.manulife_additive_option.description}
                          </div>
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 border border-[#E2E6EA] font-semibold text-[#282B3E]">
                          Coverage / Capital Value
                        </td>
                        <td className="p-3 border border-[#E2E6EA] font-bold text-[#282B3E]">
                          {formatHkdCompact(scan.sum_assured_hkd)}{' '}
                          <span className="font-normal text-[#5B6172]">
                            (Premium: {formatHkdCompact(scan.annual_premium_hkd)}/yr)
                          </span>
                        </td>
                        <td className="p-3 border border-[#E2E6EA] bg-[#E9F7F0]/35 font-bold text-[#007A40]">
                          +{formatHkdCompact(scan.manulife_additive_option.indicativeAmountHkd)}{' '}
                          <span className="font-normal text-[#1E202B]">
                            ({scan.manulife_additive_option.estimatedAnnualPremiumOrFeeDelta})
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="p-3 border border-[#E2E6EA] font-semibold text-[#282B3E]">
                          Identified Gaps &amp; Resolution
                        </td>
                        <td className="p-3 border border-[#E2E6EA]">
                          <ul className="list-disc pl-4 space-y-1 text-[#C63D2F]">
                            {scan.key_gaps.map((g, i) => (
                              <li key={i} className="text-[#6E1E15]">
                                {g}
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="p-3 border border-[#E2E6EA] bg-[#E9F7F0]/35 text-[#1E202B]">
                          Closes identified medical sub-limits, recurrence, or fee-drag exposure while comparing
                          openly against &ldquo;No Change&rdquo;.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* HK IA GL27 (IFS-PR) Compliance Guardrail Box */}
                <div
                  className={`p-3.5 border text-xs border-l-4 ${
                    isReplacement
                      ? 'bg-[#FFF2F0] border-[#EC6453] border-l-[#C63D2F] text-[#6E1E15]'
                      : 'bg-[#E9F7F0] border-[#BFE8D3] border-l-[#00A758] text-[#1E202B]'
                  }`}
                >
                  <div className="font-bold uppercase text-[10px] tracking-wider mb-1">
                    {scan.gl27Notice.badgeLabel}
                  </div>
                  <p>{scan.gl27Notice.summary}</p>
                </div>

                {/* Internal Competitor Battlecards — STRICTLY Advisor Surface Only */}
                {isAdvisor && scan.internal_battlecard_points.length > 0 ? (
                  <div className="bg-[#282B3E] text-white p-4 border-l-4 border-l-[#06C7BA] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#06C7BA]">
                        INTERNAL ADVISOR BATTLECARD · HIDDEN IN CO-BROWSE &amp; CLIENT APP
                      </span>
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-[#E2E6F0]">
                      {scan.internal_battlecard_points.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {/* 1-Click Fast-Track Close CTA */}
                {isAdvisor && onFastTrackProposal ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[#5B6172]">
                      Pre-fills Customize &amp; Send Proposal Modal with GL27 compliance framing.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onFastTrackProposal({
                          title: scan.manulife_additive_option.title,
                          coverNote: `Hi ${extractFirstName(clientName)}, following our side-by-side check of your existing protection schedule, I have prepared a clean additive Manulife option so you keep your original policy intact while closing the key coverage gaps we spotted.`,
                          gl27Mode: scan.manulife_additive_option.gl27Mode,
                          actions: [
                            {
                              actionType: scan.manulife_additive_option.recommendedActionType,
                              description: scan.manulife_additive_option.description,
                              amountHkd: scan.manulife_additive_option.indicativeAmountHkd,
                            },
                          ],
                        })
                      }
                      className="min-h-[42px] px-4 py-2 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-semibold cursor-pointer"
                    >
                      Customize &amp; Send Comparison Proposal →
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

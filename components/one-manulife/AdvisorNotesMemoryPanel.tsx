'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { DemoSurface } from '@/lib/types/one-manulife';
import { formatAsOf } from '@/lib/types/one-manulife';
import { extractFirstName } from '@/lib/format';
import {
  repairCurrencyArtifacts,
  structureRawShorthandDeterministic,
  type AdvisorCrmNote,
  type AdvisorNoteCategory,
  type AdvisorNotePillarTag,
} from '@/lib/guardrails/advisorNotesGuard';
import { emitCaseSync } from './EpistemicPrimitives';
import { logDemoEvent } from '@/lib/telemetry/demoTelemetry';

interface AdvisorNotesMemoryPanelProps {
  clientId: string;
  clientName: string;
  surface: DemoSurface;
  failSafeMode?: boolean;
  onNotesMutated?: (activeMemoryCount: number) => Promise<void> | void;
}

const CATEGORIES: AdvisorNoteCategory[] = [
  'Meeting Summary',
  'Life Goal',
  'Preference',
  'Objection',
  'Follow-Up',
];

const PILLAR_TAGS: Array<{ id: AdvisorNotePillarTag; label: string }> = [
  { id: 'all', label: 'All Consented Pillars' },
  { id: 'life', label: 'Life & Protection' },
  { id: 'ilp', label: 'ILP' },
  { id: 'mpf', label: 'Retirement (MPF/TVC)' },
  { id: 'investment', label: 'Investments (iFUNDS)' },
];

const CHANNELS = ['F2F Meeting', 'Telephone', 'Video Call', 'WhatsApp Summary'];

function countActiveAiNotes(rows: AdvisorCrmNote[]): number {
  return rows.filter(
    (n) => n.include_in_ai_memory !== false && !n.contains_health_redaction_flag
  ).length;
}

export function AdvisorNotesMemoryPanel({
  clientId,
  clientName,
  surface,
  failSafeMode = false,
  onNotesMutated,
}: AdvisorNotesMemoryPanelProps) {
  const [notes, setNotes] = useState<AdvisorCrmNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [draftText, setDraftText] = useState('');
  const [showAdvancedTags, setShowAdvancedTags] = useState(false);
  const [manualTagsEdited, setManualTagsEdited] = useState(false);
  const [category, setCategory] = useState<AdvisorNoteCategory>('Meeting Summary');
  const [pillarTag, setPillarTag] = useState<AdvisorNotePillarTag>('all');
  const [channel, setChannel] = useState('F2F Meeting');
  const [includeInAiMemory, setIncludeInAiMemory] = useState(true);
  const [structuredBullets, setStructuredBullets] = useState<string[]>([]);
  const [structuring, setStructuring] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyNoteId, setBusyNoteId] = useState<string | null>(null);
  const [phiWarning, setPhiWarning] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);

  const loadNotes = useCallback(async (): Promise<AdvisorCrmNote[]> => {
    if (surface !== 'advisor') return [];
    setLoading(true);
    try {
      const res = await fetch(`/api/crm-notes?clientId=${encodeURIComponent(clientId)}`, {
        headers: { 'x-demo-surface': 'advisor' },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Unable to load notes');
      const data = await res.json();
      const rows: AdvisorCrmNote[] = Array.isArray(data.notes) ? data.notes : [];
      setNotes(rows);
      return rows;
    } catch {
      setNotes([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [clientId, surface]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  // Hard Defense-in-Depth: Private Advisor Notes NEVER mount on Client or Co-Browse screens
  if (surface !== 'advisor') return null;

  const activeAiCount = countActiveAiNotes(notes);
  const firstName = extractFirstName(clientName);

  const demoShorthandChips = [
    {
      label: `Goal & Preference (${firstName})`,
      text: `met ${firstName.toLowerCase()}, aiming for imperial college london 2036 tuition, nervous about china equity volatility, open to HK$8,000/mo iFUNDS RSP with zero lock-in, prefers quick call Tue 3pm`,
    },
    {
      label: 'Income & De-Risk Preference',
      text: `spoke with ${firstName.toLowerCase()}, wants capital preservation and steady monthly income payout, concerned about late-career equity drawdowns, requested concise 1-page PDF comparison`,
    },
    {
      label: 'Check Medical Privacy Rule',
      text: `client mentioned Gleneagles Hospital MRI scan follow-up and L4-L5 diagnosis with HK$4,850 medical claim receipt`,
    },
  ];

  async function handleStructureShorthand() {
    if (!draftText.trim() || structuring) return;
    setStructuring(true);
    setPhiWarning(null);
    setStatusBanner(null);
    setStatusIsError(false);
    try {
      const res = await fetch('/api/crm-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({
          action: 'structure_shorthand',
          raw_text: draftText,
          failSafeMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Structuring failed');

      if (data.structured) {
        setDraftText(repairCurrencyArtifacts(data.structured.cleanedSummary || draftText));
        setCategory(data.structured.noteCategory || 'Meeting Summary');
        setPillarTag(data.structured.pillarTag || 'all');
        setManualTagsEdited(true);
        setStructuredBullets(
          Array.isArray(data.structured.structuredBullets)
            ? data.structured.structuredBullets.map((b: string) => repairCurrencyArtifacts(b))
            : []
        );
      }

      if (data.healthScan?.hasHealthPhi) {
        setPhiWarning(data.healthScan.warningMessage);
        setIncludeInAiMemory(false);
      } else {
        setStatusIsError(false);
        setStatusBanner(
          `Shorthand structured (${data.structured?.noteCategory || 'Summary'} · ${
            data.structured?.pillarTag || 'all'
          }) — click Save Note.`
        );
      }
    } catch {
      setStatusIsError(true);
      setStatusBanner('Could not structure shorthand right now.');
    } finally {
      setStructuring(false);
    }
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!draftText.trim() || saving) return;
    setSaving(true);
    setPhiWarning(null);
    setStatusBanner(null);
    setStatusIsError(false);
    try {
      // Zero-friction 1-box capture: auto-infer category & consent pillar tag if advisor didn't expand dropdowns
      const inferred = structureRawShorthandDeterministic(draftText.trim());
      const finalCategory = manualTagsEdited ? category : inferred.noteCategory;
      const finalPillarTag = manualTagsEdited ? pillarTag : inferred.pillarTag;
      const finalBullets =
        structuredBullets.length > 0 ? structuredBullets : inferred.structuredBullets;

      const res = await fetch('/api/crm-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({
          action: 'create',
          client_id: clientId,
          channel,
          summary: repairCurrencyArtifacts(draftText.trim()),
          note_category: finalCategory,
          pillar_tag: finalPillarTag,
          include_in_ai_memory: includeInAiMemory,
          structured_bullets: finalBullets.map((b) => repairCurrencyArtifacts(b)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');

      if (data.healthScan?.hasHealthPhi) {
        setPhiWarning(data.healthScan.warningMessage);
        logDemoEvent('advisor_note_phi_blocked', { matched: data.healthScan.matchedTerms }, clientId);
      } else {
        setStatusIsError(false);
        setStatusBanner(
          data.aiMemoryEnabled
            ? `Saved (${finalCategory} · ${finalPillarTag}) and included in prep notes — Reference, Conversation Guide & Proposal Cover Notes updated.`
            : `Saved privately (${finalCategory}, excluded from prep notes).`
        );
        logDemoEvent(
          'advisor_note_saved',
          { category: finalCategory, pillarTag: finalPillarTag, aiMemory: data.aiMemoryEnabled },
          clientId
        );
      }

      setDraftText('');
      setStructuredBullets([]);
      setManualTagsEdited(false);
      setIncludeInAiMemory(true);
      const updatedRows = await loadNotes();
      emitCaseSync(clientId, 'advisor_note_updated');
      await onNotesMutated?.(countActiveAiNotes(updatedRows));
    } catch {
      setStatusIsError(true);
      setStatusBanner('Unable to save advisor note right now.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAiMemory(note: AdvisorCrmNote) {
    if (!note.id) return;
    const nextVal = !(note.include_in_ai_memory !== false);
    setBusyNoteId(note.id);
    setPhiWarning(null);
    setStatusBanner(null);
    setStatusIsError(false);
    try {
      const res = await fetch('/api/crm-notes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-demo-surface': 'advisor' },
        body: JSON.stringify({ id: note.id, include_in_ai_memory: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.healthPhiBlocked) {
          setPhiWarning(data.error);
          return;
        }
        throw new Error(data.error || 'Toggle failed');
      }
      const updatedRows = await loadNotes();
      emitCaseSync(clientId, 'advisor_note_memory_toggled');
      await onNotesMutated?.(countActiveAiNotes(updatedRows));
    } catch {
      setStatusIsError(true);
      setStatusBanner('Unable to update prep-note inclusion right now.');
    } finally {
      setBusyNoteId(null);
    }
  }

  async function handleDeleteNote(id?: string) {
    if (!id) return;
    setBusyNoteId(id);
    setStatusBanner(null);
    setStatusIsError(false);
    try {
      const res = await fetch(`/api/crm-notes?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-demo-surface': 'advisor' },
      });
      if (!res.ok) throw new Error('Delete failed');
      const updatedRows = await loadNotes();
      emitCaseSync(clientId, 'advisor_note_deleted');
      await onNotesMutated?.(countActiveAiNotes(updatedRows));
    } catch {
      setStatusIsError(true);
      setStatusBanner('Unable to delete advisor note right now.');
    } finally {
      setBusyNoteId(null);
    }
  }

  return (
    <section
      aria-label="Private Advisor Meeting Notes"
      className="bg-white border border-[#E2E6EA] border-t-4 border-t-[#282B3E] p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 bg-[#282B3E] text-[#06C7BA]">
              PRIVATE ADVISOR NOTES
            </span>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-[#E9F7F0] text-[#007A40] border border-[#BFE8D3] tabular-nums">
              {activeAiCount} Included in Prep
            </span>
          </div>
          <h3 className="text-base font-bold text-[#282B3E] mt-1">
            Client Meeting Notes — {clientName}
          </h3>
          <p className="text-xs text-[#5B6172] mt-0.5">
            Type one quick sentence after a call — tags are auto-detected, medical details are automatically restricted, and
            private notes never appear on Client Portal or Presentation Mode.
          </p>
        </div>
      </div>

      {/* Quick Shorthand Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B6172] mr-1">
          Sample notes:
        </span>
        {demoShorthandChips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => {
              setDraftText(chip.text);
              setStructuredBullets([]);
              setManualTagsEdited(false);
              setPhiWarning(null);
              setStatusBanner(null);
            }}
            className="min-h-[30px] px-2.5 py-1 text-[11px] font-semibold bg-[#F5F7F8] hover:bg-[#E9F7F0] border border-[#D4DAE2] hover:border-[#00A758] text-[#282B3E] cursor-pointer"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Streamlined 1-Box Note Composer (Zero CRM Homework) */}
      <form onSubmit={handleSaveNote} className="bg-[#FAFBFD] border border-[#E2E6EA] p-3.5 space-y-3">
        <div>
          <label htmlFor="advisor-note-input" className="sr-only">
            New Discussion Note or Raw Meeting Shorthand
          </label>
          <textarea
            id="advisor-note-input"
            rows={3}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Jot a quick post-call note in EN / 繁體 / 粵語 (e.g., son aiming Imperial 2036, nervous on China swings, call Tue 3pm)..."
            className="w-full border border-[#E2E6EA] bg-white p-3 text-xs text-[#1E202B] leading-relaxed focus:outline-none focus:border-[#00A758]"
          />
        </div>

        {structuredBullets.length > 0 ? (
          <div className="p-2.5 bg-white border border-[#BFE8D3] text-xs space-y-1">
            <div className="text-[10px] font-bold uppercase text-[#007A40]">Structured Key Takeaways:</div>
            <ul className="list-disc pl-4 space-y-0.5 text-[#1E202B]">
              {structuredBullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Primary Single-Row Action Bar + Collapsible Auto-Tag Disclosure */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowAdvancedTags((v) => !v)}
            aria-expanded={showAdvancedTags}
            className="text-[11px] font-semibold text-[#5B6172] hover:text-[#282B3E] cursor-pointer"
          >
            {showAdvancedTags
              ? 'Hide tag options ▲'
              : `Auto-tag & options (${manualTagsEdited ? `${category} · ${pillarTag}` : 'Auto-detect'} · Prep ${includeInAiMemory ? 'ON' : 'OFF'}) ▼`}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!draftText.trim() || structuring}
              onClick={handleStructureShorthand}
              className="min-h-[38px] px-3 py-1.5 border border-[#282B3E] bg-white hover:bg-[#282B3E] hover:text-white disabled:opacity-50 text-[#282B3E] text-xs font-semibold transition-colors cursor-pointer"
            >
              {structuring ? 'Organizing...' : 'Organize Note'}
            </button>

            <button
              type="submit"
              disabled={!draftText.trim() || saving}
              className="min-h-[38px] px-4 py-1.5 bg-[#00A758] hover:bg-[#008F4B] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Note'}
            </button>
          </div>
        </div>

        {/* Optional Metadata Override Drawer (Collapsed by Default) */}
        {showAdvancedTags ? (
          <div className="pt-3 border-t border-[#E2E6EA] space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="note-category" className="block text-[10px] uppercase font-bold text-[#5B6172] mb-1">
                  Note Category
                </label>
                <select
                  id="note-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value as AdvisorNoteCategory);
                    setManualTagsEdited(true);
                  }}
                  className="w-full min-h-[36px] border border-[#E2E6EA] bg-white px-2.5 py-1 text-xs font-semibold text-[#282B3E]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="note-pillar" className="block text-[10px] uppercase font-bold text-[#5B6172] mb-1">
                  Consent Pillar Tag
                </label>
                <select
                  id="note-pillar"
                  value={pillarTag}
                  onChange={(e) => {
                    setPillarTag(e.target.value as AdvisorNotePillarTag);
                    setManualTagsEdited(true);
                  }}
                  className="w-full min-h-[36px] border border-[#E2E6EA] bg-white px-2.5 py-1 text-xs font-semibold text-[#282B3E]"
                >
                  {PILLAR_TAGS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="note-channel" className="block text-[10px] uppercase font-bold text-[#5B6172] mb-1">
                  Channel
                </label>
                <select
                  id="note-channel"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full min-h-[36px] border border-[#E2E6EA] bg-white px-2.5 py-1 text-xs font-semibold text-[#282B3E]"
                >
                  {CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#282B3E] cursor-pointer">
              <input
                type="checkbox"
                checked={includeInAiMemory}
                onChange={(e) => setIncludeInAiMemory(e.target.checked)}
                className="w-4 h-4 accent-[#00A758]"
              />
              <span>Include in call prep notes (cited as Advisor Note — never shared with client)</span>
            </label>
          </div>
        ) : null}
      </form>

      {/* Alerts */}
      {phiWarning ? (
        <div
          role="alert"
          className="p-3.5 bg-[#FFF2F0] border border-[#EC6453] border-l-4 border-l-[#C63D2F] text-xs text-[#6E1E15] font-medium"
        >
          <strong>Health Privacy Protection:</strong> {phiWarning}
        </div>
      ) : null}

      {statusBanner ? (
        <div
          role={statusIsError ? 'alert' : 'status'}
          className={`p-3 border border-l-4 text-xs font-semibold ${
            statusIsError
              ? 'bg-[#FFF3F1] border-[#F5C2BB] border-l-[#EC6453] text-[#C63D2F]'
              : 'bg-[#E9F7F0] border-[#BFE8D3] border-l-[#00A758] text-[#007A40]'
          }`}
        >
          {statusBanner}
        </div>
      ) : null}

      {/* Saved Persistent Notes List */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#282B3E]">
          Saved Discussion Notes ({notes.length})
        </div>

        {loading ? (
          <p className="text-xs text-[#5B6172]">Loading advisor notes...</p>
        ) : notes.length === 0 ? (
          <p className="text-xs text-[#5B6172]">
            No advisor notes saved yet for {clientName}. Jot a quick note above to personalize your Reference &amp; Conversation Guide.
          </p>
        ) : (
          <div className="space-y-2.5">
            {notes.map((n) => {
              const phiLocked = Boolean(n.contains_health_redaction_flag);
              const aiOn = !phiLocked && n.include_in_ai_memory !== false;
              const isBusy = busyNoteId === n.id;

              return (
                <div
                  key={n.id || n.summary}
                  className={`p-3.5 border text-xs space-y-2 ${
                    phiLocked
                      ? 'bg-[#FFF2F0]/50 border-[#EC6453] border-l-4 border-l-[#C63D2F]'
                      : aiOn
                      ? 'bg-[#FAFBFD] border-[#E2E6EA] border-l-4 border-l-[#00A758]'
                      : 'bg-[#F5F7F8] border-[#E2E6EA] border-l-4 border-l-[#9CA3AF]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 bg-[#282B3E] text-white text-[10px] font-bold uppercase">
                        {n.note_category || 'Meeting Summary'}
                      </span>
                      <span className="px-2 py-0.5 bg-white border border-[#D4DAE2] text-[#5B6172] text-[10px] font-semibold uppercase">
                        Pillar: {n.pillar_tag || 'all'}
                      </span>
                      <span className="text-[11px] text-[#5B6172]">
                        {n.channel} · {formatAsOf(n.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {phiLocked ? (
                        <span className="px-2 py-0.5 bg-[#C63D2F] text-white text-[10px] font-bold uppercase">
                          🔒 Medical detail restricted
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleAiMemory(n)}
                          className={`min-h-[30px] px-2.5 py-0.5 text-[10px] font-bold uppercase border cursor-pointer ${
                            aiOn
                              ? 'bg-[#E9F7F0] text-[#007A40] border-[#00A758]'
                              : 'bg-white text-[#5B6172] border-[#D4DAE2]'
                          }`}
                        >
                          {isBusy ? '…' : aiOn ? 'Include in Prep: ON' : 'Include in Prep: OFF'}
                        </button>
                      )}

                      {n.is_seed_data === false && n.id ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteNote(n.id)}
                          aria-label="Delete advisor note"
                          className="text-[11px] font-semibold text-[#C63D2F] hover:underline px-1 cursor-pointer"
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <p className="text-[#1E202B] leading-relaxed">
                    {repairCurrencyArtifacts(n.summary)}
                  </p>

                  {Array.isArray(n.structured_bullets) && n.structured_bullets.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[#5B6172]">
                      {n.structured_bullets.map((b, i) => (
                        <li key={i}>{repairCurrencyArtifacts(b)}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

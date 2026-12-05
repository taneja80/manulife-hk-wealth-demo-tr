import { NextRequest, NextResponse } from 'next/server';
import {
  enforceAiRateLimit,
  requireDemoMutationAccess,
  resolveDemoSurface,
} from '@/lib/demo-auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  detectHealthPhiInNote,
  repairCurrencyArtifacts,
  structureRawShorthandDeterministic,
  type AdvisorNoteCategory,
  type AdvisorNotePillarTag,
} from '@/lib/guardrails/advisorNotesGuard';
import { generateGroundedVertexText } from '@/lib/ai/vertexText';

export const dynamic = 'force-dynamic';

async function assertAdvisorAccess(request: NextRequest): Promise<NextResponse | null> {
  const authBlock = await requireDemoMutationAccess(request);
  if (authBlock) return authBlock;
  const surface = await resolveDemoSurface(request);
  if (surface !== 'advisor') {
    return NextResponse.json(
      {
        error:
          'Forbidden: Advisor discussion notes are strictly private to the Advisor workspace and never accessible on Client or Co-Browse surfaces.',
      },
      { status: 403 }
    );
  }
  return null;
}

export async function GET(request: NextRequest) {
  const blocked = await assertAdvisorAccess(request);
  if (blocked) return blocked;

  try {
    const clientId = request.nextUrl.searchParams.get('clientId');
    if (!clientId) {
      return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('crm_notes')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) throw error;

    const notes = (data || []).map((n) => {
      const scan = detectHealthPhiInNote(
        `${n.summary || ''} ${Array.isArray(n.structured_bullets) ? n.structured_bullets.join(' ') : ''}`
      );
      const phiFlag = Boolean(n.contains_health_redaction_flag || scan.hasHealthPhi);
      return {
        ...n,
        contains_health_redaction_flag: phiFlag,
        include_in_ai_memory: phiFlag ? false : n.include_in_ai_memory !== false,
      };
    });

    return NextResponse.json({
      notes,
      activeAiMemoryCount: notes.filter((n) => n.include_in_ai_memory).length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to fetch advisor notes';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const blocked = await assertAdvisorAccess(request);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const {
      action = 'create',
      client_id,
      raw_text,
      summary,
      channel = 'F2F Meeting',
      note_category = 'Meeting Summary',
      pillar_tag = 'all',
      include_in_ai_memory = true,
      structured_bullets = [],
      failSafeMode = false,
    } = body as {
      action?: 'create' | 'structure_shorthand';
      client_id?: string;
      raw_text?: string;
      summary?: string;
      channel?: string;
      note_category?: AdvisorNoteCategory;
      pillar_tag?: AdvisorNotePillarTag;
      include_in_ai_memory?: boolean;
      structured_bullets?: string[];
      failSafeMode?: boolean;
    };

    // MODE 1: Clean & Structure Raw Shorthand via Vertex AI (with deterministic fallback)
    if (action === 'structure_shorthand') {
      const inputText = String(raw_text || summary || '').trim();
      if (!inputText) {
        return NextResponse.json({ error: 'raw_text is required' }, { status: 400 });
      }

      const healthScan = detectHealthPhiInNote(inputText);
      const deterministicFallback = structureRawShorthandDeterministic(inputText);

      // Never transmit detected medical PHI to Vertex AI — return deterministic structure + warning
      if (healthScan.hasHealthPhi) {
        return NextResponse.json({
          structured: deterministicFallback,
          healthScan,
          mode: 'phi_guardrail_local',
        });
      }

      const rateLimited = enforceAiRateLimit(request);
      if (rateLimited) return rateLimited;

      const systemInstruction = `You are a Hong Kong Wealth Advisory CRM assistant. Clean and structure raw advisor meeting shorthand into concise JSON.
RULES:
1. Return ONLY valid JSON with exact keys: cleanedSummary (string, 1-2 crisp sentences), noteCategory ("Meeting Summary"|"Life Goal"|"Preference"|"Objection"|"Follow-Up"), pillarTag ("all"|"life"|"ilp"|"mpf"|"investment"), structuredBullets (array of 2-4 short factual bullets).
2. Preserve exact client numbers, target universities, dates, and call times mentioned by the advisor.
3. Never invent facts or retail-banking references.`;

      const aiRes = await generateGroundedVertexText({
        systemInstruction,
        userPrompt: `RAW ADVISOR SHORTHAND:\n${inputText}`,
        fallbackText: JSON.stringify(deterministicFallback),
        failSafeMode,
        temperature: 0.15,
      });

      let structured = deterministicFallback;
      let mode = aiRes.mode;
      if (aiRes.mode === 'live_vertex_ai') {
        try {
          const cleanedJson = aiRes.text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
          const parsed = JSON.parse(cleanedJson);
          if (parsed.cleanedSummary && Array.isArray(parsed.structuredBullets)) {
            structured = {
              cleanedSummary: repairCurrencyArtifacts(String(parsed.cleanedSummary)),
              noteCategory: parsed.noteCategory || deterministicFallback.noteCategory,
              pillarTag:
                ['all', 'life', 'ilp', 'mpf', 'investment'].includes(parsed.pillarTag)
                  ? parsed.pillarTag
                  : deterministicFallback.pillarTag,
              structuredBullets: parsed.structuredBullets
                .slice(0, 5)
                .map((b: unknown) => repairCurrencyArtifacts(String(b))),
            };
          } else {
            mode = 'auto_recovered_fallback';
          }
        } catch {
          mode = 'auto_recovered_fallback';
        }
      }

      return NextResponse.json({
        structured,
        healthScan,
        mode,
      });
    }

    // MODE 2: Persist Advisor Discussion Note to Supabase
    const textToSave = repairCurrencyArtifacts(String(summary || raw_text || '').trim());
    if (!client_id || !textToSave) {
      return NextResponse.json({ error: 'client_id and summary are required' }, { status: 400 });
    }

    const safeBullets = Array.isArray(structured_bullets)
      ? structured_bullets.map((b) => repairCurrencyArtifacts(String(b)))
      : [];
    const combinedForScan = `${textToSave} ${safeBullets.join(' ')}`;
    const healthScan = detectHealthPhiInNote(combinedForScan);

    // Principle 9 hard enforcement: PHI-containing notes can NEVER enter AI memory
    const safeIncludeInAi = healthScan.hasHealthPhi ? false : Boolean(include_in_ai_memory);
    const safePillarTag: AdvisorNotePillarTag = ['all', 'life', 'ilp', 'mpf', 'investment'].includes(
      pillar_tag
    )
      ? pillar_tag
      : 'all';

    const supabase = getSupabaseAdmin();
    const { data: inserted, error } = await supabase
      .from('crm_notes')
      .insert({
        client_id,
        channel,
        summary: textToSave,
        note_category,
        pillar_tag: safePillarTag,
        include_in_ai_memory: safeIncludeInAi,
        contains_health_redaction_flag: healthScan.hasHealthPhi,
        structured_bullets: safeBullets,
        is_seed_data: false,
      })
      .select()
      .single();

    if (error) throw error;

    // IMPORTANT: Never write private advisor notes into client-visible case_timeline_events!
    return NextResponse.json({
      ok: true,
      note: inserted,
      healthScan,
      aiMemoryEnabled: safeIncludeInAi,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to save advisor note';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const blocked = await assertAdvisorAccess(request);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const { id, include_in_ai_memory } = body as {
      id: string;
      include_in_ai_memory: boolean;
    };

    if (!id || typeof include_in_ai_memory !== 'boolean') {
      return NextResponse.json(
        { error: 'id and boolean include_in_ai_memory are required' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchErr } = await supabase
      .from('crm_notes')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: 'Note not found' }, { status: 404 });
    }

    const scan = detectHealthPhiInNote(
      `${existing.summary || ''} ${
        Array.isArray(existing.structured_bullets) ? existing.structured_bullets.join(' ') : ''
      }`
    );

    if (include_in_ai_memory && (existing.contains_health_redaction_flag || scan.hasHealthPhi)) {
      return NextResponse.json(
        {
          ok: false,
          healthPhiBlocked: true,
          error:
            scan.warningMessage ||
            'Medical/health information detected — AI Memory cannot be enabled on this note.',
        },
        { status: 422 }
      );
    }

    const { data: updated, error: updateErr } = await supabase
      .from('crm_notes')
      .update({
        include_in_ai_memory,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateErr) throw updateErr;
    return NextResponse.json({ ok: true, note: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to update advisor note';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = await assertAdvisorAccess(request);
  if (blocked) return blocked;

  try {
    const id = request.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'id query parameter is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('crm_notes').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to delete advisor note';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

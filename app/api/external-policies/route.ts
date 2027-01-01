import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  SAMPLE_EXTERNAL_POLICIES,
  maskExternalPolicyForSurface,
  type ExternalPolicyRecord,
  type Gl27Mode,
} from '@/data/sample-external-policies';
import { apiErrorResponse, readJsonBody, verifyCaseBelongsToClient } from '@/lib/api-helpers';
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
  resolveClientUuid,
  resolveDemoSurface,
} from '@/lib/demo-auth';
import type { DemoSurface } from '@/lib/types/one-manulife';

export const dynamic = 'force-dynamic';

async function parseSurface(request: NextRequest): Promise<DemoSurface> {
  return resolveDemoSurface(request);
}

function normalizeDbScanRow(row: Record<string, unknown>): ExternalPolicyRecord {
  const payload = (row.extracted_payload || row.extracted_terms || {}) as Record<string, unknown>;
  const insurerHint = String(
    payload.insurer_name_internal ||
      payload.insurerName ||
      row.provider_name ||
      row.insurer_name ||
      ''
  );
  const presetMatch =
    SAMPLE_EXTERNAL_POLICIES.find((p) =>
      insurerHint.toLowerCase().includes(p.insurer_name_internal.split(' ')[0].toLowerCase())
    ) || SAMPLE_EXTERNAL_POLICIES[0];
  const insurerName = insurerHint || presetMatch.insurer_name_internal;
  const gaps = Array.isArray(payload.key_gaps)
    ? (payload.key_gaps as string[])
    : Array.isArray(payload.keyGaps)
      ? (payload.keyGaps as string[])
      : presetMatch.key_gaps;
  const additive = (payload.manulife_additive_option ||
    presetMatch.manulife_additive_option) as ExternalPolicyRecord['manulife_additive_option'];
  const battlecards = Array.isArray(payload.internal_battlecard_points)
    ? (payload.internal_battlecard_points as string[])
    : presetMatch.internal_battlecard_points;
  const termsSum = Number(payload.sumAssuredHkd || payload.sum_assured_hkd || 0);
  const termsPremium = Number(payload.annualPremiumHkd || payload.annual_premium_hkd || 0);

  return {
    id: String(row.id),
    client_id: row.client_id ? String(row.client_id) : undefined,
    insurer_name_internal: insurerName,
    policy_category: String(
      row.policy_type || row.policy_category || payload.policy_category || 'Life & Protection'
    ),
    plan_name: String(
      row.plan_name ||
        payload.plan_name ||
        payload.planName ||
        'Uploaded External Policy Schedule'
    ),
    sum_assured_hkd: Number(row.sum_assured_hkd || termsSum || presetMatch.sum_assured_hkd),
    annual_premium_hkd: Number(
      row.annual_premium_hkd || termsPremium || presetMatch.annual_premium_hkd
    ),
    key_gaps: gaps,
    manulife_additive_option: additive,
    internal_battlecard_points: battlecards,
    uploaded_at: String(row.created_at || new Date().toISOString()),
  };
}

export async function GET(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;
    const surface = await parseSurface(request);
    const rawClientId = request.nextUrl.searchParams.get('clientId');
    if (!rawClientId) {
      return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
    }
    const clientId = resolveClientUuid(rawClientId);
    const session = await getDemoSession(request);
    const localBypass = localPinBypassEnabled(request);
    if (!isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-client external policy access denied' },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('external_policy_scans')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ scans: [], warning: error.message });
    }

    const scans = (data || []).map((row) =>
      maskExternalPolicyForSurface(normalizeDbScanRow(row as Record<string, unknown>), surface)
    );

    return NextResponse.json({
      surface,
      scans,
      presets: SAMPLE_EXTERNAL_POLICIES.map((p, index) => ({
        id: surface === 'advisor' ? p.id : `preset-external-${index + 1}`,
        label:
          surface === 'advisor'
            ? `${p.insurer_name_internal} — ${p.plan_name}`
            : p.plan_name.replace(/\b(AIA|Prudential|Sun Life|AXA|FWD)\b/gi, 'External'),
        category: p.policy_category,
        // Keep the real preset id server-side only for POST matching when surface is advisor.
        // On client/co_browse the opaque id maps back via index in POST.
      })),
    });
  } catch (err) {
    return apiErrorResponse(err, 'Unable to fetch external policies');
  }
}

export async function POST(request: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(request);
    if (authBlock) return authBlock;
    const surface = await parseSurface(request);
    const parsed = await readJsonBody<{
      client_id?: string;
      case_id?: string | null;
      preset_id?: string;
      file_name?: string;
      insurer_name_internal?: string;
      policy_category?: string;
      plan_name?: string;
      sum_assured_hkd?: number;
      annual_premium_hkd?: number;
      gl27_mode?: Gl27Mode;
    }>(request);
    if (!parsed.ok) return parsed.response;
    const {
      client_id: rawClientId,
      case_id,
      preset_id,
      file_name,
      insurer_name_internal,
      policy_category,
      plan_name,
      sum_assured_hkd,
      annual_premium_hkd,
      gl27_mode,
    } = parsed.data;

    if (!rawClientId) {
      return NextResponse.json({ error: 'client_id is required' }, { status: 400 });
    }
    const client_id = resolveClientUuid(rawClientId);

    const session = await getDemoSession(request);
    const localBypass = localPinBypassEnabled(request);
    if (!isClientAuthorizedForId(session, client_id, localBypass)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-client external policy scan denied' },
        { status: 403 }
      );
    }

    const opaqueMatch = typeof preset_id === 'string' ? preset_id.match(/^preset-external-(\d+)$/) : null;
    const opaqueIndex = opaqueMatch ? Number(opaqueMatch[1]) - 1 : -1;
    const matchedPreset =
      SAMPLE_EXTERNAL_POLICIES.find((p) => p.id === preset_id) ||
      (opaqueIndex >= 0 && opaqueIndex < SAMPLE_EXTERNAL_POLICIES.length
        ? SAMPLE_EXTERNAL_POLICIES[opaqueIndex]
        : undefined) ||
      SAMPLE_EXTERNAL_POLICIES[0];

    const record: ExternalPolicyRecord = {
      id: `scan-${Date.now()}`,
      client_id,
      insurer_name_internal:
        insurer_name_internal?.trim() || matchedPreset.insurer_name_internal,
      policy_category: policy_category?.trim() || matchedPreset.policy_category,
      plan_name:
        plan_name?.trim() ||
        (file_name ? `${matchedPreset.plan_name} (${file_name})` : matchedPreset.plan_name),
      sum_assured_hkd: Number(sum_assured_hkd || matchedPreset.sum_assured_hkd),
      annual_premium_hkd: Number(annual_premium_hkd || matchedPreset.annual_premium_hkd),
      key_gaps: matchedPreset.key_gaps,
      manulife_additive_option: {
        ...matchedPreset.manulife_additive_option,
        gl27Mode: gl27_mode || matchedPreset.manulife_additive_option.gl27Mode,
      },
      internal_battlecard_points: matchedPreset.internal_battlecard_points,
      uploaded_at: new Date().toISOString(),
    };

    const supabase = getSupabaseAdmin();
    const normalizedCaseId = typeof case_id === 'string' ? case_id.trim() : '';
    if (normalizedCaseId) {
      const caseBlock = await verifyCaseBelongsToClient(supabase, normalizedCaseId, client_id);
      if (caseBlock) return caseBlock;
    }

    // Persist against live schema.sql shape (file_name / insurer_name / extracted_terms).
    const insertPayload = {
      client_id,
      file_name: file_name || `${record.plan_name.replace(/\s+/g, '-')}.pdf`,
      insurer_name: record.insurer_name_internal,
      policy_category: record.policy_category,
      extracted_terms: {
        insurerName: record.insurer_name_internal,
        planName: record.plan_name,
        sumAssuredHkd: record.sum_assured_hkd,
        annualPremiumHkd: record.annual_premium_hkd,
        keyGaps: record.key_gaps,
        insurer_name_internal: record.insurer_name_internal,
        policy_category: record.policy_category,
        plan_name: record.plan_name,
        key_gaps: record.key_gaps,
        manulife_additive_option: record.manulife_additive_option,
        internal_battlecard_points: record.internal_battlecard_points,
      },
      deterministic_gaps: {
        hkBenchmarkLabel: 'Manulife illustrative Protection 360° benchmark',
        hkBenchmarkAmountHkd: Math.round(record.sum_assured_hkd * 1.35),
        existingEffectiveCoverHkd: record.sum_assured_hkd,
        estimatedOutOfPocketGapHkd: Math.max(0, Math.round(record.sum_assured_hkd * 0.35)),
        severity: 'Moderate',
        recommendedManulifeSolution: record.manulife_additive_option.title,
        keyFindings: record.key_gaps,
      },
      source_confidence: 'High',
      is_seed_data: false,
    };

    const { data: inserted, error: insertErr } = await supabase
      .from('external_policy_scans')
      .insert(insertPayload)
      .select()
      .single();

    if (insertErr) {
      // Fallback safely without breaking the demo if optional columns differ
      return NextResponse.json({
        ok: true,
        persisted: false,
        warning: insertErr.message,
        scan: maskExternalPolicyForSurface(record, surface),
      });
    }

    // Log privacy-safe event on shared timeline (never naming competitor in client-visible timeline)
    await supabase.from('case_timeline_events').insert({
      case_id: normalizedCaseId || null,
      client_id,
      pillar: 'life',
      actor_role: surface === 'advisor' ? 'Advisor' : 'Client',
      event_type: 'external_policy_uploaded',
      title: `External Policy X-Ray completed: ${record.policy_category} analyzed for side-by-side gap comparison`,
      status_badge: 'Fact',
      source_system: 'One Manulife Policy X-Ray',
      next_actor: 'Advisor: Review side-by-side gaps & prepare GL27-compliant additive proposal',
      payload: { scanId: inserted.id, gl27Mode: record.manulife_additive_option.gl27Mode },
      is_seed_data: false,
    });

    return NextResponse.json({
      ok: true,
      persisted: true,
      scan: maskExternalPolicyForSurface(
        normalizeDbScanRow(inserted as Record<string, unknown>),
        surface
      ),
    });
  } catch (err) {
    return apiErrorResponse(err, 'External policy upload failed');
  }
}

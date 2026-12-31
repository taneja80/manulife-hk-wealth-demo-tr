import { NextRequest, NextResponse } from 'next/server';
import { deterministicUuid } from '@/data/ids';
import { apiErrorResponse, readJsonBody } from '@/lib/api-helpers';
import { appendCaseTimeline } from '@/lib/case-timeline';
import {
  getDemoSession,
  isClientAuthorizedForId,
  localPinBypassEnabled,
  requireDemoMutationAccess,
} from '@/lib/demo-auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req);
    if (authBlock) return authBlock;

    const clientId = req.nextUrl.searchParams.get('clientId');
    if (!clientId) {
      return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
    }

    const session = await getDemoSession(req);
    const localBypass = localPinBypassEnabled(req);
    if (!isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-client goals access denied' },
        { status: 403 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('goals')
      .select('*')
      .eq('client_id', clientId)
      .order('target_year', { ascending: true });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ goals: data || [] });
  } catch (error) {
    return apiErrorResponse(error, 'Unable to load goals');
  }
}

export async function POST(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req);
    if (authBlock) return authBlock;

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    const clientId = String(body.client_id || body.clientId || '');
    const title = String(body.title || '').trim();
    const targetAmount = Number(body.target_amount_hkd);
    const currentAllocated = Number(body.current_allocated_hkd ?? 0);
    const targetYear = Number(body.target_year);
    const monthlyContribution = Number(body.monthly_contribution_hkd ?? 0);

    if (
      !clientId ||
      !title ||
      !Number.isFinite(targetAmount) ||
      !Number.isFinite(targetYear)
    ) {
      return NextResponse.json(
        { error: 'client_id, title, target_amount_hkd, and target_year are required' },
        { status: 400 },
      );
    }
    if (targetYear < 2025 || targetYear > 2100) {
      return NextResponse.json(
        { error: 'target_year must be between 2025 and 2100' },
        { status: 400 },
      );
    }

    const session = await getDemoSession(req);
    const localBypass = localPinBypassEnabled(req);
    if (!isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-client goal creation denied' },
        { status: 403 },
      );
    }

    const supabase = getSupabaseAdmin();
    const row = {
      id: deterministicUuid(`goal:${clientId}:${title}:${Date.now()}`),
      client_id: clientId,
      title,
      target_amount_hkd: Math.max(10000, targetAmount),
      current_allocated_hkd: Math.max(0, Number.isFinite(currentAllocated) ? currentAllocated : 0),
      target_year: Math.round(targetYear),
      monthly_contribution_hkd: Math.max(
        0,
        Number.isFinite(monthlyContribution) ? monthlyContribution : 0,
      ),
    };

    const { data: goal, error } = await supabase
      .from('goals')
      .insert(row)
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const caseId = typeof body.case_id === 'string' ? body.case_id : undefined;
    const actorRole = String(body.actor_role || (session?.role === 'client' ? 'Client' : 'Advisor'));
    await appendCaseTimeline({
      case_id: caseId,
      client_id: clientId,
      pillar: 'all',
      actor_role: actorRole,
      event_type: 'goal_plan_created',
      title: `Added financial goal "${title}" (Target HK$${Math.round(row.target_amount_hkd).toLocaleString()} by ${row.target_year})`,
      status_badge: 'Illustration',
      source_system: 'One Manulife Goal Tracker',
      next_actor: 'Advisor & Client: Review funding allocation',
      payload: { goal_id: row.id },
    });

    return NextResponse.json({ goal }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, 'Unable to create goal');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authBlock = await requireDemoMutationAccess(req);
    if (authBlock) return authBlock;

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    const goalId = String(body.id || '');
    const clientId = String(body.client_id || body.clientId || '');
    if (!goalId || !clientId) {
      return NextResponse.json(
        { error: 'id and client_id are required' },
        { status: 400 },
      );
    }

    const session = await getDemoSession(req);
    const localBypass = localPinBypassEnabled(req);
    if (!isClientAuthorizedForId(session, clientId, localBypass)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-client goal update denied' },
        { status: 403 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: lookupError } = await supabase
      .from('goals')
      .select('*')
      .eq('id', goalId)
      .eq('client_id', clientId)
      .maybeSingle();
    if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });
    if (!existing) return NextResponse.json({ error: 'Goal not found' }, { status: 404 });

    const patch: Record<string, number> = {};
    if (body.target_amount_hkd !== undefined && Number.isFinite(Number(body.target_amount_hkd))) {
      patch.target_amount_hkd = Math.max(10000, Number(body.target_amount_hkd));
    }
    if (body.target_year !== undefined) {
      const parsedYear = Number(body.target_year);
      if (!Number.isFinite(parsedYear) || parsedYear < 2025 || parsedYear > 2100) {
        return NextResponse.json(
          { error: 'target_year must be between 2025 and 2100' },
          { status: 400 },
        );
      }
      patch.target_year = Math.round(parsedYear);
    }
    if (
      body.monthly_contribution_hkd !== undefined &&
      Number.isFinite(Number(body.monthly_contribution_hkd))
    ) {
      patch.monthly_contribution_hkd = Math.max(0, Number(body.monthly_contribution_hkd));
    }
    if (
      body.current_allocated_hkd !== undefined &&
      Number.isFinite(Number(body.current_allocated_hkd))
    ) {
      patch.current_allocated_hkd = Math.max(0, Number(body.current_allocated_hkd));
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'No valid goal fields provided' }, { status: 400 });
    }

    const { data: goal, error: updateError } = await supabase
      .from('goals')
      .update(patch)
      .eq('id', goalId)
      .eq('client_id', clientId)
      .select('*')
      .single();
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

    const caseId = typeof body.case_id === 'string' ? body.case_id : undefined;
    const actorRole = String(body.actor_role || (session?.role === 'client' ? 'Client' : 'Advisor'));
    await appendCaseTimeline({
      case_id: caseId,
      client_id: clientId,
      pillar: 'all',
      actor_role: actorRole,
      event_type: 'goal_plan_saved',
      title: `Saved goal plan assumptions for "${existing.title}" (not an executed order)`,
      status_badge: 'Illustration',
      source_system: 'One Manulife Goal Tracker',
      next_actor: 'Proposal & Client Approval required before execution',
      payload: { goal_id: goalId, patch },
    });

    return NextResponse.json({ goal });
  } catch (error) {
    return apiErrorResponse(error, 'Unable to update goal');
  }
}

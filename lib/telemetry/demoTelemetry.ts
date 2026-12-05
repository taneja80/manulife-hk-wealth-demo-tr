'use client';

const SESSION_KEY = 'one-manulife-demo-session-id';
const PREP_START_KEY = 'one-manulife-prep-start-ms';

export function getDemoSessionId(): string {
  if (typeof window === 'undefined') return 'server-session';
  try {
    let sid = window.sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      window.sessionStorage.setItem(SESSION_KEY, sid);
      window.sessionStorage.setItem(PREP_START_KEY, String(Date.now()));
    }
    return sid;
  } catch {
    return 'demo-ephemeral';
  }
}

export function getElapsedPrepSeconds(): number {
  if (typeof window === 'undefined') return 145;
  try {
    const startRaw = window.sessionStorage.getItem(PREP_START_KEY);
    if (!startRaw) {
      window.sessionStorage.setItem(PREP_START_KEY, String(Date.now()));
      return 12;
    }
    const elapsed = Math.max(1, Math.round((Date.now() - Number(startRaw)) / 1000));
    return elapsed;
  } catch {
    return 145;
  }
}

export function resetDemoPrepTimer() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PREP_START_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

export type DemoEventName =
  | 'stage_opened'
  | 'scene_selected'
  | 'facts_confirmed'
  | 'risk_profile_renewed'
  | 'life_event_reported'
  | 'advisor_note_saved'
  | 'advisor_note_phi_blocked'
  | 'proposal_published'
  | 'proposal_esigned'
  | 'rail_confirmed'
  | 'empf_handoff_logged'
  | 'consent_withdrawn'
  | 'consent_granted'
  | 'ai_copilot_queried'
  | 'ask_manulife_handoff'
  | 'health_claim_submitted'
  | 'scene12_opened'
  | 'batch_review_nudge';

export async function logDemoEvent(
  eventName: DemoEventName,
  metadata: Record<string, unknown> = {},
  clientId?: string | null
) {
  if (typeof window === 'undefined') return;
  try {
    const sessionId = getDemoSessionId();
    await fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sessionId,
        client_id: clientId || null,
        event_name: eventName,
        metadata: {
          ...metadata,
          elapsedPrepSeconds: getElapsedPrepSeconds(),
        },
      }),
    });
  } catch {
    // Telemetry is strictly non-blocking
  }
}

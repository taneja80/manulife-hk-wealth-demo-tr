import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveAdvisorReferenceNote } from '@/components/one-manulife/AdvisorCopilotDrawer';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Task 7: saveAdvisorReferenceNote (Review Focus #4)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts advisor-private notes to /api/crm-notes (never /api/timeline) with x-demo-surface: advisor', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, note: { id: 'note-1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const result = await saveAdvisorReferenceNote('client-123', 'Client requested balanced fee summary.');

    expect(result).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe('/api/crm-notes');
    expect(String(url)).not.toContain('/api/timeline');
    expect(init?.method).toBe('POST');
    const headers = init?.headers as Record<string, string>;
    expect(headers['x-demo-surface']).toBe('advisor');
    expect(headers['Content-Type']).toBe('application/json');
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.action).toBe('create');
    expect(body.client_id).toBe('client-123');
    expect(body.summary).toBe('Client requested balanced fee summary.');
    expect(body.include_in_ai_memory).toBe(false);
  });

  it('returns { ok: false, error } when /api/crm-notes responds with 500', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Database write failed' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const result = await saveAdvisorReferenceNote('client-123', 'Reviewed brief text.');

    expect(result.ok).toBe(false);
    expect(result.error).toBe('Database write failed');
  });

  it('returns { ok: false, error } when fetch rejects', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));

    const result = await saveAdvisorReferenceNote('client-123', 'Reviewed brief text.');

    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });
});

describe('Task 7: Static regressions for Advisor Workbench & Client Workspace', () => {
  it('removes underwater auto-tab hijack, Sparkles, and duplicate GoalsWorkspace from client-workspace.tsx', () => {
    const src = readRepoFile('components/client-workspace.tsx');
    expect(src).not.toContain('setOpenedDrawdown');
    expect(src).not.toContain('Sparkles');
    expect(src).not.toContain('modeLabel(');
    expect(src).toContain('ProtectionNeedsCalculatorCard');
    expect(src).toContain('id="advisor-mpf-consent-banner"');
    const goalsMatches = src.match(/<GoalsWorkspace\b/g) || [];
    expect(goalsMatches).toHaveLength(1);
  });

  it('disables CustomizeAndSendProposalModal submit after publish and replaces PLAN v copy', () => {
    const src = readRepoFile('components/one-manulife/CustomizeAndSendProposalModal.tsx');
    expect(src).toContain('Boolean(publishedProposalId)');
    expect(src).not.toContain('PLAN v{nextVersion}');
    expect(src).toMatch(/caseRes\.ok|patchRes\.ok|casesRes\.ok/);
  });

  it('resets AdvisorCopilotDrawer messages on clientId change and removes forced-AI/demo wording', () => {
    const src = readRepoFile('components/one-manulife/AdvisorCopilotDrawer.tsx');
    expect(src).toMatch(/useEffect\([\s\S]*?resetConversation\(\)[\s\S]*?\[clientId\]/);
    expect(src).toContain('function resetConversation()');
    expect(src).toMatch(/function resetConversation\(\) \{[\s\S]*?setMessages\(\[\]\)/);
    expect(src).toContain('function selectScope(');
    expect(src).toMatch(/function selectScope\([\s\S]*?resetConversation\(\)/);
    expect(src).toContain('replaceConversation: true');
    expect(src).toContain('feedRef');
    expect(src).not.toContain('/api/timeline');
    expect(src).not.toContain('Live Vertex AI');
    expect(src).not.toContain('16-client');
    expect(src).not.toContain('prove the server-side privacy wall live');
    expect(src).not.toContain('AI DRAFT');
    expect(src).not.toContain('Vertex AI');
    expect(src).toContain('20-client book');
    expect(src).toContain('saveAdvisorReferenceNote');
  });

  it('removes negative margins, duplicate queue drawer, and autopilot wording from advisor-dashboard.tsx', () => {
    const src = readRepoFile('components/advisor-dashboard.tsx');
    expect(src).not.toContain('-mx-7');
    expect(src).not.toContain('Long-tail autopilot');
    expect(src).not.toContain('DIGITAL LONG-TAIL');
    expect(src).toContain('Periodic Check-Ins');
    expect(src).toContain('PERIODIC CLIENT CHECK-INS');
    const drawerMatches = src.match(/<TodayActionQueueDrawer\b/g) || [];
    expect(drawerMatches).toHaveLength(1);
  });

  it('wires Task 6 carry-in buttons into AdvisorCompactHeader and AdvisorSettingsPopover', () => {
    const header = readRepoFile('components/one-manulife/AdvisorCompactHeader.tsx');
    const settings = readRepoFile('components/one-manulife/AdvisorSettingsPopover.tsx');
    expect(header).not.toContain('✦');
    expect(header).toContain('min-[1001px]:hidden');
    expect(header).toContain('onOpenSupport');
    expect(header).toContain('onSignOut');
    expect(settings).not.toContain('Live Vertex AI');
    expect(settings).not.toContain('gemini-3.8-flash');
    expect(settings).toContain('Live Advisory Assist');
    expect(settings).toMatch(/Pilot &(?:amp;)? Governance Summary/);
    expect(settings).toContain('Scene12ImpactModal');
  });

  it('purges banned forced-AI and demo-script copy across advisor subcomponents', () => {
    const drawer = readRepoFile('components/one-manulife/TodayActionQueueDrawer.tsx');
    const cases = readRepoFile('components/one-manulife/CasesHubView.tsx');
    const catalog = readRepoFile('components/one-manulife/HkFundCatalogPanel.tsx');
    const xray = readRepoFile('components/one-manulife/PolicyXRayWorkbench.tsx');
    const notes = readRepoFile('components/one-manulife/AdvisorNotesMemoryPanel.tsx');
    const pitch = readRepoFile('components/one-manulife/VerbatimTalkingPointsCard.tsx');
    const battlecards = readRepoFile('components/advisor-battlecards.tsx');
    const notifs = readRepoFile('components/one-manulife/AdvisorNotificationsPopover.tsx');

    expect(drawer).not.toContain('Always Be Closing');
    expect(cases).not.toContain('Ops recovery runbook active');
    expect(cases).not.toContain('authoritative settlement callback');
    expect(catalog).not.toContain('Synthetic Demo Reference Metrics');
    expect(catalog).toContain('Indicative HK Reference Figures');
    expect(catalog).toContain('onModelForClient');
    expect(xray).not.toContain('20-client book');
    expect(xray).toContain('${clients.length}-client book');
    expect(notes).not.toContain('Test PHI Auto-Blocker');
    expect(notes).not.toContain('AI Memory:');
    expect(notes).not.toContain('✨');
    expect(notes).not.toContain('PRIVATE ADVISOR MEMORY');
    expect(pitch).not.toContain('AI Call Pitch');
    expect(battlecards).not.toContain('Fail-safe response. No live model call.');
    expect(notifs).toContain('humanizeDisplayCopy');
    expect(notifs).toContain('CONSENT_UPDATED');
  });

  it('guards modal reset hazard, partial-failure error styling, formatters, and stale client-switch responses (Fix Round 1)', () => {
    const modal = readRepoFile('components/one-manulife/CustomizeAndSendProposalModal.tsx');
    expect(modal).toContain('wasOpenRef');
    expect(modal).toMatch(/useEffect\([\s\S]*?\[open, clientId\]/);
    expect(modal).not.toMatch(/\}, \[open, initialTitle, initialCoverNote, initialGl27Mode, initialActions\]\)/);
    expect(modal).toContain('statusIsError');
    expect(modal).toContain("role={statusIsError ? 'alert' : 'status'}");
    expect(modal).toContain('Proposal sent, but case version update failed — please refresh before resending.');

    const builder = readRepoFile('components/one-manulife/PortfolioBuilderAndComparator.tsx');
    expect(builder).toContain('proposalCreated');
    expect(builder).toContain('feedbackIsError');
    expect(builder).toContain("role={feedbackIsError ? 'alert' : 'status'}");
    expect(builder).toContain('Proposal sent, but case version update failed — please refresh before resending.');

    const cases = readRepoFile('components/one-manulife/CasesHubView.tsx');
    expect(cases).toContain('noticeIsError');
    expect(cases).toContain("role={noticeIsError ? 'alert' : 'status'}");

    const cockpit = readRepoFile('components/one-manulife/TodayIntelligenceCockpit.tsx');
    expect(cockpit).toContain('formatProcessingChannelName');
    const drawer = readRepoFile('components/one-manulife/TodayActionQueueDrawer.tsx');
    expect(drawer).toContain('humanizeDisplayCopy(c.priority.primaryTrigger)');
    expect(drawer).toContain('humanizeDisplayCopy(c.priority.secondaryReason)');

    const workspace = readRepoFile('components/client-workspace.tsx');
    expect(workspace).toContain('activeClientIdRef');
    expect(workspace).toContain('drawdownSeqRef');
    expect(workspace).toContain('translationSeqRef');
    expect(workspace).toContain('debriefSeqRef');

    const battlecards = readRepoFile('components/advisor-battlecards.tsx');
    expect(battlecards).toContain('activeClientIdRef');
    expect(battlecards).toContain('coachSeqRef');

    const copilot = readRepoFile('components/one-manulife/AdvisorCopilotDrawer.tsx');
    expect(copilot).toContain('activeClientIdRef');
    expect(copilot).toContain('querySeqRef');
  });
});

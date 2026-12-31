import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { portalToNavTab } from '@/components/client-portal';

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

describe('Task 8: Client Portal Navigation, Active States & Mobile Completeness', () => {
  it('maps primary portal tabs to themselves and returns null for ask, consent, and health (Review Focus #5)', () => {
    expect(portalToNavTab('home')).toBe('home');
    expect(portalToNavTab('wealth')).toBe('wealth');
    expect(portalToNavTab('goals')).toBe('goals');
    expect(portalToNavTab('activity')).toBe('activity');
    expect(portalToNavTab('ask')).toBeNull();
    expect(portalToNavTab('consent')).toBeNull();
    expect(portalToNavTab('health')).toBeNull();
  });

  it('allows ClientMobileBottomNav to accept null activeTab without marking Home active', () => {
    const src = readRepoFile('components/one-manulife/ClientMobileBottomNav.tsx');
    expect(src).toMatch(/activeTab:\s*ClientNavTab\s*\|\s*null/);
    expect(src).toContain('aria-current={active ? \'page\' : undefined}');
  });

  it('provides 1-tap mobile controls, currency sync, deduplicated Home cards, and clean nav in client-portal.tsx', () => {
    const src = readRepoFile('components/client-portal.tsx');
    expect(src).toMatch(/export\s+function\s+portalToNavTab/);
    expect(src).toContain('person?.preferred_currency');
    expect(src).not.toContain('demo.approved[proposal.id]');
    expect(src).toContain("proposal.rail_status !== 'Confirmed'");
    expect(src).toContain('onOpenPrivateHealthVault={() => goProfile(\'health\')}');
    expect(src).toContain('access_requested_at');
    expect(src).toContain('Explore Full Holdings &amp; Asset Mix');
    expect(src).not.toContain('✦');
    // Non-embed mobile top bar has Ask Manulife, Privacy & Health, and Display currency select
    expect(src).toMatch(/md:hidden[\s\S]*copy\.navClient\.ask[\s\S]*copy\.navClient\.privacyHealth/);
    // Duplicate HoldingsDrilldownPanel removed from Home section
    const homeStart = src.indexOf("portalTab === 'home'");
    const wealthStart = src.indexOf("portalTab === 'wealth'");
    expect(homeStart).toBeGreaterThan(-1);
    expect(wealthStart).toBeGreaterThan(homeStart);
    const homeSection = src.slice(homeStart, wealthStart);
    expect(homeSection).not.toContain('<HoldingsDrilldownPanel');
  });

  it('separates Life & Protection CTA from Private Health Vault CTA in ClientHomeSummaryCard', () => {
    const src = readRepoFile('components/one-manulife/ClientHomeSummaryCard.tsx');
    expect(src).toContain('onOpenPrivateHealthVault?: () => void');
    expect(src).not.toContain('Open Life Coverage &amp; Private Health Vault');
    expect(src).toContain('Open Life &amp; Protection →');
    expect(src).toContain('Private Health Vault 🔒 →');
  });
});

describe('Task 8: Static Regression Checks (Advisor-Only Callbacks, Masked Presets, Calm Client Copy)', () => {
  it('gates callback buttons strictly on surface === advisor, catches errors, and humanizes timeline entries', () => {
    const src = readRepoFile('components/one-manulife/ApprovalsAndRailsTimeline.tsx');
    expect(src).toMatch(/surface\s*===\s*'advisor'\s*&&\s*railState\s*===\s*'With Provider: Awaiting confirmation'/);
    const fnStart = src.indexOf('async function callRailCallback');
    const fnEnd = src.indexOf('\n  return (', fnStart);
    expect(fnStart).toBeGreaterThan(-1);
    expect(fnEnd).toBeGreaterThan(fnStart);
    const fnBody = src.slice(fnStart, fnEnd);
    expect(fnBody).toContain('catch');
    expect(fnBody).toContain('!res.ok');
    expect(src).toContain('formatProcessingChannelName(ev.source_system)');
    expect(src).toContain('humanizeDisplayCopy(ev.title)');
    expect(src).toContain('proposalsForSurface(proposals, surface)');
    expect(src).toContain("canClientEsignProposal(prop)");
  });

  it('removes SAMPLE_EXTERNAL_POLICIES and competitor names from ExternalPolicyXRayPanel client bundle', () => {
    const src = readRepoFile('components/one-manulife/ExternalPolicyXRayPanel.tsx');
    expect(src).not.toContain('SAMPLE_EXTERNAL_POLICIES');
    expect(src).not.toMatch(/\b(AIA|Prudential|Sun Life)\b/i);
    expect(src).toContain('data.presets');
    expect(src).not.toContain('5-Second Boardroom Demo');
    expect(src).toContain('Or load a sample HK policy schedule');
  });

  it('cleans internal labels, sparkles, and demo copy across Ask, Health, Consent, Retirement & Documents', () => {
    const ask = readRepoFile('components/one-manulife/AskManulifePanel.tsx');
    expect(ask).not.toContain('J8 Escalation');
    expect(ask).not.toContain('licensed-advice handoff boundary');
    expect(ask).not.toContain('Licensed Advisor Handoff (Zero Context Lost)');
    expect(ask).toContain('Connect with Your Licensed Advisor');
    expect(ask).toContain('feed.scrollTop = feed.scrollHeight');
    expect(ask).toContain('copy.askManulife.talkToAdvisor');
    const askRoute = readRepoFile('app/api/ai/ask-manulife/route.ts');
    expect(askRoute).toContain('HK_COPY[locale]?.askManulife.talkToAdvisor');
    expect(askRoute).toContain('預約同 Alex Cheung 通話（帶埋對話摘要）');
    expect(askRoute).toContain('預約與 Alex Cheung 通話（附對話摘要）');
    expect(askRoute).not.toContain('Talk to My Advisor');
    expect(askRoute).not.toContain('聯絡我嘅理財顧問');

    const health = readRepoFile('components/one-manulife/PrivateHealthVault.tsx');
    expect(health).not.toContain('(Demo)');

    const consent = readRepoFile('components/one-manulife/ConsentCentre.tsx');
    expect(consent).toContain('isConsentActive');
    expect(consent).not.toContain('1-TAP SETUP');
    expect(consent).not.toContain('Annual Review Smart Bundle');
    expect(consent).not.toContain('AI context updated immediately');
    expect(consent).toContain('QUICK SETUP');
    expect(consent).toContain('Annual Review Sharing');
    expect(consent).toContain('Sharing preferences updated immediately');

    const retirement = readRepoFile('components/one-manulife/RetirementReadinessCard.tsx');
    expect(retirement).not.toContain('we never fake a');
    expect(retirement).toContain('Status updates to Submitted only after Manulife Processing confirms receipt.');

    const docs = readRepoFile('components/one-manulife/ClientDocumentsVault.tsx');
    expect(docs).not.toContain('✦');
  });
});

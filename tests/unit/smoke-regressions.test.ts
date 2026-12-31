import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

describe('Smoke-test regressions', () => {
  it('keeps a presenter surface switch from being overwritten by the page being left', () => {
    const src = readRepoFile('components/app-shell.tsx');
    expect(src).toContain('surfaceSwitchRef.current = true');
    expect(src).toContain('if (surfaceSwitchRef.current)');
    expect(src).toMatch(/useEffect\(\(\) => \{\s*surfaceSwitchRef\.current = false\s*\}, \[path\]\)/);
  });

  it('restores an advisor presenter session before mounting stage iframes', () => {
    const src = readRepoFile('app/demo-stage/page.tsx');
    expect(src).toContain('ensurePresenterAdvisorSession');
    expect(src).toContain("JSON.stringify({ role: 'advisor' })");
    expect(src).toContain('sessionReady ?');
  });

  it('extends the goals chart domain so the target line stays visible', () => {
    const src = readRepoFile('components/one-manulife/GoalsWorkspace.tsx');
    expect(src).toContain('ifOverflow="extendDomain"');
  });

  it('shows a distinct login message for rate limiting', () => {
    const src = readRepoFile('app/login/page.tsx');
    expect(src).toContain('res.status === 429');
    expect(src).toContain('Too many authentication attempts');
  });

  it('updates the home consent strip as soon as a share succeeds', () => {
    const src = readRepoFile('components/one-manulife/InlineConsentStrip.tsx');
    expect(src).toContain('setOptimisticShared');
    expect(src).toContain('optimisticShared[pillar]');
  });
});

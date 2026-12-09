import { test, expect, type Page } from '@playwright/test';

const DEMO_PIN = process.env.DEMO_ACCESS_PIN || process.env.E2E_DEMO_PIN || '';

async function unlockIfNeeded(page: Page, targetPath: string) {
  await page.goto(targetPath, { waitUntil: 'domcontentloaded' });
  if (!page.url().includes('/login')) return;

  const pinInput = page.locator('input#pin');
  const submit = page.getByRole('button', { name: /Enter Executive Demo/i });
  await pinInput.waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const input = document.querySelector('input#pin') as HTMLInputElement | null;
    return Boolean(input && Object.keys(input).some((key) => key.startsWith('__react')));
  });
  await pinInput.fill('');
  await pinInput.type(DEMO_PIN, { delay: 20 });
  await expect(pinInput).toHaveValue(DEMO_PIN);
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth') && res.request().method() === 'POST', {
      timeout: 20_000,
    }),
    submit.click(),
  ]);
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 });
}

test.describe('PR 14: Plain-Language Copy & Visual Polish Verification', () => {
  test('1. /advisor uses plain HK advisory labels with zero Warm AI Handoff, deterministic, or Alex Chan copy', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor');
    await page.waitForLoadState('networkidle');

    const text = await page.locator('body').innerText();
    expect(text).toContain('Priority Client Queue');
    expect(text).not.toContain('Warm AI Handoff');
    expect(text.toLowerCase()).not.toContain('deterministic');
    expect(text).not.toContain('Alex Chan');
  });

  test('2. /advisor/clients/kelvin-wong displays human plan stage, Presentation Mode link & horizontal submission stepper', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor/clients/kelvin-wong');
    await page.waitForLoadState('networkidle');

    const text = await page.locator('body').innerText();
    expect(text).toContain('Presentation Mode');
    expect(text).not.toContain('Alex Chan');
    expect(text).toContain(
      'One workspace for case review, diagnostics, proposal tracking, and external policy compare.'
    );
    expect(text).not.toContain('Action-first cockpit');
    expect(text).not.toContain('case spine');
    expect(text).not.toContain('proposal rails');

    // Open Proposals & Tracking -> Submission & Tracking -> verify horizontal visual stepper
    await page.getByRole('button', { name: /Proposals & Rails|Proposals & Tracking/i }).click();
    await page.getByRole('button', { name: /Track & Execute|Submission & Tracking/i }).click();
    await expect(page.getByLabel('Proposal submission progress').first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test('3. /client displays calm humanized language with zero notional units, Alex Chan, or spec codes', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/client');
    await page.waitForLoadState('networkidle');

    const text = await page.locator('body').innerText();
    expect(text).toContain('Alex Cheung');
    expect(text).not.toContain('Alex Chan');
    expect(text.toLowerCase()).not.toContain('notional units');
    expect(text).not.toContain('JOURNEY J3');
  });
});

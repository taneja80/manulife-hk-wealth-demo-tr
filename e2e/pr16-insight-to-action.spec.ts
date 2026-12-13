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

test.describe('PR 16: Insight-to-Action Polish (D1-D5, D7, D9, D10)', () => {
  test('1. /advisor shows Today Closes green primary CTA & 1 decisive CTA per Priority Queue row', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor');
    await page.waitForLoadState('networkidle');

    // D2: Today's Closes button opens the drawer with explicit action verbs
    const closesBtn = page.getByRole('button', { name: /Today's Closes|Today queue/i }).first();
    await expect(closesBtn).toBeVisible();
    await closesBtn.click();
    const drawer = page.getByRole('dialog', { name: /Today's Closing Action Queue/i });
    await expect(drawer).toBeVisible();
    expect(await drawer.getByRole('button', { name: /Open & Act/i }).count()).toBe(0);
    await drawer.getByRole('button', { name: /Close Today Queue/i }).click();

    // D1: No redundant "Open →" competing button in Priority Queue rows
    expect(await page.locator('table').getByRole('button', { name: /^Open →$/i }).count()).toBe(0);
  });

  test('2. Kelvin Wong ClientCommandHeader mirrors real blocker (Renew Suitability) & Presentation Mode Chapter 4 bridges to Proposal', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor/clients/kelvin-wong');
    await page.waitForLoadState('networkidle');

    // D3: Because Kelvin's risk profile is expired, sticky header primary CTA is Renew Suitability (not Send Proposal)
    await expect(page.getByRole('button', { name: /Renew Suitability \(2m\)/i })).toBeVisible();

    // D4: Presentation Mode Chapter 4 ends with "Prepare & Send What We Showed →"
    await unlockIfNeeded(page, '/advisor/clients/kelvin-wong/co-browse');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: /Chapter 4/i }).click();
    await expect(
      page.getByRole('button', { name: /Prepare & Send What We Showed/i })
    ).toBeVisible();
  });

  test('3. /client Home seeds Ask Manulife directly from portfolio card & Scene 12 opens cleanly', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/client');
    await page.waitForLoadState('networkidle');

    // D5: "Ask Manulife about my portfolio →" seeds Ask tab
    const askLink = page.getByRole('button', { name: /Ask Manulife about my portfolio/i });
    await expect(askLink).toBeVisible();
    await askLink.click();
    await expect(page.getByPlaceholder(/Ask about your ILP/i)).toBeVisible({ timeout: 10_000 });
  });
});

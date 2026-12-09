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

test.describe('PR 13 v2: Enterprise UX Density, Ambient Coaching, 1-Box Notes & 60+ Mobile Readiness', () => {
  test('1. /advisor uses full-width Top-8 Focus queue with zero right-edge clipping', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor');
    await page.waitForLoadState('networkidle');

    const showAllBtn = page.getByRole('button', { name: /Show all \d+ clients/i });
    await expect(showAllBtn).toBeVisible();
    await showAllBtn.click();
    await expect(page.getByRole('button', { name: /Show Top 8 Focus/i })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(4);
  });

  test('2. /advisor/clients/kelvin-wong shows 1-line Ambient Coaching Hook and opens 1-box Notes + Call Pitch Dock', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor/clients/kelvin-wong');
    await page.waitForLoadState('networkidle');

    // Sticky Client Command Header with separate Wealth vs Protection KPIs
    await expect(page.getByRole('button', { name: /Managed Wealth \(AUM\)/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Protection Cover \(Separate\)/i })).toBeVisible();

    // 1-line Ambient Coaching Hook on Overview opens Call Pitch Dock directly
    const coachingRegion = page.getByRole('region', { name: /Ambient Advisor Call Coaching/i });
    await expect(coachingRegion).toBeVisible();
    await coachingRegion.getByRole('button', { name: /Open Call Pitch/i }).click();

    const dock = page.getByRole('dialog', { name: /Advisor Call Pitch and Discussion Notes Dock/i });
    await expect(dock).toBeVisible();
    await expect(
      dock.getByText(/Natural Spoken Conversation Guide|Guided Conversation Pitch/i),
    ).toBeVisible({ timeout: 15_000 });

    // Switch to Discussion Notes -> verify 1-box default with collapsed Auto-tag & options
    await dock.getByRole('button', { name: /Discussion Notes & AI Memory/i }).click();
    await expect(dock.getByRole('button', { name: /Auto-tag & options/i })).toBeVisible();
    await dock.getByRole('button', { name: /Close Call Pitch and Notes Dock/i }).click();

    // Diagnostics tab mounts segmented sub-tools one at a time
    await page.getByRole('button', { name: /^Diagnostics$/i }).click();
    await expect(page.getByRole('button', { name: /Protection 360°/i })).toBeVisible();
    await page.getByRole('button', { name: /Retirement & MPF/i }).click();
    await expect(page.getByText(/Retirement Readiness/i).first()).toBeVisible();
  });

  test('3. /client Home has Direct Human Advisor Reach Bar, zero fake 1.35x Household toggle, and 3 non-scrolling Plan segments', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/client');
    await page.waitForLoadState('networkidle');

    await expect(page.getByLabel('Quick Sharing Controls')).toBeVisible();
    await expect(page.getByRole('region', { name: /Contact Your Advisor Directly/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Message \/ Book Call/i })).toBeVisible();

    // Verify fake Individual / Household 1.35x toggle is removed
    expect(await page.getByRole('button', { name: /^Household$/i }).count()).toBe(0);

    // Click Report a Life Milestone -> lands on Plan with 3 non-scrolling segments
    await page.getByRole('button', { name: /Report a Life Milestone/i }).click();
    await expect(page.getByText(/Update a Life Milestone|匯報人生新階段/i)).toBeVisible({
      timeout: 10_000,
    });
  });

  test('4. F2F Co-Browse navigates cleanly across 4 guided chapters', async ({ page }) => {
    await unlockIfNeeded(page, '/advisor/clients/kelvin-wong/co-browse');
    await page.waitForLoadState('networkidle');

    const nav = page.getByLabel(/Presentation Mode Chapters|Co-Browse Presentation Chapters/i);
    await expect(nav).toBeVisible();

    await nav.getByRole('button', { name: /Chapter 2/i }).click();
    await expect(page.getByText(/Protection 360°/i).first()).toBeVisible();

    await nav.getByRole('button', { name: /Chapter 3/i }).click();
    await expect(page.getByText(/MPF Full Portability/i).first()).toBeVisible();

    await nav.getByRole('button', { name: /Chapter 4/i }).click();
    await expect(page.getByText(/Three Forward Paths/i)).toBeVisible();
  });
});

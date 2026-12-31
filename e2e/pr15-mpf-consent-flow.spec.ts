import { test, expect, type Page } from '@playwright/test';
import { newAuthenticatedContext, unlockDemoIfNeeded as unlockIfNeeded } from './demo-auth';

async function resetDemoBaseline(page: Page) {
  const response = await page.evaluate(async () => {
    const res = await fetch('/api/clients/reset', {
      method: 'POST',
      headers: { 'x-demo-surface': 'advisor' },
    });
    return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
  });
  expect(response.ok, `Reset Demo failed: ${JSON.stringify(response)}`).toBeTruthy();
}

test.describe('PR 15: MPF Cross-Entity Consent Visibility & 1-Tap Opt-In Flow', () => {
  test('1. /advisor shows MPF Consent Needed filter pill & Patrick Cheung 1-click Request MPF Access banner', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor');
    await page.waitForLoadState('networkidle');

    // Reset Demo to deterministic baseline (Patrick, Chloe & Raymond/Michelle start with MPF unshared)
    await resetDemoBaseline(page);
    await page.reload({ waitUntil: 'networkidle' });

    // Priority queue holds the MPF Consent Needed lens; Today opens on the Focus cockpit.
    await page.getByRole('button', { name: /Priority queue/i }).click();
    const mpfFilterPill = page.getByRole('button', { name: /MPF Consent Needed/i });
    await expect(mpfFilterPill).toBeVisible();
    await mpfFilterPill.click();
    const patrickRow = page.getByRole('row', { name: /Patrick Cheung/i });
    await expect(patrickRow).toBeVisible();

    // Open Patrick Cheung -> sticky header shows MPF Separate pill + Overview shows MPF Consent Banner
    await patrickRow.getByRole('button', { name: /Request MPF/i }).click();
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('button', { name: /MPF Separate · Request Access/i })).toBeVisible({
      timeout: 15_000,
    });
    const mpfRegion = page.getByRole('region', { name: /MPF Cross-Entity Consent Status/i });
    await expect(mpfRegion).toBeVisible();

    // Click Request MPF Access -> status confirms awaiting 1-tap client approval
    await mpfRegion.getByRole('button', { name: /Request MPF Access/i }).click();
    await expect(mpfRegion.getByText(/Request Sent — Awaiting Client 1-Tap Approval/i)).toBeVisible({
      timeout: 10_000,
    });
  });

  test('2. /client mobile (390x844) shows MPF Sharing Opt-In & Quick Sharing Controls above the fold with zero clipping', async ({
    browser,
  }) => {
    const advisorCtx = await newAuthenticatedContext(browser);
    const advisorPage = await advisorCtx.newPage();
    await unlockIfNeeded(advisorPage, '/advisor');
    await resetDemoBaseline(advisorPage);
    await advisorPage.goto('/advisor/clients/patrick-cheung', { waitUntil: 'networkidle' });
    const mpfRegion = advisorPage.getByRole('region', { name: /MPF Cross-Entity Consent Status/i });
    await expect(mpfRegion).toBeVisible({ timeout: 15_000 });
    await mpfRegion.getByRole('button', { name: /Request MPF Access/i }).click();
    await expect(mpfRegion.getByText(/Request Sent — Awaiting Client 1-Tap Approval/i)).toBeVisible({
      timeout: 10_000,
    });
    await advisorCtx.close();

    const ctx = await newAuthenticatedContext(browser, { viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto('/client?clientId=patrick-cheung', { waitUntil: 'networkidle' });

    // Quick Sharing Controls & Health 🔒 Private must be visible near the top without horizontal overflow
    const strip = page.getByLabel('Quick Sharing Controls');
    await expect(strip).toBeVisible();
    await expect(strip.getByText(/Health 🔒 Private/i)).toBeVisible();

    // Unbundled MPF Cross-Entity Consent Card must be visible right at the top of Home
    const nudge = page.getByRole('region', { name: /MPF and Account Sharing Consent/i });
    await expect(nudge).toBeVisible();
    await expect(nudge.getByRole('button', { name: /Share MPF Summary \(1 Tap\)/i })).toBeVisible();
    await expect(nudge.getByRole('button', { name: /Keep MPF Separate/i })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(4);

    // Client grants MPF consent in 1 tap -> nudge resolves and MPF pill updates to MPF ✓
    await nudge.getByRole('button', { name: /Share MPF Summary \(1 Tap\)/i }).click();
    await expect(strip.getByRole('button', { name: /MPF ✓/i })).toBeVisible({ timeout: 10_000 });

    await ctx.close();
  });
});
